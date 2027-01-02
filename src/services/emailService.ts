import { auth } from '../firebase/config';
import { isDemoSession } from './demoService';

/**
 * KRG ONE PMS - Email Dispatcher Service
 * Supports:
 * 1. Protected Cloud Email API Relay (Subdomain isolation + Hostinger Reply-To inbox)
 * 2. Hostinger Direct SMTP (1-to-1 fallback)
 */

export type EmailDeliveryMode = 'api' | 'smtp';
export type EmailSendFormat = 'plain' | 'html';

export interface SmtpConfig {
  deliveryMode: EmailDeliveryMode;
  sendFormat: EmailSendFormat; // 'plain' maximizes Primary Inbox placement for outreach
  host: string;
  port: number;
  secure: boolean;
  user: string; // Hostinger authentication mailbox username (e.g. info@krgone.com)
  pass: string; // Mailbox password (only needed for SMTP mode)
  fromName: string; // Display Name (e.g. KRGONE Consulting)
  fromEmail: string; // Verified Sender Email / Subdomain (e.g. consulting@info.krgone.com)
  replyTo: string; // Hostinger Reply-To Inbox (where prospect replies land)
  phone?: string;
}

export interface EmailServerStatus {
  apiConfigured: boolean;
  smtpEnvConfigured: boolean;
  defaultFromEmail?: string;
  defaultFromName?: string;
  defaultReplyTo?: string;
}

export const DEFAULT_HOSTINGER_CONFIG: SmtpConfig = {
  deliveryMode: 'api',
  sendFormat: 'plain',
  host: 'smtp.hostinger.com',
  port: 465,
  secure: true,
  user: 'info@krgone.com',
  pass: '',
  fromName: 'KRGONE Consulting',
  fromEmail: 'consulting@info.krgone.com',
  replyTo: 'info@krgone.com',
  phone: '+91 7300300330'
};

const SMTP_STORAGE_KEY_PREFIX = 'krgone_smtp_config_';

async function getAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json'
  };

  if (auth.currentUser) {
    try {
      const token = await auth.currentUser.getIdToken();
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
    } catch (e) {
      console.warn('Unable to get auth token for email request:', e);
    }
  }

  return headers;
}

