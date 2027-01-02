/**
 * KRG ONE PMS - Professional Email Template Engine
 * 
 * Configured with KRGONE Master Positioning:
 * 1. Cold / First Email: "Exploring Business Growth Opportunities for [Company Name]"
 * 2. Follow-up Email: "Following up — KRGONE & [Company Name]"
 */

import {
  cleanCompanyName,
  formatContactGreeting,
  applyOutreachPlaceholders,
  OutreachTemplateVars
} from './whatsappTemplates';

export interface EmailSenderInfo {
  name?: string;
  email?: string;
  phone?: string;
}

export interface EmailTemplateConfig {
  id: 'cold' | 'followup';
  title: string;
  badge: string;
  description: string;
  defaultSubject: string;
  template: string;
}

export const DEFAULT_SENDER: EmailSenderInfo = {
  name: 'KRGONE Consulting',
  email: 'info@krgone.com',
  phone: '+91 7300300330'
};

export const EMAIL_TEMPLATES: Record<'cold' | 'followup', EmailTemplateConfig> = {
  cold: {
    id: 'cold',
    title: 'Cold Outreach (First Email)',
    badge: 'COLD OUTREACH',
    description: 'Short, conversational 1-to-1 introduction crafted for Primary Inbox placement.',
    defaultSubject: 'Quick question about {CompanyName}',
    template: `Hi {ContactName} Ji,

I was looking into {CompanyName} today and wanted to reach out directly.

We work with business owners on streamlining sales follow-ups, internal workflows, and CRM automation so teams do not lose track of enquiries.

Are you currently looking at improving your sales or operations process over the next few months? Happy to share a few practical ideas on a brief call if relevant.

Best regards,
{SenderName}
{SenderPhone}`
  },
  followup: {
    id: 'followup',
    title: 'Follow-up Email (5–7 Days)',
    badge: 'FOLLOW UP',
    description: 'Natural 1-to-1 follow-up note without marketing links or formatting triggers.',
    defaultSubject: 'Following up - {CompanyName}',
    template: `Hi {ContactName} Ji,

Just following up on my previous note in case it got buried.

Wanted to check if you or your team are currently exploring ways to organize customer follow-ups, sales tracking, or workflow automation at {CompanyName}.

If this is a priority right now, feel free to reply here and we can connect for a short 10-minute conversation.

Best regards,
{SenderName}
{SenderPhone}`
  }
};

/**
 * Automatically determines assigned email template based on lead status:
 * - 'NEW' / 'NEW LEADS' / undefined -> 'cold'
 * - 'CONTACTED' / 'QUALIFIED' / 'PROPOSAL' / etc. -> 'followup'
 */
export function getAssignedEmailTemplate(status?: string): 'cold' | 'followup' {
  if (!status) return 'cold';
  const normalized = status.trim().toUpperCase();
  if (normalized === 'NEW' || normalized === 'NEW LEADS' || normalized === 'NEW_LEAD' || normalized.startsWith('NEW')) {
    return 'cold';
  }
  return 'followup';
}

/**
 * Generates subject line for fixed email template.
 */
export function buildEmailSubject(
  templateType: 'cold' | 'followup',
  companyName?: string,
  extraVars?: Partial<OutreachTemplateVars>
): string {
  const config = EMAIL_TEMPLATES[templateType] || EMAIL_TEMPLATES.cold;
  return applyOutreachPlaceholders(config.defaultSubject, {
    companyName,
    ...extraVars
  });
}

/**
 * Generates subject line for a custom batch draft or preset.
 */
export function buildCustomEmailSubject(
  customSubject: string,
  vars: OutreachTemplateVars
): string {
  return applyOutreachPlaceholders(customSubject, vars);
}

/**
 * Generates personalized plain-text email body for fixed template.
 */
export function buildEmailBody(
  templateType: 'cold' | 'followup',
  contactPerson?: string,
  companyName?: string,
  sender?: EmailSenderInfo,
  extraVars?: Partial<OutreachTemplateVars>
): string {
  const config = EMAIL_TEMPLATES[templateType] || EMAIL_TEMPLATES.cold;
  const senderName = (sender?.name && sender.name.trim()) || DEFAULT_SENDER.name!;
  const senderEmail = (sender?.email && sender.email.trim()) || DEFAULT_SENDER.email!;
  const senderPhone = (sender?.phone && sender.phone.trim()) || DEFAULT_SENDER.phone!;

  return applyOutreachPlaceholders(config.template, {
    contactPerson,
    companyName,
    senderName,
    senderEmail,
    senderPhone,
    ...extraVars
  });
}

/**
 * Generates personalized plain-text email body for a custom batch draft or preset.
 */
