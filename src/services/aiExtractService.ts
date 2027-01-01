export interface ExtractedLeadRecord {
  companyName: string;
  contactPerson: string;
  mobile: string;
  email: string;
  website?: string;
  industry: string;
  status: 'New' | 'Won' | 'Lost';
  confidenceNotes?: string;
}

export interface ExtractProgress {
  current: number;
  total: number;
  message: string;
}

export const aiExtractService = {
  // Convert File to Base64 Data URL
  fileToBase64(file: File): Promise<{ data: string; mimeType: string }> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result as string;
        resolve({
          data: result,
          mimeType: file.type || (file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/jpeg'),
        });
      };
      reader.onerror = (error) => reject(error);
      reader.readAsDataURL(file);
    });
  },

  // Extract records via server-side /api/extract-leads endpoint.
  // Processes dense A4 sheets & PDFs 1-by-1 with progress updates so vision model
  // allocates full attention to every page's micro text without payload bloat.
  async extractFromFiles(
    files: { data: string; mimeType: string; name?: string }[],
    customPrompt?: string,
    onProgress?: (progress: ExtractProgress) => void
  ): Promise<ExtractedLeadRecord[]> {
    if (!files || files.length === 0) {
      throw new Error('No images or PDF files provided for AI extraction.');
    }

    const allRecords: ExtractedLeadRecord[] = [];
    const seenKeys = new Set<string>();

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      onProgress?.({
        current: i + 1,
        total: files.length,
        message:
          files.length === 1
            ? 'Analyzing document & fine print with Gemini AI...'
            : `Scanning page ${i + 1} of ${files.length}${file.name ? ` (${file.name})` : ''}...`,
      });

      const pageRecords = await this.extractSingleBatch([file], customPrompt);
      for (const rec of pageRecords) {
        const normCompany = rec.companyName.toLowerCase().replace(/\s+/g, ' ').trim();
        const normPhone = rec.mobile.replace(/[^0-9]/g, '');
        const normEmail = rec.email.toLowerCase().trim();
        const dedupeKey = `${normCompany}|${normPhone || normEmail || 'only'}`;

        if (normCompany && seenKeys.has(dedupeKey)) {
          continue;
        }
        if (normCompany) {
          seenKeys.add(dedupeKey);
        }
        allRecords.push(rec);
      }
    }

    return allRecords;
  },

  async extractSingleBatch(
    files: { data: string; mimeType: string }[],
    customPrompt?: string
  ): Promise<ExtractedLeadRecord[]> {
    const maxAttempts = 2;
    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const response = await fetch('/api/extract-leads', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            files,
            customPrompt,
          }),
        });

        const payload = await response.json().catch(() => ({}));

        if (response.ok && payload.success) {
          return this.normalizeRecords(payload.records || []);
        }

        const msg =
          payload.error ||
          `Document extraction failed with status ${response.status}.`;
        lastError = new Error(msg);

        // Retry only on transient 5xx responses
        if (response.status < 500 || attempt === maxAttempts) {
          throw lastError;
        }
      } catch (err: any) {
        lastError = err instanceof Error ? err : new Error(String(err));
        if (attempt === maxAttempts) {
          throw lastError;
        }
      }

      await new Promise((res) => setTimeout(res, 700 * attempt));
    }

    throw lastError || new Error('Failed to extract records from document.');
  },

  normalizeRecords(rawRecords: any[]): ExtractedLeadRecord[] {
    return rawRecords
      .map((r: any) => ({
        companyName: String(r.companyName || '').trim(),
        contactPerson: String(r.contactPerson || '').trim(),
        mobile: String(r.mobile || '').trim(),
        email: String(r.email || '').trim(),
        website: String(r.website || '').trim(),
        industry: String(r.industry || 'General').trim() || 'General',
        status: (['New', 'Won', 'Lost'].includes(r.status) ? r.status : 'New') as 'New' | 'Won' | 'Lost',
      }))
      .filter(
        (r) =>
          r.companyName.length > 0 ||
          r.contactPerson.length > 0 ||
          r.mobile.length > 0 ||
          r.email.length > 0
      );
  },
};
