/**
 * KRG ONE PMS - WhatsApp Message Template Engine
 * 
 * Standard Templates:
 * 1. Cold First Message (for New Leads)
 * 2. Follow-up Message (for Contacted / In-Progress Leads)
 */

export interface WhatsAppTemplateConfig {
  id: 'cold' | 'followup';
  title: string;
  badge: string;
  description: string;
  template: string;
}

export const WHATSAPP_TEMPLATES: Record<'cold' | 'followup', WhatsAppTemplateConfig> = {
  cold: {
    id: 'cold',
    title: 'Cold Outreach (First Message)',
    badge: 'COLD LEAD',
    description: 'Initial introduction and value proposition for new prospective businesses.',
    template: `Hi *{ContactName}* Ji, Gajendra here from *KRGONE*.

Have you noticed that *{CompanyName}* may be losing growth opportunities without you realizing it?

The hidden gaps could be in *sales follow-ups, customer retention, daily business processes, team performance, or CRM & automation*.

That's why we created a *FREE Business Growth Assessment* for business leaders like you.

In just 5–7 minutes, get:
➤ *Business Growth Score*
➤ *Personalized 17-page PDF Report*
➤ *Key strengths & improvement areas*

★ *100% FREE*
➤ https://www.krgone.com/business-growth-assessment

_Before deciding what your business needs next, first find out where it actually stands._`
  },
  followup: {
    id: 'followup',
    title: 'Follow-up Message',
    badge: 'FOLLOW UP',
    description: 'Nurture and re-engage previously contacted leads or scheduled follow-ups.',
    template: `Hi *{ContactName}* Ji, just following up on my earlier message.

Have you had a chance to check the *FREE Business Growth Assessment* for *{CompanyName}*?

It takes just 5–7 minutes and gives you:
➤ *Business Growth Score*
➤ *Personalized 17-page Report*
➤ *Key strengths & improvement areas*

★ *Completely FREE*
➤ https://www.krgone.com/business-growth-assessment

_It’s a simple way to identify where your business stands today—and where growth may be getting blocked._

Would you like to take the assessment?`
  }
};

/**
 * Checks whether a real contact person name is present (not blank, '-', or 'N/A').
 */
export function hasNamedContact(contactPerson?: string): boolean {
  if (!contactPerson || typeof contactPerson !== 'string') return false;
  let cleaned = contactPerson.trim();
  if (!cleaned || cleaned === '-' || cleaned.toUpperCase() === 'N/A') return false;
  if (cleaned.includes('/')) cleaned = cleaned.split('/')[0].trim();
  else if (cleaned.includes(',')) cleaned = cleaned.split(',')[0].trim();
  else if (cleaned.includes('&')) cleaned = cleaned.split('&')[0].trim();
  cleaned = cleaned.replace(/\s+[jJ]i$/i, '').trim();
  return Boolean(cleaned);
}

/**
 * Extracts and cleans the contact person's name.
 * Handles multiple names (e.g. "Siddharth Mehta / Manoj Ghandhi"), removes titles,
 * strips any pre-existing "Ji", and falls back to "Sir" when missing.
 */
export function cleanContactName(contactPerson?: string): string {
  if (!contactPerson || typeof contactPerson !== 'string') {
    return 'Sir';
  }

  let cleaned = contactPerson.trim();
  if (!cleaned || cleaned === '-' || cleaned.toUpperCase() === 'N/A') {
    return 'Sir';
  }

  // If multiple contact persons separated by / or , or &, take the primary contact
  if (cleaned.includes('/')) {
    cleaned = cleaned.split('/')[0].trim();
  } else if (cleaned.includes(',')) {
    cleaned = cleaned.split(',')[0].trim();
  } else if (cleaned.includes('&')) {
    cleaned = cleaned.split('&')[0].trim();
  }

  // Remove trailing "Ji" or "ji" if already present
  cleaned = cleaned.replace(/\s+[jJ]i$/i, '').trim();

  // If still empty after stripping
  if (!cleaned) {
    return 'Sir';
  }

  return cleaned;
}

/**
 * Formats greeting name cleanly:
 * - Named contact -> "Rajesh Ji"
 * - Missing contact -> "Sir" (never "Sir/Madam Ji" or "Sir Ji")
 */
