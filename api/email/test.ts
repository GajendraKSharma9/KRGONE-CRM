import nodemailer from "nodemailer";
import crypto from "crypto";

const FIREBASE_PROJECT_ID = (
  process.env.VITE_FIREBASE_PROJECT_ID || "krgone-sales-navigator-9b686"
).trim();
const EMAIL_REGEX = /^[^\s@<>()[\]\\,;:\s]+@[^\s@<>()[\]\\,;:\s]+\.[^\s@<>()[\]\\,;:\s]{2,}$/;

let cachedGoogleCerts: { certs: Record<string, string>; expiresAt: number } | null = null;

function applySafeCors(req: any, res: any, methods: string) {
  const origin = String(req.headers?.origin || "");
  const reqHost = String(req.headers?.["x-forwarded-host"] || req.headers?.host || "");
  const allowedHosts = [reqHost];
  if (process.env.APP_URL) {
    try {
      allowedHosts.push(new URL(process.env.APP_URL).host);
    } catch {
      // ignore invalid APP_URL
    }
  }

  if (origin) {
    try {
      const parsed = new URL(origin);
      if (
        allowedHosts.includes(parsed.host) ||
        parsed.hostname === "localhost" ||
        parsed.hostname === "127.0.0.1"
      ) {
        res.setHeader("Access-Control-Allow-Origin", origin);
        res.setHeader("Vary", "Origin");
      }
    } catch {
      // ignore invalid origin
    }
  }

  res.setHeader("Access-Control-Allow-Methods", methods);
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
}

function sanitizeHeaderValue(val: unknown, maxLen = 200): string {
  return String(val ?? "")
    .replace(/[\r\n]+/g, " ")
    .trim()
    .slice(0, maxLen);
}

async function fetchGoogleAuthCerts(forceRefresh = false): Promise<Record<string, string>> {
  const now = Date.now();
  if (!forceRefresh && cachedGoogleCerts && now < cachedGoogleCerts.expiresAt) {
    return cachedGoogleCerts.certs;
  }
  const resp = await fetch(
    "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com"
  );
  if (!resp.ok) {
    throw new Error("Unable to verify authentication session.");
  }
  const certs = (await resp.json()) as Record<string, string>;
  const cc = resp.headers.get("cache-control") || "";
  const maxAgeMatch = cc.match(/max-age=(\d+)/i);
  const ttlMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1000 : 3600 * 1000;
  cachedGoogleCerts = { certs, expiresAt: now + Math.min(ttlMs, 3600 * 1000) };
  return certs;
}

