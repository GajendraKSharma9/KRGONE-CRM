const PLACEHOLDER_VALUES = new Set([
  '-',
  '--',
  '---',
  'n/a',
  'na',
  'none',
  'nil',
  'null',
  'undefined',
  'not available',
  'not provided'
]);

export function normalizeEmail(raw?: string | null): string {
  const cleaned = String(raw ?? '')
    .replace(/^mailto:/i, '')
    .replace(/\s+/g, '')
    .trim()
    .toLowerCase();
  if (!cleaned || PLACEHOLDER_VALUES.has(cleaned)) return '';
  return cleaned.slice(0, 200);
}

export function normalizeWebsite(raw?: string | null): string {
  let cleaned = String(raw ?? '').trim();
  if (!cleaned || PLACEHOLDER_VALUES.has(cleaned.toLowerCase())) return '';

  const firstToken = cleaned.split(/[\s,;]+/).find(Boolean) || '';
  cleaned = firstToken.trim();
  if (!cleaned || PLACEHOLDER_VALUES.has(cleaned.toLowerCase())) return '';

  if (cleaned.includes('@') && !/^https?:\/\//i.test(cleaned)) {
    return '';
  }

  const withScheme = /^https?:\/\//i.test(cleaned)
    ? cleaned.replace(/^http:\/\//i, 'http://').replace(/^https:\/\//i, 'https://')
    : cleaned.includes('.') && !cleaned.includes(' ')
    ? `https://${cleaned.replace(/^\/+/, '')}`
    : '';

  if (!withScheme) return '';

  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    if (!parsed.hostname || !parsed.hostname.includes('.')) return '';
    const normalized =
      parsed.pathname === '/' && !parsed.search && !parsed.hash
        ? `${parsed.protocol}//${parsed.host}`
        : parsed.toString();
    return normalized.slice(0, 500);
  } catch {
    return '';
  }
}

export function toSafeWebsiteHref(raw?: string | null): string | null {
  const normalized = normalizeWebsite(raw);
  return normalized || null;
}

export function formatWebsiteLabel(raw?: string | null): string {
  const normalized = normalizeWebsite(raw);
  const base = normalized || String(raw ?? '').trim();
  return base.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
}

export function formatUserFriendlyError(
  err: unknown,
  fallback = 'Operation could not be completed. Please try again.'
): string {
  let msg = err instanceof Error ? err.message : String(err ?? '');
  if (!msg) return fallback;

  try {
    const parsed = JSON.parse(msg);
    if (parsed && typeof parsed.error === 'string' && parsed.error.trim()) {
      msg = parsed.error;
    }
  } catch {
    // non-JSON message
  }

  if (/missing or insufficient permissions|permission-denied/i.test(msg)) {
    return 'Permission denied while updating the database. Please ensure your account is approved and belongs to this workspace.';
  }

  msg = msg
    .replace(/\b(firebase|firestore|gemini|vercel)\b/gi, 'Cloud Database')
    .replace(/\(default\)/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  return msg || fallback;
}
