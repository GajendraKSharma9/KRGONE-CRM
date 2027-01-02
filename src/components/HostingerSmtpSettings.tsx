import React, { useState, useEffect } from 'react';
import {
  Mail,
  Check,
  Server,
  Shield,
  Send,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  Sparkles,
  User,
  Globe,
  ChevronDown,
  ChevronUp,
  Copy,
  Inbox,
  Reply
} from 'lucide-react';
import { emailService, SmtpConfig, EmailServerStatus, EmailDeliveryMode } from '../services/emailService';
import { UserProfile } from '../types';
import { isDemoSession } from '../services/demoService';

interface HostingerSmtpSettingsProps {
  currentUser?: UserProfile | { uid?: string; name?: string; email?: string };
  onSaved?: (config: SmtpConfig) => void;
  compact?: boolean;
}

export const HostingerSmtpSettings: React.FC<HostingerSmtpSettingsProps> = ({
  currentUser,
  onSaved,
  compact = false
}) => {
  const userId = currentUser?.uid;
  const isDemo = isDemoSession();
  const [config, setConfig] = useState<SmtpConfig>(() => emailService.getSmtpConfig(userId));
  const [serverStatus, setServerStatus] = useState<EmailServerStatus | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Live Inbox Deliverability Test
  const [testEmailRecipient, setTestEmailRecipient] = useState(
    () => currentUser?.email || 'gajendraysharma@gmail.com'
  );
  const [sendingTestEmail, setSendingTestEmail] = useState(false);
  const [testEmailResult, setTestEmailResult] = useState<{ success: boolean; message: string } | null>(null);

  // DNS Checklist Toggle
  const [showDeliverabilityGuide, setShowDeliverabilityGuide] = useState(false);
  const [copiedRecord, setCopiedRecord] = useState<string | null>(null);

  useEffect(() => {
    const loaded = emailService.getSmtpConfig(userId);
    if (!loaded.fromName && currentUser?.name) {
      loaded.fromName = currentUser.name;
    }
    setConfig(loaded);

    let mounted = true;
    emailService.getDeliveryStatus().then((status) => {
      if (!mounted) return;
      setServerStatus(status);
      setConfig((prev) => {
        const next = { ...prev };
        if (status.defaultFromEmail && prev.fromEmail === 'consulting@info.krgone.com') {
          next.fromEmail = status.defaultFromEmail;
        }
        if (status.defaultFromName && prev.fromName === 'KRGONE Consulting') {
          next.fromName = status.defaultFromName;
        }
        if (status.defaultReplyTo && prev.replyTo === 'info@krgone.com') {
          next.replyTo = status.defaultReplyTo;
        }
        return next;
      });
    });

    return () => {
      mounted = false;
    };
  }, [userId, currentUser?.name]);

  const isApiMode = config.deliveryMode === 'api';

  const handleCopyRecord = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedRecord(label);
    setTimeout(() => setCopiedRecord(null), 2500);
  };

  const handleApplySubdomainHelper = () => {
    const baseEmail = (config.replyTo || config.fromEmail || 'info@krgone.com').trim();
    const atIdx = baseEmail.indexOf('@');
    if (atIdx === -1) return;
    const domain = baseEmail.slice(atIdx + 1).toLowerCase();
    const cleanRoot = domain.replace(/^(info|connect|mail)\./, '');
    const suggestedFrom = `consulting@info.${cleanRoot}`;
    setConfig((prev) => ({
      ...prev,
      fromEmail: suggestedFrom,
      replyTo: prev.replyTo || baseEmail
    }));
  };

  const handleModeChange = (mode: EmailDeliveryMode) => {
    setTestResult(null);
    setTestEmailResult(null);
    setConfig((prev) => ({
      ...prev,
      deliveryMode: mode
    }));
  };

  const handleTestConnection = async () => {
    if (isApiMode) {
      if (!config.fromEmail.trim() || !config.replyTo.trim()) {
        setTestResult({
          success: false,
          message: 'Please enter both your Verified Sending Address and Hostinger Reply-To Inbox.'
        });
        return;
      }
    } else if (!config.user.trim() || !config.pass.trim()) {
      setTestResult({
        success: false,
        message: 'Please enter both Hostinger mailbox username and mailbox password.'
      });
      return;
    }

    setTesting(true);
    setTestResult(null);

    try {
      const res = await emailService.testConnection(config);
      setTestResult({
        success: true,
        message: res.message || 'Email delivery connection verified successfully!'
      });
    } catch (err: any) {
      setTestResult({
        success: false,
        message: err.message || 'Verification failed. Please check your configuration.'
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSendInboxTestEmail = async () => {
    if (!testEmailRecipient || !testEmailRecipient.includes('@')) {
      setTestEmailResult({ success: false, message: 'Please enter a valid recipient email address.' });
      return;
    }

    if (!isApiMode && (!config.user.trim() || !config.pass.trim())) {
      setTestEmailResult({ success: false, message: 'Please save your Hostinger mailbox password first.' });
      return;
    }

    setSendingTestEmail(true);
    setTestEmailResult(null);

    try {
      const testSubject = `Quick check - ${config.fromName || 'KRGONE Consulting'}`;
      const replyInbox = config.replyTo || config.fromEmail;
      const testBody = `Hi,\n\nSending a quick note to verify Primary Inbox delivery and reply routing.\n\nCould you reply once to confirm this message arrived in your main inbox?\n\nBest regards,\n${config.fromName}\n${config.phone || ''}`.trim();

      const res = await emailService.sendEmail({
        to: testEmailRecipient.trim(),
        subject: testSubject,
        text: testBody,
        smtpConfig: config
      });

      setTestEmailResult({
        success: true,
        message: res.demoSimulated
          ? `Demo test logged for ${testEmailRecipient}. Sign in with your workspace account to send a live test email.`
          : `Test email sent to ${testEmailRecipient}! Replies to this email will route straight to ${replyInbox}.`
      });
    } catch (err: any) {
      setTestEmailResult({
        success: false,
        message: err.message || 'Failed to send test email. Please check your settings.'
      });
    } finally {
      setSendingTestEmail(false);
    }
  };

  const handleSave = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setSaving(true);
    try {
      const saved = emailService.saveSmtpConfig(config, userId);
      setConfig(saved);
      setSaveSuccess(true);
      onSaved?.(saved);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      console.error('Failed to save email config:', err);
    } finally {
      setSaving(false);
    }
  };

  const replyDomain = (config.replyTo || 'krgone.com').includes('@')
    ? (config.replyTo || 'krgone.com').split('@')[1].replace(/^(info|connect|mail)\./i, '')
    : 'krgone.com';
  const sendDomain = (config.fromEmail || '').includes('@')
    ? config.fromEmail.split('@')[1]
    : `info.${replyDomain}`;

  return (
    <div className={`bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden text-left ${compact ? 'p-4' : 'p-6'}`}>
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100 mb-5">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-purple-100 flex items-center justify-center text-purple-700 font-bold">
            <Mail className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900 flex flex-wrap items-center gap-2">
              <span>Automated Email &amp; Inbox Protection Setup</span>
              <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-full border border-emerald-200 uppercase tracking-wide flex items-center space-x-1">
                <Shield className="w-2.5 h-2.5 text-emerald-600" />
                <span>{isApiMode ? 'Protected API Relay' : 'Direct SMTP'}</span>
              </span>
            </h3>
            <p className="text-xs text-slate-500">
              Send directory outreach via a protected domain relay while every customer reply lands straight in your{' '}
              <strong className="text-slate-800">Hostinger inbox</strong>.
            </p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSave} className="space-y-4">
        {/* Delivery Engine Selector */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => handleModeChange('api')}
            className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
              isApiMode
                ? 'bg-emerald-50/70 border-emerald-500 ring-2 ring-emerald-500/15'
                : 'bg-slate-50 border-slate-200 hover:border-slate-300'
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-bold text-slate-900 flex items-center space-x-1.5">
                <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                <span>Cloud Email API Relay</span>
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                Recommended
              </span>
            </div>
            <p className="text-[11px] text-slate-600 leading-relaxed">
              Protects your Hostinger domain reputation with authenticated SPF/DKIM &amp; routes all replies to your Hostinger inbox.
            </p>
          </button>

          <button
            type="button"
            onClick={() => handleModeChange('smtp')}
            className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
              !isApiMode
                ? 'bg-purple-50/70 border-purple-500 ring-2 ring-purple-500/15'
                : 'bg-slate-50 border-slate-200 hover:border-slate-300'
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-bold text-slate-900 flex items-center space-x-1.5">
                <Server className="w-3.5 h-3.5 text-purple-600" />
                <span>Hostinger Direct SMTP</span>
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200 text-slate-700">
                1-to-1 Fallback
              </span>
            </div>
            <p className="text-[11px] text-slate-600 leading-relaxed">
              Sends directly through <span className="font-mono">smtp.hostinger.com</span> using your Hostinger mailbox password.
            </p>
          </button>
        </div>

        {/* Server API Status Banner when in API mode */}
        {isApiMode && !isDemo && serverStatus && (
          <div
            className={`p-3 rounded-xl border text-xs flex items-start space-x-2 ${
              serverStatus.apiConfigured
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-amber-50 border-amber-200 text-amber-900'
            }`}
          >
            {serverStatus.apiConfigured ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            )}
            <div className="space-y-0.5">
              <p className="font-bold">
                {serverStatus.apiConfigured
                  ? 'Server Email Relay API Key is Active'
                  : 'Server Email Relay API Key Required in Hosting Environment'}
              </p>
              <p className="text-[11px] leading-relaxed">
                {serverStatus.apiConfigured
                  ? 'No mailbox password is required in the browser. Click "Verify Relay & Domain" below to confirm your sending domain is verified.'
                  : 'Ask your administrator to set the server email relay secret in hosting environment variables (or switch to Hostinger Direct SMTP temporarily).'}
              </p>
            </div>
          </div>
        )}

        {/* Row 1: Display Sender Name & Verified Sending Address */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center space-x-1.5">
              <User className="w-3.5 h-3.5 text-blue-600" />
              <span>Display Sender Name</span>
            </label>
            <input
              type="text"
              required
              value={config.fromName}
              onChange={(e) => setConfig({ ...config, fromName: e.target.value })}
              placeholder="e.g. KRGONE Consulting"
              className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-semibold text-slate-900 focus:bg-white focus:ring-2 focus:ring-purple-500/20"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-bold text-slate-700 flex items-center space-x-1.5">
                <Globe className="w-3.5 h-3.5 text-purple-600" />
                <span>{isApiMode ? 'Verified Sending Address' : 'Sender Email (Display Address)'}</span>
              </label>
              {isApiMode && (
                <button
                  type="button"
                  onClick={handleApplySubdomainHelper}
                  className="text-[10px] font-bold text-emerald-700 hover:underline cursor-pointer"
                >
                  Use info.{replyDomain}
                </button>
              )}
            </div>
            <input
              type="email"
              required
              value={config.fromEmail}
              onChange={(e) => setConfig({ ...config, fromEmail: e.target.value })}
              placeholder={isApiMode ? `consulting@info.${replyDomain}` : `info@${replyDomain}`}
              className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-semibold text-slate-900 focus:bg-white focus:ring-2 focus:ring-purple-500/20 font-mono"
            />
            <span className="text-[10px] text-slate-500 mt-0.5 block">
              {isApiMode
                ? `Tip: Send from a subdomain (e.g. consulting@info.${replyDomain}) to shield your main domain.`
                : 'Address shown in the From header.'}
            </span>
          </div>
        </div>

        {/* Dedicated Hostinger Reply-To Inbox Box */}
        <div className="p-3.5 bg-blue-50/70 rounded-xl border border-blue-200 space-y-1.5">
          <label className="block text-xs font-bold text-blue-950 flex items-center space-x-1.5">
            <Reply className="w-3.5 h-3.5 text-blue-600" />
            <span>Hostinger Reply-To Inbox (Where Replies Land)</span>
          </label>
          <input
            type="email"
            required
            value={config.replyTo}
            onChange={(e) => setConfig({ ...config, replyTo: e.target.value })}
            placeholder="info@krgone.com"
            className="w-full px-3.5 py-2 bg-white border border-blue-200 rounded-xl text-xs font-semibold text-slate-900 focus:ring-2 focus:ring-blue-500/20 font-mono"
          />
          <p className="text-[11px] text-blue-800">
            Whenever any contact clicks <strong>Reply</strong>, their email goes directly to this{' '}
            <strong>Hostinger mailbox</strong> — even when sending from a protected subdomain.
          </p>
        </div>

        {/* Message Format Selector (Plain-Text Max Primary Inbox vs Clean HTML) */}
        <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-xs font-bold text-slate-800 block">
              Message Format (Primary Inbox Protection)
            </span>
            <span className="text-[11px] text-slate-500">
              Plain-Text sends without HTML styling or tracked tags—best for new domains to avoid Spam/Promotions.
            </span>
          </div>
          <div className="inline-flex rounded-lg bg-white border border-slate-200 p-0.5 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => setConfig({ ...config, sendFormat: 'plain' })}
              className={`px-3 py-1.5 rounded-md transition cursor-pointer ${
                (config.sendFormat || 'plain') === 'plain'
                  ? 'bg-emerald-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Plain-Text (Max Inbox)
            </button>
            <button
              type="button"
              onClick={() => setConfig({ ...config, sendFormat: 'html' })}
              className={`px-3 py-1.5 rounded-md transition cursor-pointer ${
                config.sendFormat === 'html'
                  ? 'bg-purple-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Clean 1-to-1 HTML
            </button>
          </div>
        </div>

        {/* Hostinger SMTP Password Credentials (ONLY when SMTP mode selected) */}
        {!isApiMode && (
          <div className="p-4 bg-purple-50/50 rounded-xl border border-purple-100 space-y-3">
            <div className="flex items-center space-x-1.5 text-xs font-bold text-purple-900 mb-1">
              <Server className="w-4 h-4 text-purple-600" />
              <span>Hostinger Mailbox Authentication Credentials</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Main Hostinger Mailbox Username:
                </label>
                <input
                  type="email"
                  required={!isApiMode}
                  value={config.user}
                  onChange={(e) => setConfig({ ...config, user: e.target.value })}
                  placeholder="info@krgone.com"
                  className="w-full px-3.5 py-2 bg-white border border-purple-200 rounded-xl text-xs font-semibold text-slate-900 focus:ring-2 focus:ring-purple-500/20 font-mono"
                />
                <span className="text-[10px] text-slate-500 mt-0.5 block">Your primary Hostinger account email.</span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Hostinger Mailbox Password:
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required={!isApiMode}
                    value={config.pass}
                    onChange={(e) => setConfig({ ...config, pass: e.target.value })}
                    placeholder="Enter your mailbox password"
                    className="w-full pl-3.5 pr-10 py-2 bg-white border border-purple-200 rounded-xl text-xs font-semibold text-slate-900 focus:ring-2 focus:ring-purple-500/20 font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <span className="text-[10px] text-slate-500 mt-0.5 block">Saved locally in your browser session.</span>
              </div>
            </div>

            <div className="pt-2 border-t border-purple-100 flex flex-wrap items-center justify-between text-[11px] text-slate-600">
              <span className="font-mono">Server: <strong>smtp.hostinger.com</strong> | Port: <strong>465 (SSL)</strong></span>
              <span className="text-emerald-700 font-semibold flex items-center space-x-1">
                <Shield className="w-3 h-3 text-emerald-600" />
                <span>SPF &amp; Return-Path Aligned</span>
              </span>
            </div>
          </div>
        )}

        {/* Verification Feedback */}
        {testResult && (
          <div className={`p-3 rounded-xl border text-xs flex items-center space-x-2 animate-in fade-in duration-150 ${
            testResult.success ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-800'
          }`}>
            {testResult.success ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            )}
            <span className="font-medium">{testResult.message}</span>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-between pt-2 gap-2">
          <button
            type="button"
            onClick={handleTestConnection}
            disabled={testing}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition flex items-center space-x-1.5 cursor-pointer"
          >
            {testing ? (
              <div className="w-3.5 h-3.5 border-2 border-slate-700 border-t-transparent rounded-full animate-spin" />
            ) : (
              <Send className="w-3.5 h-3.5 text-purple-600" />
            )}
            <span>{testing ? 'Verifying...' : isApiMode ? 'Verify Relay & Domain' : 'Test Hostinger Auth'}</span>
          </button>

          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 bg-purple-600 hover:bg-purple-700 active:bg-purple-800 text-white font-bold rounded-xl text-xs transition shadow-sm flex items-center space-x-1.5 cursor-pointer"
          >
            {saving ? (
              <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : saveSuccess ? (
              <Check className="w-3.5 h-3.5 text-emerald-300" />
            ) : (
              <Check className="w-3.5 h-3.5" />
            )}
            <span>{saveSuccess ? 'Saved & Active!' : 'Save Email Configuration'}</span>
          </button>
        </div>

        {/* LIVE INBOX DELIVERABILITY TEST CARD */}
        <div className="mt-5 pt-4 border-t border-slate-200">
          <div className="p-4 bg-emerald-50/50 rounded-xl border border-emerald-200 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Inbox className="w-4 h-4 text-emerald-700" />
                <span className="text-xs font-bold text-emerald-950">Send Live Deliverability Test to Your Inbox</span>
              </div>
              <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded border border-emerald-300">
                Inbox Verification
              </span>
            </div>
            <p className="text-[11px] text-emerald-800">
              Send a test email to your personal Gmail or Outlook inbox to verify Primary Inbox placement and confirm replies route to{' '}
              <strong>{config.replyTo || config.fromEmail}</strong>.
            </p>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="email"
                value={testEmailRecipient}
                onChange={(e) => setTestEmailRecipient(e.target.value)}
                placeholder="e.g. gajendraysharma@gmail.com"
                className="flex-1 min-w-[220px] px-3 py-1.5 bg-white border border-emerald-300 rounded-lg text-xs text-slate-800 focus:ring-2 focus:ring-emerald-500/30"
              />
              <button
                type="button"
                disabled={sendingTestEmail}
                onClick={handleSendInboxTestEmail}
                className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg text-xs transition shadow-xs flex items-center space-x-1.5 cursor-pointer"
              >
                {sendingTestEmail ? (
                  <>
                    <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Sending Test...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-3 h-3" />
                    <span>Send Test Email</span>
                  </>
                )}
              </button>
            </div>

            {testEmailResult && (
              <div className={`p-2.5 rounded-lg border text-xs flex items-center space-x-2 animate-in fade-in duration-150 ${
                testEmailResult.success ? 'bg-white border-emerald-300 text-emerald-900' : 'bg-white border-red-300 text-red-900'
              }`}>
                {testEmailResult.success ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                )}
                <span className="font-semibold">{testEmailResult.message}</span>
              </div>
            )}
          </div>
        </div>

        {/* DOMAIN HEALTH (SPF / DKIM / DMARC + HOSTINGER MX SAFETY) ACCORDION */}
        <div className="mt-3">
          <button
            type="button"
            onClick={() => setShowDeliverabilityGuide(!showDeliverabilityGuide)}
            className="w-full flex items-center justify-between p-3 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 transition cursor-pointer"
          >
            <div className="flex items-center space-x-2">
              <Shield className="w-4 h-4 text-indigo-600" />
              <span>
                {isApiMode
                  ? `Domain & Hostinger Inbox Protection Checklist (${sendDomain})`
                  : `Hostinger Domain Deliverability Checklist (SPF, DKIM, DMARC)`}
              </span>
            </div>
            {showDeliverabilityGuide ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
          </button>

          {showDeliverabilityGuide && (
            <div className="mt-2 p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3 text-xs animate-in fade-in duration-150">
              {isApiMode ? (
                <>
                  <p className="text-[11px] text-slate-600">
                    For maximum Primary Inbox placement while keeping all replies inside Hostinger:
                  </p>
                  <div className="p-3 bg-white rounded-lg border border-slate-200 space-y-1">
                    <span className="font-bold text-slate-900 block">1. Keep Hostinger MX Records Untouched</span>
                    <p className="text-[11px] text-slate-600">
                      Do not alter MX records on <strong>{replyDomain}</strong>. All replies to{' '}
                      <span className="font-mono">{config.replyTo || `info@${replyDomain}`}</span> arrive inside your Hostinger mailbox.
                    </p>
                  </div>
                  <div className="p-3 bg-white rounded-lg border border-slate-200 space-y-1">
                    <span className="font-bold text-slate-900 block">2. Verify Your Sending Subdomain ({sendDomain})</span>
                    <p className="text-[11px] text-slate-600">
                      Add the DKIM and SPF TXT records provided by your email relay dashboard inside Hostinger DNS for{' '}
                      <span className="font-mono">{sendDomain}</span>.
                    </p>
                  </div>
                  <div className="p-3 bg-white rounded-lg border border-slate-200 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900">3. DMARC Policy Record</span>
                      <button
                        type="button"
                        onClick={() => handleCopyRecord(`v=DMARC1; p=quarantine; rua=mailto:${config.replyTo || `info@${replyDomain}`}`, 'dmarc-api')}
                        className="text-[10px] font-bold text-blue-600 hover:underline flex items-center space-x-1"
                      >
                        {copiedRecord === 'dmarc-api' ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedRecord === 'dmarc-api' ? 'Copied' : 'Copy Value'}</span>
                      </button>
                    </div>
                    <div className="text-[11px] font-mono text-slate-600 bg-slate-50 p-1.5 rounded border border-slate-100 break-all">
                      Type: TXT | Host: _dmarc | Value: v=DMARC1; p=quarantine; rua=mailto:{config.replyTo || `info@${replyDomain}`}
                    </div>
                  </div>
                  <div className="p-3 bg-emerald-50/70 rounded-lg border border-emerald-200 space-y-1">
                    <span className="font-bold text-emerald-950 block">4. Disable Open &amp; Click Tracking for Primary Inbox</span>
                    <p className="text-[11px] text-emerald-900">
                      Keep <strong>Open Tracking</strong> and <strong>Click Tracking</strong> turned <strong>OFF</strong> on <span className="font-mono">{sendDomain}</span> in your email relay domain settings, and use <strong>Plain-Text (Max Inbox)</strong> mode so Gmail does not route messages to Promotions.
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <p className="text-[11px] text-slate-600">
                    Ensure these 3 DNS records are active in your <strong>Hostinger Control Panel → Emails → {replyDomain} → DNS / Mail Records</strong>:
                  </p>
                  <div className="p-3 bg-white rounded-lg border border-slate-200 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900">1. SPF Record</span>
                      <button
                        type="button"
                        onClick={() => handleCopyRecord('v=spf1 include:_spf.mail.hostinger.com ~all', 'spf')}
                        className="text-[10px] font-bold text-blue-600 hover:underline flex items-center space-x-1"
                      >
                        {copiedRecord === 'spf' ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedRecord === 'spf' ? 'Copied' : 'Copy Value'}</span>
                      </button>
                    </div>
                    <div className="text-[11px] font-mono text-slate-600 bg-slate-50 p-1.5 rounded border border-slate-100">
                      Type: TXT | Host: @ | Value: v=spf1 include:_spf.mail.hostinger.com ~all
                    </div>
                  </div>

                  <div className="p-3 bg-white rounded-lg border border-slate-200 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900">2. DKIM (DomainKeys Identified Mail)</span>
                      <span className="text-[10px] text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded font-bold border border-emerald-200">
                        Hostinger Auto-Generated
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600">
                      Generated automatically in Hostinger Mail panel to cryptographically sign every outgoing message.
                    </p>
                  </div>

                  <div className="p-3 bg-white rounded-lg border border-slate-200 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900">3. DMARC Record</span>
                      <button
                        type="button"
                        onClick={() => handleCopyRecord('v=DMARC1; p=none; sp=none;', 'dmarc')}
                        className="text-[10px] font-bold text-blue-600 hover:underline flex items-center space-x-1"
                      >
                        {copiedRecord === 'dmarc' ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedRecord === 'dmarc' ? 'Copied' : 'Copy Value'}</span>
                      </button>
                    </div>
                    <div className="text-[11px] font-mono text-slate-600 bg-slate-50 p-1.5 rounded border border-slate-100">
                      Type: TXT | Host: _dmarc | Value: v=DMARC1; p=none; sp=none;
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </form>
    </div>
  );
};