export const emailService = {
  /**
   * Retrieves the email delivery configuration for the current user or falls back to defaults.
   */
  getSmtpConfig(userId?: string): SmtpConfig {
    try {
      const key = `${SMTP_STORAGE_KEY_PREFIX}${userId || 'default'}`;
      const stored = localStorage.getItem(key);
      if (stored) {
        const parsed = JSON.parse(stored);
        const inferredMode: EmailDeliveryMode =
          parsed.deliveryMode === 'smtp' || parsed.deliveryMode === 'api'
            ? parsed.deliveryMode
            : parsed.pass && String(parsed.pass).trim()
            ? 'smtp'
            : 'api';

        const legacyPersonalName = parsed.fromName === 'Gajendra Sharma';
        const legacyPersonalFrom =
          parsed.fromEmail === 'gajendra.sharma@krgone.com' ||
          parsed.fromEmail === 'gajendra@connect.krgone.com' ||
          parsed.fromEmail === 'consulting@connect.krgone.com';
        const legacyPersonalReply = parsed.replyTo === 'gajendra.sharma@krgone.com';

        const sendFormat: EmailSendFormat =
          parsed.sendFormat === 'html' ? 'html' : 'plain';

        return {
          ...DEFAULT_HOSTINGER_CONFIG,
          ...parsed,
          deliveryMode: inferredMode,
          sendFormat,
          fromName: legacyPersonalName ? DEFAULT_HOSTINGER_CONFIG.fromName : (parsed.fromName || DEFAULT_HOSTINGER_CONFIG.fromName),
          fromEmail: legacyPersonalFrom ? DEFAULT_HOSTINGER_CONFIG.fromEmail : (parsed.fromEmail || DEFAULT_HOSTINGER_CONFIG.fromEmail),
          replyTo: legacyPersonalReply ? DEFAULT_HOSTINGER_CONFIG.replyTo : (parsed.replyTo || DEFAULT_HOSTINGER_CONFIG.replyTo)
        };
      }
    } catch (e) {
      console.warn('Failed to parse stored email config:', e);
    }
    return { ...DEFAULT_HOSTINGER_CONFIG };
  },

  /**
   * Saves the email delivery configuration for the current user.
   */
  saveSmtpConfig(config: Partial<SmtpConfig>, userId?: string): SmtpConfig {
    const existing = this.getSmtpConfig(userId);
    const updated: SmtpConfig = {
      ...existing,
      ...config,
      deliveryMode: config.deliveryMode || existing.deliveryMode || 'api',
      sendFormat: config.sendFormat || existing.sendFormat || 'plain',
      replyTo: (config.replyTo ?? existing.replyTo ?? config.fromEmail ?? existing.fromEmail ?? '').trim(),
      port: Number(config.port || existing.port || 465),
      secure: config.port === 465 || config.secure !== false
    };

    try {
      const key = `${SMTP_STORAGE_KEY_PREFIX}${userId || 'default'}`;
      localStorage.setItem(key, JSON.stringify(updated));
    } catch (e) {
      console.warn('Failed to save email config to localStorage:', e);
    }

    return updated;
  },

  /**
   * Checks whether the server-side Email Relay API key is configured (safe non-secret check).
   */
  async getDeliveryStatus(): Promise<EmailServerStatus> {
    if (isDemoSession() || !auth.currentUser) {
      return {
        apiConfigured: false,
        smtpEnvConfigured: false
      };
    }

    try {
      const headers = await getAuthHeaders();
      const response = await fetch('/api/email/status', {
        method: 'GET',
        headers
      });
      if (!response.ok) {
        return { apiConfigured: false, smtpEnvConfigured: false };
      }
      const data = await response.json();
      return {
        apiConfigured: Boolean(data.apiConfigured),
        smtpEnvConfigured: Boolean(data.smtpEnvConfigured),
        defaultFromEmail: data.defaultFromEmail || '',
        defaultFromName: data.defaultFromName || '',
        defaultReplyTo: data.defaultReplyTo || ''
      };
    } catch {
      return { apiConfigured: false, smtpEnvConfigured: false };
    }
  },

  /**
   * Tests either Protected Cloud Email API domain readiness or Hostinger SMTP authentication.
   */
  async testConnection(config: Partial<SmtpConfig>): Promise<{ success: boolean; message: string }> {
    const mode: EmailDeliveryMode = config.deliveryMode || 'api';

    if (isDemoSession()) {
      return {
        success: true,
        message:
          mode === 'api'
            ? 'Demo preview mode active. Sign in with your workspace account to verify live email relay domain status.'
            : 'Demo preview mode active. Sign in with your workspace account to verify Hostinger SMTP.'
      };
    }

    const headers = await getAuthHeaders();
    const payload =
      mode === 'api'
        ? {
            deliveryMode: 'api',
            fromEmail: config.fromEmail,
            replyTo: config.replyTo || config.fromEmail
          }
        : {
            deliveryMode: 'smtp',
            host: config.host || 'smtp.hostinger.com',
            port: Number(config.port || 465),
            secure: config.secure !== false,
            user: config.user,
            pass: config.pass
          };

    const response = await fetch('/api/email/test', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload)
    });

    let data: any;
    const responseText = await response.text();
    try {
      data = JSON.parse(responseText);
    } catch {
      throw new Error(`Server returned non-JSON response (${response.status}): ${responseText.substring(0, 100)}`);
    }

    if (!response.ok || !data.success) {
      throw new Error(data.error || 'Failed to verify email delivery configuration.');
    }

    return data;
  },

  /**
   * Dispatches 1-Click Email via Cloud Email Relay API (with Hostinger Reply-To) or Hostinger SMTP.
   */
  async sendEmail(params: {
    to: string;
    subject: string;
    text: string;
    html?: string;
    smtpConfig: SmtpConfig;
  }): Promise<{
    success: boolean;
    messageId: string;
    sentFrom: string;
    sentTo: string;
    replyTo?: string;
    provider?: string;
    demoSimulated?: boolean;
  }> {
    const mode: EmailDeliveryMode = params.smtpConfig?.deliveryMode || 'api';

    if (isDemoSession()) {
      const fromName = params.smtpConfig?.fromName || DEFAULT_HOSTINGER_CONFIG.fromName;
      const fromEmail = params.smtpConfig?.fromEmail || DEFAULT_HOSTINGER_CONFIG.fromEmail;
      const replyTo = params.smtpConfig?.replyTo || fromEmail;
      return {
        success: true,
        messageId: `demo_msg_${Date.now()}`,
        sentFrom: `"${fromName}" <${fromEmail}>`,
        sentTo: params.to,
        replyTo,
        provider: mode === 'api' ? 'cloud-relay' : 'smtp',
        demoSimulated: true
      };
    }

    const headers = await getAuthHeaders();
    const emailConfig =
      mode === 'api'
        ? {
            deliveryMode: 'api' as const,
            fromName: params.smtpConfig.fromName,
            fromEmail: params.smtpConfig.fromEmail,
            replyTo: params.smtpConfig.replyTo || params.smtpConfig.fromEmail
          }
        : params.smtpConfig;

    const response = await fetch('/api/email/send', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        to: params.to,
        subject: params.subject,
        text: params.text,
        html: params.html,
        deliveryMode: mode,
        emailConfig
      })
    });

    let data: any;
    const responseText = await response.text();
    try {
      data = JSON.parse(responseText);
    } catch {
      throw new Error(`Server returned non-JSON response (${response.status}): ${responseText.substring(0, 100)}`);
    }

    if (!response.ok || !data.success) {
      throw new Error(data.error || 'Failed to dispatch email.');
    }

    return data;
  }
};