export function formatContactGreeting(contactPerson?: string): string {
  return hasNamedContact(contactPerson) ? `${cleanContactName(contactPerson)} Ji` : 'Sir';
}

/**
 * Extracts and cleans the company name.
 */
export function cleanCompanyName(companyName?: string): string {
  if (!companyName || typeof companyName !== 'string') {
    return 'your business';
  }
  const cleaned = companyName.trim();
  if (!cleaned || cleaned === '-' || cleaned.toUpperCase() === 'N/A') {
    return 'your business';
  }
  return cleaned;
}

/**
 * Parses raw phone string into individual clean phone numbers.
 * Supports comma/slash/space separated phone numbers.
 * Adds '91' country code for 10-digit Indian numbers.
 */
export function parsePhoneNumbers(rawMobile?: string): Array<{ raw: string; cleaned: string }> {
  if (!rawMobile || typeof rawMobile !== 'string') {
    return [];
  }

  // Split by common delimiters: comma, slash, semicolon, or newline
  const parts = rawMobile.split(/[,/;\n|]+/).map(p => p.trim()).filter(Boolean);
  const results: Array<{ raw: string; cleaned: string }> = [];

  for (const part of parts) {
    // Keep only digits
    let digits = part.replace(/\D/g, '');

    if (!digits) continue;

    // Handle leading 0 (e.g. 09829012529 -> 9829012529)
    if (digits.length === 11 && digits.startsWith('0')) {
      digits = digits.substring(1);
    }

    // Standard 10-digit Indian number -> prefix with 91
    if (digits.length === 10) {
      digits = `91${digits}`;
    }

    // Must have at least 10 digits to be a valid phone number
    if (digits.length >= 10) {
      results.push({
        raw: part,
        cleaned: digits
      });
    }
  }

  return results;
}

/**
 * Automatically determines assigned template based on lead status:
 * - 'NEW' / 'NEW LEADS' / undefined -> 'cold'
 * - 'CONTACTED' / 'QUALIFIED' / 'PROPOSAL' / etc. -> 'followup'
 */
export function getAssignedWhatsAppTemplate(status?: string): 'cold' | 'followup' {
  if (!status) return 'cold';
  const normalized = status.trim().toUpperCase();
  if (normalized === 'NEW' || normalized === 'NEW LEADS' || normalized === 'NEW_LEAD' || normalized.startsWith('NEW')) {
    return 'cold';
  }
  return 'followup';
}

export interface OutreachTemplateVars {
  contactPerson?: string;
  companyName?: string;
  industry?: string;
  city?: string;
  senderName?: string;
  senderEmail?: string;
  senderPhone?: string;
}

/**
 * Applies dynamic placeholders cleanly to any WhatsApp or Email template.
 * Handles "{ContactName} Ji" / "*{ContactName}* Ji" gracefully when contactPerson is missing -> "Sir" / "*Sir*".
 */
export function applyOutreachPlaceholders(
  rawTemplate: string,
  vars: OutreachTemplateVars
): string {
  const named = hasNamedContact(vars.contactPerson);
  const name = cleanContactName(vars.contactPerson);
  const company = cleanCompanyName(vars.companyName);
  const industry = (vars.industry && vars.industry.trim() && vars.industry.trim() !== '-')
    ? vars.industry.trim()
    : 'your industry';
  const city = (vars.city && vars.city.trim() && vars.city.trim() !== '-')
    ? vars.city.trim()
    : 'your city';

  let result = rawTemplate;

  // Replace "*{ContactName}* Ji" or "{ContactName} Ji" intelligently
  result = result.replace(/\*\s*{ContactName}\s*\*\s+Ji/gi, named ? `*${name}* Ji` : `*Sir*`);
  result = result.replace(/\*\s*\[\s*\*?\s*Contact\s*Name\s*\*?\s*\]\s*\*\s+Ji/gi, named ? `*${name}* Ji` : `*Sir*`);
  result = result.replace(/{ContactName}\s+Ji/gi, named ? `${name} Ji` : 'Sir');
  result = result.replace(/\[\s*\*?\s*Contact\s*Name\s*\*?\s*\]\s+Ji/gi, named ? `${name} Ji` : 'Sir');

  // Replace remaining placeholders
  result = result
    .replace(/{ContactName}/gi, name)
    .replace(/\[\s*\*?\s*Contact\s*Name\s*\*?\s*\]/gi, name)
    .replace(/{CompanyName}/gi, company)
    .replace(/\[\s*\*?\s*Company\s*Name\s*\*?\s*\]/gi, company)
    .replace(/{Industry}/gi, industry)
    .replace(/{City}/gi, city);

  if (vars.senderName) result = result.replace(/{SenderName}/gi, vars.senderName);
  if (vars.senderEmail) result = result.replace(/{SenderEmail}/gi, vars.senderEmail);
  if (vars.senderPhone) result = result.replace(/{SenderPhone}/gi, vars.senderPhone);

  return result;
}