export function buildCustomEmailBody(
  customBody: string,
  vars: OutreachTemplateVars,
  sender?: EmailSenderInfo
): string {
  const senderName = vars.senderName || (sender?.name && sender.name.trim()) || DEFAULT_SENDER.name!;
  const senderEmail = vars.senderEmail || (sender?.email && sender.email.trim()) || DEFAULT_SENDER.email!;
  const senderPhone = vars.senderPhone || (sender?.phone && sender.phone.trim()) || DEFAULT_SENDER.phone!;

  return applyOutreachPlaceholders(customBody, {
    ...vars,
    senderName,
    senderEmail,
    senderPhone
  });
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatInlineHtml(escapedLine: string): string {
  let out = escapedLine;
  // Convert *bold* spans (no leading/trailing spaces inside *)
  out = out.replace(/\*([^\s*][^*]*?[^\s*]|[^\s*])\*/g, '<strong>$1</strong>');
  // Linkify URLs (https://, http://, or www.)
  out = out.replace(
    /\b((?:https?:\/\/|www\.)[^\s<]+)/gi,
    (match) => {
      const href = match.toLowerCase().startsWith('http') ? match : `https://${match}`;
      return `<a href="${href}" target="_blank" rel="noopener noreferrer" style="color: #2563eb; text-decoration: underline;">${match}</a>`;
    }
  );
  // Linkify email addresses not already inside an href or tag
  out = out.replace(
    /(^|[\s(])([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g,
    '$1<a href="mailto:$2" style="color: #334155; text-decoration: none;">$2</a>'
  );
  return out;
}

/**
 * Converts any edited or custom plain-text email body into a clean,
 * authentic Primary-Inbox HTML email while faithfully preserving every edit.
 */
export function buildEmailHtmlFromBody(plainTextBody: string): string {
  const normalized = (plainTextBody || '').replace(/\r\n/g, '\n').trim();
  const blocks = normalized ? normalized.split(/\n{2,}/) : [''];

  const htmlBlocks = blocks.map((block) => {
    const lines = block.split('\n');
    const isBulletList = lines.length > 0 && lines.every((l) => /^\s*[•\-]\s+/.test(l));
    if (isBulletList) {
      const items = lines
        .map((l) => l.replace(/^\s*[•\-]\s+/, ''))
        .map((l) => `<li style="margin-bottom: 5px;">${formatInlineHtml(escapeHtml(l))}</li>`)
        .join('');
      return `<ul style="margin: 0 0 16px 0; padding-left: 22px; color: #0f172a;">${items}</ul>`;
    }

    const formattedLines = lines
      .map((l) => formatInlineHtml(escapeHtml(l)))
      .join('<br>');
    return `<p style="margin: 0 0 14px 0;">${formattedLines}</p>`;
  });

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 14.5px; line-height: 1.6; color: #1e293b; margin: 0; padding: 0; background-color: #ffffff;">
  <div style="max-width: 600px; padding: 12px 0;">
    ${htmlBlocks.join('\n    ')}
  </div>
</body>
</html>`;
}

/**
 * Generates clean, authentic HTML layout for fixed templates (styled to look 100% human-crafted for maximum Primary Inbox deliverability).
 */
export function buildEmailHtml(
  templateType: 'cold' | 'followup',
  contactPerson?: string,
  companyName?: string,
  sender?: EmailSenderInfo
): string {
  const greeting = escapeHtml(formatContactGreeting(contactPerson));
  const company = escapeHtml(cleanCompanyName(companyName));
  const senderName = escapeHtml((sender?.name && sender.name.trim()) || DEFAULT_SENDER.name!);
  const senderEmail = escapeHtml((sender?.email && sender.email.trim()) || DEFAULT_SENDER.email!);
  const senderPhone = escapeHtml((sender?.phone && sender.phone.trim()) || DEFAULT_SENDER.phone!);
  const cleanTel = ((sender?.phone && sender.phone.trim()) || DEFAULT_SENDER.phone!).replace(/[^0-9+]/g, '');

  if (templateType === 'cold') {
    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="font-family: Arial, Helvetica, sans-serif; font-size: 14px; line-height: 1.55; color: #1e293b; margin: 0; padding: 0;">
  <div>
    <p style="margin: 0 0 12px 0;">Hi ${greeting},</p>
    <p style="margin: 0 0 12px 0;">I was looking into ${company} today and wanted to reach out directly.</p>
    <p style="margin: 0 0 12px 0;">We work with business owners on streamlining sales follow-ups, internal workflows, and CRM automation so teams do not lose track of enquiries.</p>
    <p style="margin: 0 0 16px 0;">Are you currently looking at improving your sales or operations process over the next few months? Happy to share a few practical ideas on a brief call if relevant.</p>
    <p style="margin: 0;">Best regards,<br>${senderName}<br>${senderPhone}</p>
  </div>
</body>
</html>`;
  }

  // Followup HTML
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="font-family: Arial, Helvetica, sans-serif; font-size: 14px; line-height: 1.55; color: #1e293b; margin: 0; padding: 0;">
  <div>
    <p style="margin: 0 0 12px 0;">Hi ${greeting},</p>
    <p style="margin: 0 0 12px 0;">Just following up on my previous note in case it got buried.</p>
    <p style="margin: 0 0 12px 0;">Wanted to check if you or your team are currently exploring ways to organize customer follow-ups, sales tracking, or workflow automation at ${company}.</p>
    <p style="margin: 0 0 16px 0;">If this is a priority right now, feel free to reply here and we can connect for a short 10-minute conversation.</p>
    <p style="margin: 0;">Best regards,<br>${senderName}<br>${senderPhone}</p>
  </div>
</body>
</html>`;
}

/**
 * Generates mailto URL with prefilled to, subject and body.
 */
export function buildMailtoUrl(
  toEmail: string,
  subject: string,
  body: string
): string {
  if (!toEmail) return '#';
  return `mailto:${encodeURIComponent(toEmail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

/**
 * Generates direct Gmail web compose URL with prefilled to, subject and body.
 */
export function buildGmailComposeUrl(
  toEmail: string,
  subject: string,
  body: string
): string {
  if (!toEmail) return 'https://mail.google.com';
  return `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(toEmail)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

/**
 * Generates Hostinger Webmail URL.
 */
export function getHostingerWebmailUrl(): string {
  return 'https://mail.hostinger.com';
}
