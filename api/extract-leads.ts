import { GoogleGenAI } from "@google/genai";

export default async function handler(req: any, res: any) {
  // Set CORS headers
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method Not Allowed. Expected POST request." });
  }

  try {
    const { files, customPrompt } = req.body || {};

    if (!files || !Array.isArray(files) || files.length === 0) {
      return res.status(400).json({ error: "No files provided for extraction." });
    }

    const apiKey = (
      process.env.GEMINI_API_KEY ||
      process.env.VITE_GEMINI_API_KEY ||
      process.env.GOOGLE_API_KEY ||
      process.env.GOOGLE_GENERATIVE_AI_API_KEY ||
      ""
    ).trim();

    if (!apiKey) {
      return res.status(500).json({
        error:
          "GEMINI_API_KEY is not available in this server deployment. If you added it in Vercel Environment Variables, please ensure it is enabled for Production & Preview and trigger a Redeploy (or check Settings > Secrets if running in preview).",
      });
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });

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
   - contactPerson: Full name of contact/owner/director/representative
   - mobile: Phone or mobile number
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
              website: { type: "string", description: "Website URL if present" },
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
    } catch {
      records = [];
    }

    return res.status(200).json({ success: true, records });
  } catch (error: any) {
    console.error("Error in Vercel Serverless /api/extract-leads:", error);
    return res.status(500).json({
      success: false,
      error: error.message || "Failed to extract business records from document.",
    });
  }
}