/**
 * Generates personalized message text for the given fixed template.
 */
export function buildWhatsAppMessage(
  templateType: 'cold' | 'followup',
  contactPerson?: string,
  companyName?: string,
  extraVars?: Partial<OutreachTemplateVars>
): string {
  const templateConfig = WHATSAPP_TEMPLATES[templateType] || WHATSAPP_TEMPLATES.cold;
  return applyOutreachPlaceholders(templateConfig.template, {
    contactPerson,
    companyName,
    ...extraVars
  });
}

/**
 * Generates personalized message text for a custom draft or category preset.
 */
export function buildCustomWhatsAppMessage(
  customTemplate: string,
  vars: OutreachTemplateVars
): string {
  return applyOutreachPlaceholders(customTemplate, vars);
}

export type WhatsAppLaunchMode = 'web' | 'app';

const WA_LAUNCH_MODE_KEY = 'krg_wa_launch_mode';

export function isMobileDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
}

export function getPreferredWhatsAppMode(): WhatsAppLaunchMode {
  if (isMobileDevice()) return 'app';
  try {
    const saved = localStorage.getItem(WA_LAUNCH_MODE_KEY);
    if (saved === 'app' || saved === 'web') return saved;
  } catch {
    // ignore storage access issues
  }
  return 'web';
}

export function setPreferredWhatsAppMode(mode: WhatsAppLaunchMode): void {
  try {
    localStorage.setItem(WA_LAUNCH_MODE_KEY, mode);
  } catch {
    // ignore storage access issues
  }
}

/**
 * Normalizes line endings and cleans stray replacement chars before WhatsApp URL encoding.
 */
export function normalizeWhatsAppMessage(message: string): string {
  return (message || '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\uFFFD/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .trim();
}

/**
 * Generates direct WhatsApp link with URL-encoded message text.
 * Uses web.whatsapp.com/send on desktop by default so line breaks (\n), *bold*,
 * and Unicode emojis are preserved (wa.me & Windows whatsapp:// strip newlines and mangle 4-byte emojis).
 * Uses api.whatsapp.com/send on mobile or when 'app' mode is explicitly chosen.
 */
export function buildWhatsAppUrl(
  cleanedPhone: string,
  message: string,
  mode?: WhatsAppLaunchMode
): string {
  if (!cleanedPhone) return '#';
  const normalized = normalizeWhatsAppMessage(message);
  const effectiveMode = mode || getPreferredWhatsAppMode();
  const baseUrl =
    effectiveMode === 'web'
      ? 'https://web.whatsapp.com/send'
      : 'https://api.whatsapp.com/send';
  return `${baseUrl}?phone=${cleanedPhone}&text=${encodeURIComponent(normalized)}`;
}

/**
 * Calculates next follow-up date (default: +5 days).
 * Automatically shifts Sunday -> Monday to protect weekend scheduling.
 */
export function calculateNextFollowUpDate(daysToAdd: number = 5): string {
  const targetDate = new Date();
  targetDate.setDate(targetDate.getDate() + daysToAdd);
  
  // If Sunday (0), push to Monday (+1 day)
  if (targetDate.getDay() === 0) {
    targetDate.setDate(targetDate.getDate() + 1);
  }
  
  const year = targetDate.getFullYear();
  const month = String(targetDate.getMonth() + 1).padStart(2, '0');
  const day = String(targetDate.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
