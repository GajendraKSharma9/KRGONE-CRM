import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import nodemailer from "nodemailer";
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
      process.env.GOOGLE_API_KEY ||
      process.env.VITE_GEMINI_API_KEY ||
      ""
    ).trim();
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY environment variable is required on the server.");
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

  // SMTP Test Connection Endpoint
  app.post("/api/email/test", async (req, res) => {
    try {
      const { host = "smtp.hostinger.com", port = 465, secure, user, pass } = req.body;

      if (!user || !pass) {
        return res.status(400).json({
          success: false,
          error: "Hostinger mailbox username (e.g. info@krgone.com) and password are required.",
        });
      }

      const isSecure = secure !== undefined ? secure : Number(port) === 465;

      const transporter = nodemailer.createTransport({
        host,
        port: Number(port),
        secure: isSecure,
        auth: {
          user: user.trim(),
          pass: pass.trim(),
        },
        connectionTimeout: 10000,
      });

      await transporter.verify();

      return res.json({
        success: true,
        message: `Successfully connected and authenticated with Hostinger SMTP (${user}).`,
      });
    } catch (err: any) {
      console.error("Hostinger SMTP verify failed:", err);
      return res.status(400).json({
        success: false,
        error: err.message || "Failed to authenticate with Hostinger SMTP server. Please verify your credentials.",
      });
    }
  });

  // 1-Click Automated Email Dispatch via Hostinger SMTP with High-Deliverability Headers
  app.post("/api/email/send", async (req, res) => {
    try {
      const {
        to,
        subject,
        text,
        html,
        smtpConfig,
      } = req.body;

      if (!to || !subject || !text) {
        return res.status(400).json({
          success: false,
          error: "Recipient email (to), subject line, and email body are required.",
        });
      }

      const host = smtpConfig?.host || process.env.SMTP_HOST || "smtp.hostinger.com";
      const port = Number(smtpConfig?.port || process.env.SMTP_PORT || 465);
      const user = (smtpConfig?.user || process.env.SMTP_USER || "").trim();
      const pass = (smtpConfig?.pass || process.env.SMTP_PASS || "").trim();
      const fromName = (smtpConfig?.fromName || "Gajendra Sharma").trim();
      const fromEmail = (smtpConfig?.fromEmail || "gajendra.sharma@krgone.com").trim();
      const replyTo = (smtpConfig?.replyTo || fromEmail).trim();

      if (!user || !pass) {
        return res.status(400).json({
          success: false,
          error: "Hostinger SMTP mailbox credentials not configured. Please enter your mailbox password in Email Settings.",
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

      // Formulate pure 1-to-1 authentic executive email
      const senderHeader = `"${fromName}" <${fromEmail}>`;

      // Clean RFC message-id
      const domainPart = fromEmail.includes("@") ? fromEmail.split("@")[1] : "krgone.com";
      const customMessageId = `<${Date.now()}.${Math.random().toString(36).substring(2, 9)}@${domainPart}>`;

      // Note: We intentionally DO NOT send List-Unsubscribe or bulk headers, 
      // because Gmail routes any email with List-Unsubscribe directly into the 'Promotions' tab.
      // A genuine 1-to-1 B2B email from Gajendra Sharma uses pure personal headers.
      const mailOptions: nodemailer.SendMailOptions = {
        from: senderHeader,
        to: to.trim(),
        replyTo,
        subject: subject.trim(),
        text: text.trim(),
        messageId: customMessageId,
        date: new Date(),
      };

      // Only attach HTML if explicitly provided and not empty, keeping it clean
      if (html && html.trim()) {
        mailOptions.html = html.trim();
      }

      const info = await transporter.sendMail(mailOptions);

      return res.json({
        success: true,
        messageId: info.messageId || customMessageId,
        sentFrom: senderHeader,
        sentTo: to,
      });
    } catch (err: any) {
      console.error("Hostinger SMTP send failed:", err);
      return res.status(500).json({
        success: false,
        error: err.message || "Failed to send email through Hostinger SMTP.",
      });
    }
  });

  // API Route for AI OCR & Document Extraction (Images / Camera Photos / PDFs)
  app.post("/api/extract-leads", async (req, res) => {
    try {
      const { files, customPrompt } = req.body;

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

      const systemInstruction = `You are a precision forensic OCR & B2B Document Extraction specialist built for reading dense A4 printed directories, multi-column contact tables, exhibitor lists, trade-fair registers, visiting cards, invoices, handwritten sheets, and multi-page PDFs—including micro 6pt–9pt text and slightly soft or low-contrast captures.

EXTRACTION PROTOCOL:
1. Scan EVERY page systematically: top-to-bottom, left-to-right, column-by-column, row-by-row, plus headers, footers, and margins. Never truncate long A4 tables—extract ALL distinct company/contact rows present.
2. Recover micro/slightly-blurred characters carefully using structural context:
   - Phone/Mobile: Validate digit shapes carefully (0 vs O, 1 vs I/l, 8 vs B, 5 vs S, 2 vs Z). Preserve '+91' or local STD/extension codes when shown, and extract primary mobile/phone cleanly.
   - Email & Website: Cross-verify domain spelling between companyName, email domain, and website URL (e.g., fix '.c0m' -> '.com', 'rn' vs 'm' using company/person spelling context). Include full URL with https:// if website or domain (www....) is printed.
   - Multi-line table cells: Merge wrapped lines belonging to the same row accurately without mixing adjacent rows.
3. For each extracted record provide:
   - companyName: Business/firm/organization name (or person name if sole proprietor with no firm name)
   - contactPerson: Full name of contact/owner/director/representative (with title stripped if clean, or concise)
   - mobile: Phone or mobile number (cleanly formatted, primary number if multiple)
   - email: Email address
   - website: Company website URL if printed (empty string '' if absent)
   - industry: Best-matching industry category (e.g., 'Manufacturing', 'Healthcare', 'Technology', 'Retail', 'Services', 'Real Estate', 'Hospitality', 'Construction', 'Finance', 'General')
   - status: One of 'New', 'Won', 'Lost' (default 'New')

Use '' for genuinely missing fields rather than guessing fake values. Return strictly the JSON array matching the schema.`;

      const userPrompt = customPrompt
        ? `Extract every business/contact record from the attached document(s), paying close attention to small/fine print. User instructions: ${customPrompt}`
        : `Extract every business/contact record from the attached document(s), scanning all rows, columns, and small/fine print thoroughly.`;

      inputBlocks.push({
        type: "text",
        text: userPrompt,
      });

      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        input: inputBlocks,
        system_instruction: systemInstruction,
        generation_config: {
          thinking_level: "high",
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
