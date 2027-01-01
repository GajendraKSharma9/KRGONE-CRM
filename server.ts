import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import nodemailer from "nodemailer";
import crypto from "crypto";
import dotenv from "dotenv";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Middleware to parse large JSON payloads (high-resolution A4 scans & multi-page PDFs)
  app.use(express.json({ limit: "50mb" }));

  // Helper to initialize Gemini GenAI lazily
  function getGenAI() {
    const apiKey = (
      process.env.GEMINI_API_KEY ||
      process.env.VITE_GEMINI_API_KEY ||
      process.env.GOOGLE_API_KEY ||
      process.env.GOOGLE_GENERATIVE_AI_API_KEY ||
      ""
    ).trim();
    if (!apiKey) {
      throw new Error("Document extraction service is not configured on the server.");
    }
    return new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }

  // Health check
  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  const FIREBASE_PROJECT_ID = (
    process.env.VITE_FIREBASE_PROJECT_ID || "krgone-sales-navigator-9b686"
  ).trim();
  const EMAIL_REGEX = /^[^\s@<>()[\]\\,;:\s]+@[^\s@<>()[\]\\,;:\s]+\.[^\s@<>()[\]\\,;:\s]{2,}$/;
  let cachedGoogleCerts: { certs: Record<string, string>; expiresAt: number } | null = null;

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

  async function verifyFirebaseAuthRequest(req: express.Request): Promise<{ uid: string; email?: string }> {
    const rawAuth = req.headers.authorization;
    if (!rawAuth || !rawAuth.startsWith("Bearer ")) {
      throw new Error("Authentication required. Please sign in to use email delivery.");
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
    const isValidSig = verifier.verify(certPem, Buffer.from(parts[2], "base64url"));
    if (!isValidSig) {
      throw new Error("Authentication signature verification failed.");
    }

    return { uid: payload.sub, email: payload.email };
  }

  // Server Email Delivery Status Check (never exposes private keys)
  app.get("/api/email/status", async (req, res) => {
    try {
      await verifyFirebaseAuthRequest(req);
    } catch (authErr: any) {
      return res.status(401).json({ success: false, error: authErr.message || "Unauthorized" });
    }

    const apiKey = (process.env.RESEND_API_KEY || "").trim();
    const smtpUser = (process.env.SMTP_USER || "").trim();
    const smtpPass = (process.env.SMTP_PASS || "").trim();

    return res.json({
      success: true,
      apiConfigured: Boolean(apiKey),
      smtpEnvConfigured: Boolean(smtpUser && smtpPass),
      defaultFromEmail: sanitizeHeaderValue(process.env.EMAIL_FROM_ADDRESS || "", 200),
      defaultFromName: sanitizeHeaderValue(process.env.EMAIL_FROM_NAME || "", 120),
      defaultReplyTo: sanitizeHeaderValue(process.env.EMAIL_REPLY_TO || "", 200),
    });
  });

  // Email Delivery Verification Endpoint (Cloud Email Relay API or Hostinger SMTP)
  app.post("/api/email/test", async (req, res) => {
    try {
      await verifyFirebaseAuthRequest(req);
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
              "Cloud Email API key is not configured on the server yet. Add the email relay API key in your environment secrets or switch to Hostinger Direct SMTP mode.",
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
          return res.json({
            success: true,
            message: `Cloud Email API ready! Sending domain (${fromDomain}) is verified with SPF/DKIM, and replies will land in ${replyTo || "your Hostinger inbox"}.`,
          });
        }

        if (matchedDomain && matchedDomain.status !== "verified") {
          return res.json({
            success: true,
            message: `API key verified, but domain "${fromDomain}" is currently "${matchedDomain.status}". Complete DNS verification before sending bulk outreach.`,
          });
        }

        const verifiedList = domains
          .filter((d) => d.status === "verified")
          .map((d) => d.name)
          .join(", ");

        return res.json({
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

      return res.json({
        success: true,
        message: `Successfully connected and authenticated with Hostinger SMTP (${sanitizeHeaderValue(user, 200)}).`,
      });
    } catch (err: any) {
      console.error("Email verification failed:", err);
      return res.status(400).json({
        success: false,
        error: err.message || "Failed to verify email delivery configuration.",
      });
    }
  });

  // 1-Click Automated Email Dispatch via Cloud Email API Relay (Protected Subdomain + Hostinger Reply-To) or Hostinger SMTP
  app.post("/api/email/send", async (req, res) => {
    try {
      await verifyFirebaseAuthRequest(req);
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
      const useApiRelay =
        requestedMode === "api" || (!requestedMode && Boolean(apiKey));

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
              "Cloud Email API key is not configured on the server yet. Add the email relay API key in your environment secrets or switch to Hostinger Direct SMTP mode.",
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

        return res.json({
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

      return res.json({
        success: true,
        messageId: info.messageId || customMessageId,
        sentFrom: senderHeader,
        sentTo: cleanTo,
        replyTo,
        provider: "smtp",
      });
    } catch (err: any) {
      console.error("Email send failed:", err);
      return res.status(500).json({
        success: false,
        error: err.message || "Failed to send email.",
      });
    }
  });

  // API Route for AI OCR & Document Extraction (Images / Camera Photos / PDFs)
  app.post("/api/extract-leads", async (req, res) => {
    try {
      const { files, customPrompt, deepScan } = req.body;

      if (!files || !Array.isArray(files) || files.length === 0) {
        return res.status(400).json({ error: "No files provided for extraction." });
      }

      const ai = getGenAI();

      const inputBlocks: any[] = files.map((file: { data: string; mimeType: string }) => {
        const mimeType = file.mimeType || "image/jpeg";
        const base64Data = file.data.replace(/^data:[^;]+;base64,/, "");
        if (mimeType === "application/pdf") {
          return {
            type: "document",
            mime_type: "application/pdf",
            data: base64Data,
          };
        }
        return {
          type: "image",
          mime_type: mimeType,
          data: base64Data,
        };
      });

      const systemInstruction = `You are a precision B2B OCR & Document Extraction engine for A4 directories, multi-column contact tables, exhibitor lists, visiting cards, and multi-page PDFs (including small 6pt–9pt or slightly soft text).

Rules:
- Scan all pages top-to-bottom, left-to-right across every column and row without truncating long lists.
- Disambiguate fine print accurately (0 vs O, 1 vs I/l, 8 vs B, '.com' domains, wrapped table rows).
- Fields per record: companyName (business/firm or sole proprietor name), contactPerson, mobile (primary phone/mobile), email, website (full URL with https:// if printed, else ''), industry ('Manufacturing', 'Healthcare', 'Technology', 'Retail', 'Services', 'Real Estate', 'Hospitality', 'Construction', 'Finance', or 'General'), status ('New', 'Won', or 'Lost', default 'New').
- Use '' for missing fields rather than guessing. Return strictly the JSON array matching the schema.`;

      const userPrompt = customPrompt
        ? `Extract every business/contact record from the attached document(s). Notes: ${customPrompt}`
        : `Extract every business/contact record from all columns and rows of the attached document(s).`;

      inputBlocks.push({
        type: "text",
        text: userPrompt,
      });

      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        input: inputBlocks,
        system_instruction: systemInstruction,
        generation_config: {
          thinking_level: deepScan ? "medium" : "minimal",
        },
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "array",
            description: "All extracted business lead/contact records from the documents.",
            items: {
              type: "object",
              properties: {
                companyName: { type: "string", description: "Name of the business or company" },
                contactPerson: { type: "string", description: "Contact person or owner name" },
                mobile: { type: "string", description: "Phone or mobile number" },
                email: { type: "string", description: "Email address" },
                website: { type: "string", description: "Company website URL if present" },
                industry: { type: "string", description: "Industry or business domain" },
                status: { type: "string", description: "Status: New, Won, or Lost" },
              },
              required: ["companyName"],
            },
          },
        },
      });

      const textOutput = interaction.output_text?.trim() || "[]";
      let records = [];
      try {
        records = JSON.parse(textOutput);
      } catch (err) {
        console.warn("Failed to parse Gemini output as JSON:", err, textOutput);
        records = [];
      }

      return res.json({ success: true, records });
    } catch (error: any) {
      console.error("Error in /api/extract-leads:", error);
      return res.status(500).json({
        success: false,
        error: error.message || "Failed to extract business records from document.",
      });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
