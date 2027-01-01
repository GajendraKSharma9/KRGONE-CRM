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
    const { files, customPrompt, deepScan } = req.body || {};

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
        thinking_level: deepScan ? "medium" : "low",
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
