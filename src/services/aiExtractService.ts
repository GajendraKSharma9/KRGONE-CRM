import { normalizeEmail, normalizeWebsite } from '../utils/contactFormat';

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
  // Processes images up to 2 concurrently for speed (PDFs sequentially) with progress updates.
  async extractFromFiles(
    files: { data: string; mimeType: string; name?: string }[],
    customPrompt?: string,
    onProgress?: (progress: ExtractProgress) => void,
    options?: { deepScan?: boolean }
  ): Promise<ExtractedLeadRecord[]> {
    if (!files || files.length === 0) {
      throw new Error('No images or PDF files provided for AI extraction.');
    }

    const total = files.length;
    const deepScan = Boolean(options?.deepScan);
    const hasPdf = files.some((f) => f.mimeType === 'application/pdf');
    const concurrency = hasPdf || total === 1 ? 1 : Math.min(3, total);

    onProgress?.({
      current: 0,
      total,
      message:
        total === 1
          ? 'Extracting contacts from document...'
          : `Scanning ${total} pages...`,
    });

    const pageResults: ExtractedLeadRecord[][] = new Array(total);
    let completedCount = 0;
    let nextIndex = 0;

    const worker = async () => {
      while (true) {
        const idx = nextIndex++;
        if (idx >= total) break;
        const file = files[idx];

        const records = await this.extractSingleBatch([file], customPrompt, deepScan);
        pageResults[idx] = records;
        completedCount++;

        onProgress?.({
          current: completedCount,
          total,
          message:
            completedCount >= total
              ? 'Finalizing extracted records...'
              : `Scanned ${completedCount} of ${total} pages...`,
        });
      }
    };

    await Promise.all(Array.from({ length: concurrency }, () => worker()));

    const allRecords: ExtractedLeadRecord[] = [];
    const seenKeys = new Set<string>();

    for (const pageRecords of pageResults) {
      if (!pageRecords) continue;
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
    customPrompt?: string,
    deepScan = false
  ): Promise<ExtractedLeadRecord[]> {
    const maxAttempts = 2;
    const timeoutMs = 35_000;
    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const response = await fetch('/api/extract-leads', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          signal: controller.signal,
          body: JSON.stringify({
            files,
            customPrompt,
            deepScan,
          }),
        });

        clearTimeout(timeoutId);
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
        clearTimeout(timeoutId);
        if (err?.name === 'AbortError') {
          throw new Error(
            'Document scan timed out (35s). Please try scanning 1 page at a time or ensure sharp focus.'
          );
        }
        lastError = err instanceof Error ? err : new Error(String(err));
        if (attempt === maxAttempts) {
          throw lastError;
        }
      }

      await new Promise((res) => setTimeout(res, 600 * attempt));
    }

    throw lastError || new Error('Failed to extract records from document.');
  },

  normalizeRecords(rawRecords: any[]): ExtractedLeadRecord[] {
    return rawRecords
      .map((r: any) => ({
        companyName: String(r.companyName || '').trim(),
        contactPerson: String(r.contactPerson || '').trim(),
        mobile: String(r.mobile || '').trim(),
        email: normalizeEmail(r.email),
        website: normalizeWebsite(r.website),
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
