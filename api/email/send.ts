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
    throw new Error("Authentication required. Please sign in to send emails.");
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
    const {
      to,
      subject,
      text,
      html,
      deliveryMode,
      emailConfig,
      smtpConfig,
    } = req.body || {};

    const cfg = emailConfig || smtpConfig || {};
    const cleanTo = sanitizeHeaderValue(to, 200).toLowerCase();
    const cleanSubject = sanitizeHeaderValue(subject, 300);
    const cleanText = String(text ?? "").trim().slice(0, 50000);
    const cleanHtml = typeof html === "string" ? html.trim().slice(0, 100000) : "";

    if (!cleanTo || !EMAIL_REGEX.test(cleanTo)) {
      return res.status(400).json({
        success: false,
        error: "A valid recipient email address is required.",
      });
    }

    if (!cleanSubject || !cleanText) {
      return res.status(400).json({
        success: false,
        error: "Subject line and email body are required.",
      });
    }

    const apiKey = (process.env.RESEND_API_KEY || "").trim();
    const requestedMode = deliveryMode || cfg.deliveryMode;
    const useApiRelay = requestedMode === "api" || (!requestedMode && Boolean(apiKey));

    const fromName = sanitizeHeaderValue(
      cfg.fromName || process.env.EMAIL_FROM_NAME || "KRGONE Consulting",
      120
    ).replace(/"/g, "");
    const fromEmail = sanitizeHeaderValue(
      cfg.fromEmail || process.env.EMAIL_FROM_ADDRESS || "consulting@info.krgone.com",
      200
    ).toLowerCase();
    const replyTo = sanitizeHeaderValue(
      cfg.replyTo || process.env.EMAIL_REPLY_TO || "info@krgone.com",
      200
    ).toLowerCase();

    if (!EMAIL_REGEX.test(fromEmail)) {
      return res.status(400).json({
        success: false,
        error: "Sender email address format is invalid.",
      });
    }

    if (!EMAIL_REGEX.test(replyTo)) {
      return res.status(400).json({
        success: false,
        error: "Hostinger Reply-To email address format is invalid.",
      });
    }

    const senderHeader = `"${fromName}" <${fromEmail}>`;
    const domainPart = fromEmail.includes("@") ? fromEmail.split("@")[1] : "krgone.com";
    const customMessageId = `<${Date.now()}.${Math.random().toString(36).substring(2, 9)}@${domainPart}>`;

    if (useApiRelay) {
      if (!apiKey) {
        return res.status(400).json({
          success: false,
          error:
            "Cloud Email API key is not configured on the server yet. Add the email relay API key in your hosting environment variables or switch to Hostinger Direct SMTP mode.",
        });
      }

      const relayPayload: Record<string, any> = {
        from: senderHeader,
        to: [cleanTo],
        reply_to: replyTo,
        subject: cleanSubject,
        text: cleanText,
        headers: {
          "X-Entity-Ref-ID": customMessageId,
        },
      };

      if (cleanHtml) {
        relayPayload.html = cleanHtml;
      }

      const relayResp = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(relayPayload),
      });

      const relayData: any = await relayResp.json().catch(() => ({}));
      if (!relayResp.ok) {
        const rawMsg = String(relayData?.message || relayData?.error || "");
        let safeErr = "Failed to send email through Cloud Email API.";
        if (/domain.*not verified/i.test(rawMsg)) {
          safeErr = `Sending domain (${domainPart}) is not verified yet in your Cloud Email DNS settings.`;
        } else if (/api key|unauthorized|invalid.*key/i.test(rawMsg) || relayResp.status === 401 || relayResp.status === 403) {
          safeErr = "Server email relay authorization failed. Please verify the API key configuration.";
        } else if (/rate|limit|too many/i.test(rawMsg) || relayResp.status === 429) {
          safeErr = "Email sending rate limit reached briefly. Please retry in a few seconds.";
        } else if (rawMsg) {
          safeErr = rawMsg.replace(/resend/gi, "Email Relay");
        }
        return res.status(relayResp.status >= 400 && relayResp.status < 500 ? 400 : 502).json({
          success: false,
          error: safeErr,
        });
      }

      return res.status(200).json({
        success: true,
        messageId: relayData.id || customMessageId,
        sentFrom: senderHeader,
        sentTo: cleanTo,
        replyTo,
        provider: "cloud-relay",
      });
    }

    // Hostinger Direct SMTP Fallback
    const host = sanitizeHeaderValue(cfg.host || process.env.SMTP_HOST || "smtp.hostinger.com", 120);
    const port = Number(cfg.port || process.env.SMTP_PORT || 465);
    const user = sanitizeHeaderValue(cfg.user || process.env.SMTP_USER || "", 200);
    const pass = String(cfg.pass || process.env.SMTP_PASS || "").trim();

    if (!user || !pass) {
      return res.status(400).json({
        success: false,
        error: "Hostinger SMTP mailbox credentials not configured. Enter your mailbox password or switch to Protected Cloud Email API mode.",
      });
    }

    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: {
        user,
        pass,
      },
      connectionTimeout: 15000,
    });

    const mailOptions: nodemailer.SendMailOptions = {
      from: senderHeader,
      to: cleanTo,
      replyTo,
      subject: cleanSubject,
      text: cleanText,
      messageId: customMessageId,
      date: new Date(),
    };

    if (cleanHtml) {
      mailOptions.html = cleanHtml;
    }

    const info = await transporter.sendMail(mailOptions);

    return res.status(200).json({
      success: true,
      messageId: info.messageId || customMessageId,
      sentFrom: senderHeader,
      sentTo: cleanTo,
      replyTo,
      provider: "smtp",
    });
  } catch (err: any) {
    console.error("Serverless email send failed:", err);
    return res.status(500).json({
      success: false,
      error: err.message || "Failed to send email.",
    });
  }
}