async function verifyFirebaseAuth(req: any): Promise<{ uid: string; email?: string }> {
  const rawAuth = req.headers?.authorization || req.headers?.Authorization;
  if (typeof rawAuth !== "string" || !rawAuth.startsWith("Bearer ")) {
    throw new Error("Authentication required. Please sign in to verify email settings.");
  }
  const token = rawAuth.slice(7).trim();
  const parts = token.split(".");
  if (parts.length !== 3) {
    throw new Error("Invalid authentication token.");
  }

  let header: { alg?: string; kid?: string };
  let payload: { aud?: string; iss?: string; sub?: string; exp?: number; iat?: number; email?: string };
  try {
    header = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"));
    payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
  } catch {
    throw new Error("Malformed authentication token.");
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (
    header.alg !== "RS256" ||
    !header.kid ||
    payload.aud !== FIREBASE_PROJECT_ID ||
    payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}` ||
    typeof payload.sub !== "string" ||
    !payload.sub ||
    typeof payload.exp !== "number" ||
    payload.exp <= nowSec ||
    typeof payload.iat !== "number" ||
    payload.iat > nowSec + 300
  ) {
    throw new Error("Authentication session expired or invalid. Please sign in again.");
  }

  let certs = await fetchGoogleAuthCerts(false);
  let certPem = certs[header.kid];
  if (!certPem) {
    certs = await fetchGoogleAuthCerts(true);
    certPem = certs[header.kid];
  }
  if (!certPem) {
    throw new Error("Authentication certificate mismatch. Please sign in again.");
  }

  const verifier = crypto.createVerify("RSA-SHA256");
  verifier.update(`${parts[0]}.${parts[1]}`);
  if (!verifier.verify(certPem, Buffer.from(parts[2], "base64url"))) {
    throw new Error("Authentication signature verification failed.");
  }

  return { uid: payload.sub, email: payload.email };
}

export default async function handler(req: any, res: any) {
  applySafeCors(req, res, "POST, OPTIONS");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method Not Allowed. Expected POST request." });
  }

  try {
    await verifyFirebaseAuth(req);
  } catch (authErr: any) {
    return res.status(401).json({ success: false, error: authErr.message || "Unauthorized" });
  }

  try {
    const body = req.body || {};
    const deliveryMode = body.deliveryMode === "smtp" ? "smtp" : "api";

    if (deliveryMode === "api") {
      const apiKey = (process.env.RESEND_API_KEY || "").trim();
      if (!apiKey) {
        return res.status(400).json({
          success: false,
          error:
            "Cloud Email API key is not configured on the server yet. Add the email relay API key in your hosting environment variables or switch to Hostinger Direct SMTP mode.",
        });
      }

      const fromEmail = sanitizeHeaderValue(
        body.fromEmail || process.env.EMAIL_FROM_ADDRESS || "",
        200
      ).toLowerCase();
      const replyTo = sanitizeHeaderValue(
        body.replyTo || process.env.EMAIL_REPLY_TO || fromEmail,
        200
      ).toLowerCase();

      if (fromEmail && !EMAIL_REGEX.test(fromEmail)) {
        return res.status(400).json({
          success: false,
          error: "Verified sender email format is invalid.",
        });
      }

      const domainResp = await fetch("https://api.resend.com/domains", {
        method: "GET",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
      });

      const domainPayload: any = await domainResp.json().catch(() => ({}));
      if (!domainResp.ok) {
        return res.status(400).json({
          success: false,
          error: "Cloud Email API credentials could not be verified. Please double-check the server API key.",
        });
      }

      const domains: Array<{ name: string; status: string }> = Array.isArray(domainPayload?.data)
        ? domainPayload.data
        : [];
      const fromDomain = fromEmail.includes("@") ? fromEmail.split("@")[1] : "";
      const matchedDomain = fromDomain
        ? domains.find((d) => d.name?.toLowerCase() === fromDomain)
        : undefined;

      if (matchedDomain && matchedDomain.status === "verified") {
        return res.status(200).json({
          success: true,
          message: `Cloud Email API ready! Sending domain (${fromDomain}) is verified with SPF/DKIM, and replies will land in ${replyTo || "your Hostinger inbox"}.`,
        });
      }

      if (matchedDomain && matchedDomain.status !== "verified") {
        return res.status(200).json({
          success: true,
          message: `API key verified, but domain "${fromDomain}" is currently "${matchedDomain.status}". Complete DNS verification before sending bulk outreach.`,
        });
      }

      const verifiedList = domains
        .filter((d) => d.status === "verified")
        .map((d) => d.name)
        .join(", ");

      return res.status(200).json({
        success: true,
        message: fromDomain
          ? `API key connected. Sending domain "${fromDomain}" is not listed as verified yet.${verifiedList ? ` Verified domains: ${verifiedList}.` : ""}`
          : "Cloud Email API key connected and active.",
      });
    }

    const { host = "smtp.hostinger.com", port = 465, secure, user, pass } = body;

    if (!user || !pass) {
      return res.status(400).json({
        success: false,
        error: "Hostinger mailbox username (e.g. info@krgone.com) and password are required.",
      });
    }

    const isSecure = secure !== undefined ? secure : Number(port) === 465;

    const transporter = nodemailer.createTransport({
      host: sanitizeHeaderValue(host, 120),
      port: Number(port),
      secure: isSecure,
      auth: {
        user: sanitizeHeaderValue(user, 200),
        pass: String(pass).trim(),
      },
      connectionTimeout: 10000,
    });

    await transporter.verify();

    return res.status(200).json({
      success: true,
      message: `Successfully connected and authenticated with Hostinger SMTP (${sanitizeHeaderValue(user, 200)}).`,
    });
  } catch (err: any) {
    console.error("Serverless email test failed:", err);
    return res.status(400).json({
      success: false,
      error: err.message || "Failed to verify email configuration.",
    });
  }
}
