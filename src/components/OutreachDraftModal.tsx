import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  MessageSquare,
  Mail,
  BookmarkPlus,
  Trash2,
  RotateCcw,
  CheckCircle2,
  Sparkles,
  Repeat,
  Eye,
  Building2,
  User,
  Layers,
  Check
} from 'lucide-react';
import { ActiveOutreachDraft, Business, OutreachPreset, UserProfile } from '../types';
import {
  WHATSAPP_TEMPLATES,
  buildCustomWhatsAppMessage
} from '../utils/whatsappTemplates';
import {
  EMAIL_TEMPLATES,
  DEFAULT_SENDER,
  buildCustomEmailSubject,
  buildCustomEmailBody
} from '../utils/emailTemplates';
import { STARTER_CATEGORY_PRESETS } from '../services/outreachTemplateService';

interface OutreachDraftModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeDraft: ActiveOutreachDraft;
  presets: OutreachPreset[];
  sampleBusiness?: Business | null;
  currentUser: UserProfile;
  onApplyDraft: (draft: ActiveOutreachDraft) => Promise<void>;
  onResetDefaults: () => Promise<void>;
  onSavePreset: (preset: {
    id?: string;
    name: string;
    category: string;
    whatsappTemplate: string;
    emailSubject: string;
    emailBody: string;
  }) => Promise<OutreachPreset>;
  onDeletePreset: (presetId: string) => Promise<void>;
}

const PLACEHOLDER_TOKENS = [
  { token: '{CompanyName}', label: 'Company Name' },
  { token: '{ContactName}', label: 'Name / Sir' },
  { token: '{Industry}', label: 'Category / Industry' },
  { token: '{City}', label: 'City' },
  { token: '{SenderName}', label: 'Your Name' },
  { token: '{SenderPhone}', label: 'Your Phone' },
  { token: '{SenderEmail}', label: 'Your Email' }
];

export const OutreachDraftModal: React.FC<OutreachDraftModalProps> = ({
  isOpen,
  onClose,
  activeDraft,
  presets,
  sampleBusiness,
  currentUser,
  onApplyDraft,
  onResetDefaults,
  onSavePreset,
  onDeletePreset
}) => {
  const [activeTab, setActiveTab] = useState<'whatsapp' | 'email'>('whatsapp');
  const [presetName, setPresetName] = useState(activeDraft.presetName || 'Custom Batch Draft');
  const [selectedPresetId, setSelectedPresetId] = useState<string>(activeDraft.presetId || '');

  const [useCustomWhatsapp, setUseCustomWhatsapp] = useState(activeDraft.useCustomWhatsapp);
  const [whatsappDraft, setWhatsappDraft] = useState(
    activeDraft.whatsappDraft || WHATSAPP_TEMPLATES.cold.template
  );

  const [useCustomEmail, setUseCustomEmail] = useState(activeDraft.useCustomEmail);
  const [emailSubjectDraft, setEmailSubjectDraft] = useState(
    activeDraft.emailSubjectDraft || EMAIL_TEMPLATES.cold.defaultSubject
  );
  const [emailBodyDraft, setEmailBodyDraft] = useState(
    activeDraft.emailBodyDraft || EMAIL_TEMPLATES.cold.template
  );

  const [previewWithoutName, setPreviewWithoutName] = useState(true);
  const [focusedEmailField, setFocusedEmailField] = useState<'subject' | 'body'>('body');

  // Inline Save Preset UI
  const [showSavePresetForm, setShowSavePresetForm] = useState(false);
  const [newPresetName, setNewPresetName] = useState('');
  const [newPresetCategory, setNewPresetCategory] = useState('');
  const [savingDraft, setSavingDraft] = useState(false);
  const [savingPreset, setSavingPreset] = useState(false);
  const [feedback, setFeedback] = useState('');

  const waTextareaRef = useRef<HTMLTextAreaElement>(null);
  const emailSubjectRef = useRef<HTMLInputElement>(null);
  const emailBodyRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (isOpen) {
      setPresetName(activeDraft.presetName || 'Custom Batch Draft');
      setSelectedPresetId(activeDraft.presetId || '');
      setUseCustomWhatsapp(activeDraft.useCustomWhatsapp);
      setWhatsappDraft(activeDraft.whatsappDraft || WHATSAPP_TEMPLATES.cold.template);
      setUseCustomEmail(activeDraft.useCustomEmail);
      setEmailSubjectDraft(activeDraft.emailSubjectDraft || EMAIL_TEMPLATES.cold.defaultSubject);
      setEmailBodyDraft(activeDraft.emailBodyDraft || EMAIL_TEMPLATES.cold.template);
      setShowSavePresetForm(false);
      setFeedback('');
    }
  }, [isOpen, activeDraft]);

  if (!isOpen) return null;

  const sampleCompany = sampleBusiness?.companyName || 'Apex Motors';
  const sampleContact = previewWithoutName
    ? ''
    : (sampleBusiness?.contactPerson && sampleBusiness.contactPerson.trim() && sampleBusiness.contactPerson !== '-'
        ? sampleBusiness.contactPerson
        : 'Rajesh Sharma');
  const sampleIndustry = sampleBusiness?.industry || 'Used Car Dealers';
  const sampleCity = sampleBusiness?.city || 'Jaipur';

  const senderVars = {
    senderName: currentUser?.name || DEFAULT_SENDER.name,
    senderEmail: currentUser?.email || DEFAULT_SENDER.email,
    senderPhone: DEFAULT_SENDER.phone
  };

  const renderedWhatsappPreview = buildCustomWhatsAppMessage(whatsappDraft, {
    contactPerson: sampleContact,
    companyName: sampleCompany,
    industry: sampleIndustry,
    city: sampleCity,
    ...senderVars
  });

  const renderedEmailSubjectPreview = buildCustomEmailSubject(emailSubjectDraft, {
    contactPerson: sampleContact,
    companyName: sampleCompany,
    industry: sampleIndustry,
    city: sampleCity,
    ...senderVars
  });

  const renderedEmailBodyPreview = buildCustomEmailBody(
    emailBodyDraft,
    {
      contactPerson: sampleContact,
      companyName: sampleCompany,
      industry: sampleIndustry,
      city: sampleCity,
      ...senderVars
    },
    {
      name: senderVars.senderName,
      email: senderVars.senderEmail,
      phone: senderVars.senderPhone
    }
  );

  const insertToken = (token: string) => {
    if (activeTab === 'whatsapp') {
      const el = waTextareaRef.current;
      if (el) {
        const start = el.selectionStart ?? whatsappDraft.length;
        const end = el.selectionEnd ?? whatsappDraft.length;
        const next = whatsappDraft.slice(0, start) + token + whatsappDraft.slice(end);
        setWhatsappDraft(next);
        setUseCustomWhatsapp(true);
        setTimeout(() => {
          el.focus();
          el.setSelectionRange(start + token.length, start + token.length);
        }, 0);
      } else {
        setWhatsappDraft((prev) => prev + token);
        setUseCustomWhatsapp(true);
      }
      return;
    }

    if (focusedEmailField === 'subject') {
      const el = emailSubjectRef.current;
      if (el) {
        const start = el.selectionStart ?? emailSubjectDraft.length;
        const end = el.selectionEnd ?? emailSubjectDraft.length;
        const next = emailSubjectDraft.slice(0, start) + token + emailSubjectDraft.slice(end);
        setEmailSubjectDraft(next);
        setUseCustomEmail(true);
        setTimeout(() => {
          el.focus();
          el.setSelectionRange(start + token.length, start + token.length);
        }, 0);
      } else {
        setEmailSubjectDraft((prev) => prev + token);
        setUseCustomEmail(true);
      }
    } else {
      const el = emailBodyRef.current;
      if (el) {
        const start = el.selectionStart ?? emailBodyDraft.length;
        const end = el.selectionEnd ?? emailBodyDraft.length;
        const next = emailBodyDraft.slice(0, start) + token + emailBodyDraft.slice(end);
        setEmailBodyDraft(next);
        setUseCustomEmail(true);
        setTimeout(() => {
          el.focus();
          el.setSelectionRange(start + token.length, start + token.length);
        }, 0);
      } else {
        setEmailBodyDraft((prev) => prev + token);
        setUseCustomEmail(true);
      }
    }
  };

  const loadPresetIntoEditor = (preset: {
    id?: string;
    name: string;
    category?: string;
    whatsappTemplate: string;
    emailSubject: string;
    emailBody: string;
  }) => {
    setSelectedPresetId(preset.id || '');
    setPresetName(preset.name);
    setWhatsappDraft(preset.whatsappTemplate);
    setEmailSubjectDraft(preset.emailSubject);
    setEmailBodyDraft(preset.emailBody);
    setUseCustomWhatsapp(true);
    setUseCustomEmail(true);
    setFeedback(`Loaded "${preset.name}". Click "Apply & Use for Outreach" to activate across contacts.`);
  };

  const loadFixedDefault = (kind: 'cold' | 'followup') => {
    setSelectedPresetId('');
    setPresetName(kind === 'cold' ? 'Custom Cold Draft' : 'Custom Follow-up Draft');
    setWhatsappDraft(WHATSAPP_TEMPLATES[kind].template);
    setEmailSubjectDraft(EMAIL_TEMPLATES[kind].defaultSubject);
    setEmailBodyDraft(EMAIL_TEMPLATES[kind].template);
    setFeedback(`Loaded fixed ${kind === 'cold' ? 'Cold Outreach' : 'Follow-up'} baseline into editor.`);
  };

  const handleSaveNewPreset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPresetName.trim()) return;
    setSavingPreset(true);
    try {
      const saved = await onSavePreset({
        name: newPresetName.trim(),
        category: newPresetCategory.trim() || 'General',
        whatsappTemplate: whatsappDraft,
        emailSubject: emailSubjectDraft,
        emailBody: emailBodyDraft
      });
      setSelectedPresetId(saved.id);
      setPresetName(saved.name);
      setNewPresetName('');
      setNewPresetCategory('');
      setShowSavePresetForm(false);
      setFeedback(`Saved preset "${saved.name}" to your organization library.`);
    } finally {
      setSavingPreset(false);
    }
  };

  const handleApply = async () => {
    setSavingDraft(true);
    try {
      await onApplyDraft({
        ...activeDraft,
        organizationId: currentUser.organizationId,
        userId: currentUser.uid,
        presetId: selectedPresetId,
        presetName: presetName.trim() || 'Custom Batch Draft',
        useCustomWhatsapp,
        whatsappDraft,
        useCustomEmail,
        emailSubjectDraft,
        emailBodyDraft,
        updatedAt: new Date().toISOString()
      });
      onClose();
    } finally {
      setSavingDraft(false);
    }
  };

  const handleResetAll = async () => {
    setSavingDraft(true);
    try {
      await onResetDefaults();
      onClose();
    } finally {
      setSavingDraft(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
      <div className="bg-white w-full max-w-5xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[93vh] text-left">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-xs shrink-0">
              <Layers className="w-4.5 h-4.5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
                Outreach Batch Draft & Category Presets
              </h2>
              <p className="text-[11px] text-slate-500">
                Customize your message once for a client category (Used Car Dealers, Hospitals, Schools, etc.) and keep sending across contacts. Missing names automatically use <strong className="text-slate-800">Sir</strong>.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {feedback && (
            <div className="px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center justify-between">
              <span className="flex items-center space-x-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{feedback}</span>
              </span>
              <button
                type="button"
                onClick={() => setFeedback('')}
                className="text-emerald-700 hover:text-emerald-950 font-bold text-[11px]"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Presets & Quick Baselines Bar */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600">
                Load Category Preset or Fixed Baseline
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => loadFixedDefault('cold')}
                  className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:border-blue-400 hover:bg-blue-50 text-slate-700 text-[11px] font-bold flex items-center space-x-1 cursor-pointer"
                >
                  <Sparkles className="w-3 h-3 text-blue-600" />
                  <span>Fixed Cold Default</span>
                </button>
                <button
                  type="button"
                  onClick={() => loadFixedDefault('followup')}
                  className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:border-amber-400 hover:bg-amber-50 text-slate-700 text-[11px] font-bold flex items-center space-x-1 cursor-pointer"
                >
                  <Repeat className="w-3 h-3 text-amber-600" />
                  <span>Fixed Follow-up Default</span>
                </button>
              </div>
            </div>

            {/* Category Starters */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-bold text-slate-400 uppercase mr-1">Starters:</span>
              {STARTER_CATEGORY_PRESETS.map((starter) => (
                <button
                  key={starter.id}
                  type="button"
                  onClick={() => loadPresetIntoEditor(starter)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                    selectedPresetId === starter.id
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-blue-50 hover:border-blue-300'
                  }`}
                >
                  {starter.category}
                </button>
              ))}
            </div>

            {/* Saved Organization Presets */}
            {presets.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-200/80">
                <span className="text-[10px] font-bold text-slate-400 uppercase mr-1">Saved Presets:</span>
                {presets.map((preset) => (
                  <div
                    key={preset.id}
                    className={`inline-flex items-center rounded-lg border text-[11px] font-bold overflow-hidden ${
                      selectedPresetId === preset.id
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => loadPresetIntoEditor(preset)}
                      className="px-2.5 py-1 hover:opacity-90 cursor-pointer flex items-center space-x-1"
                    >
                      <span>{preset.name}</span>
                      <span className={`text-[9px] px-1 py-0.2 rounded ${
                        selectedPresetId === preset.id ? 'bg-indigo-500 text-white' : 'bg-slate-100 text-slate-500'
                      }`}>
                        {preset.category}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeletePreset(preset.id)}
                      title="Delete saved preset"
                      className={`px-1.5 py-1 border-l cursor-pointer ${
                        selectedPresetId === preset.id
                          ? 'border-indigo-500 hover:bg-indigo-700 text-indigo-100'
                          : 'border-slate-200 hover:bg-rose-50 hover:text-rose-600 text-slate-400'
                      }`}
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Active Batch Label & Channel Arming Toggles */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-center bg-white border border-slate-200 rounded-xl p-3">
            <div>
              <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">
                Active Batch Label
              </label>
              <input
                type="text"
                value={presetName}
                onChange={(e) => setPresetName(e.target.value)}
                placeholder="e.g. Used Car Dealers - Jaipur"
                className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <label className={`flex items-center justify-between p-2.5 rounded-xl border cursor-pointer transition-colors ${
              useCustomWhatsapp ? 'bg-emerald-50 border-emerald-300 text-emerald-900' : 'bg-slate-50 border-slate-200 text-slate-600'
            }`}>
              <div className="flex items-center space-x-2">
                <MessageSquare className={`w-4 h-4 ${useCustomWhatsapp ? 'text-emerald-600' : 'text-slate-400'}`} />
                <div>
                  <span className="text-xs font-bold block">Use Custom WhatsApp Draft</span>
                  <span className="text-[10px] opacity-80">
                    {useCustomWhatsapp ? '1-click WhatsApp sends this draft' : 'Using fixed Cold/Follow-up'}
                  </span>
                </div>
              </div>
              <input
                type="checkbox"
                checked={useCustomWhatsapp}
                onChange={(e) => setUseCustomWhatsapp(e.target.checked)}
                className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
              />
            </label>

            <label className={`flex items-center justify-between p-2.5 rounded-xl border cursor-pointer transition-colors ${
              useCustomEmail ? 'bg-blue-50 border-blue-300 text-blue-900' : 'bg-slate-50 border-slate-200 text-slate-600'
            }`}>
              <div className="flex items-center space-x-2">
                <Mail className={`w-4 h-4 ${useCustomEmail ? 'text-blue-600' : 'text-slate-400'}`} />
                <div>
                  <span className="text-xs font-bold block">Use Custom Email Draft</span>
                  <span className="text-[10px] opacity-80">
                    {useCustomEmail ? 'Email modal pre-fills this draft' : 'Using fixed Cold/Follow-up'}
                  </span>
                </div>
              </div>
              <input
                type="checkbox"
                checked={useCustomEmail}
                onChange={(e) => setUseCustomEmail(e.target.checked)}
                className="w-4 h-4 accent-blue-600 rounded cursor-pointer"
              />
            </label>
          </div>

          {/* Channel Editor Tabs + Placeholders */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200">
              <button
                type="button"
                onClick={() => setActiveTab('whatsapp')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center space-x-1.5 transition-all cursor-pointer ${
                  activeTab === 'whatsapp'
                    ? 'bg-white text-emerald-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>WhatsApp Draft</span>
                {useCustomWhatsapp && (
                  <span className="px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-700 text-[9px] font-extrabold">
                    ARMED
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('email')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center space-x-1.5 transition-all cursor-pointer ${
                  activeTab === 'email'
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Email Draft</span>
                {useCustomEmail && (
                  <span className="px-1.5 py-0.2 rounded bg-blue-100 text-blue-700 text-[9px] font-extrabold">
                    ARMED
                  </span>
                )}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1">
              <span className="text-[10px] font-bold text-slate-400 uppercase mr-1">Insert Field:</span>
              {PLACEHOLDER_TOKENS.map((item) => (
                <button
                  key={item.token}
                  type="button"
                  onClick={() => insertToken(item.token)}
                  title={`Insert ${item.token}`}
                  className="px-2 py-1 rounded-md bg-slate-100 hover:bg-blue-50 hover:text-blue-700 border border-slate-200 hover:border-blue-300 text-[10px] font-mono font-bold text-slate-700 cursor-pointer"
                >
                  + {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Two-Column Editor & Live Preview */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Left: Editor */}
            <div className="space-y-2.5">
              {activeTab === 'whatsapp' ? (
                <>
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-700">
                      WhatsApp Message Template
                    </label>
                    <span className="text-[10px] text-slate-500">
                      Line breaks, *bold*, symbols (➤ ★ •), and emojis are preserved via WhatsApp Web
                    </span>
                  </div>
                  <textarea
                    ref={waTextareaRef}
                    rows={13}
                    value={whatsappDraft}
                    onChange={(e) => {
                      setWhatsappDraft(e.target.value);
                      if (!useCustomWhatsapp) setUseCustomWhatsapp(true);
                    }}
                    placeholder="Write your WhatsApp outreach draft here..."
                    className="w-full rounded-xl border border-slate-300 p-3 text-xs text-slate-800 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 font-sans leading-relaxed"
                  />
                </>
              ) : (
                <>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Email Subject Line
                    </label>
                    <input
                      ref={emailSubjectRef}
                      type="text"
                      value={emailSubjectDraft}
                      onFocus={() => setFocusedEmailField('subject')}
                      onChange={(e) => {
                        setEmailSubjectDraft(e.target.value);
                        if (!useCustomEmail) setUseCustomEmail(true);
                      }}
                      placeholder="Subject line with {CompanyName}..."
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-900 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Email Message Body
                    </label>
                    <textarea
                      ref={emailBodyRef}
                      rows={11}
                      value={emailBodyDraft}
                      onFocus={() => setFocusedEmailField('body')}
                      onChange={(e) => {
                        setEmailBodyDraft(e.target.value);
                        if (!useCustomEmail) setUseCustomEmail(true);
                      }}
                      placeholder="Write your Email outreach draft here..."
                      className="w-full rounded-xl border border-slate-300 p-3 text-xs text-slate-800 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 font-sans leading-relaxed"
                    />
                  </div>
                </>
              )}
            </div>

            {/* Right: Live Contact Preview */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200 mb-3">
                <div className="flex items-center space-x-1.5 text-xs font-bold text-slate-800">
                  <Eye className="w-4 h-4 text-blue-600" />
                  <span>Live Contact Preview</span>
                </div>
                <div className="inline-flex bg-white p-0.5 rounded-lg border border-slate-200 text-[10px] font-bold">
                  <button
                    type="button"
                    onClick={() => setPreviewWithoutName(true)}
                    className={`px-2 py-1 rounded-md flex items-center space-x-1 cursor-pointer ${
                      previewWithoutName ? 'bg-slate-900 text-white' : 'text-slate-600'
                    }`}
                  >
                    <Building2 className="w-3 h-3" />
                    <span>Org Only (→ Sir)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewWithoutName(false)}
                    className={`px-2 py-1 rounded-md flex items-center space-x-1 cursor-pointer ${
                      !previewWithoutName ? 'bg-slate-900 text-white' : 'text-slate-600'
                    }`}
                  >
                    <User className="w-3 h-3" />
                    <span>With Contact Name</span>
                  </button>
                </div>
              </div>

              <div className="text-[10px] text-slate-500 mb-2 flex flex-wrap gap-2">
                <span>Company: <strong className="text-slate-700">{sampleCompany}</strong></span>
                <span>•</span>
                <span>Contact: <strong className="text-slate-700">{sampleContact || 'Missing → Sir'}</strong></span>
                <span>•</span>
                <span>Category: <strong className="text-slate-700">{sampleIndustry}</strong></span>
              </div>

              {activeTab === 'whatsapp' ? (
                <div className="flex-1 bg-emerald-50/70 border border-emerald-200 rounded-xl p-3.5 text-xs text-slate-800 whitespace-pre-wrap leading-relaxed overflow-y-auto max-h-[270px]">
                  {renderedWhatsappPreview}
                </div>
              ) : (
                <div className="flex-1 bg-white border border-slate-200 rounded-xl p-3.5 text-xs text-slate-800 space-y-2.5 overflow-y-auto max-h-[270px]">
                  <div className="pb-2 border-b border-slate-100">
                    <span className="text-[10px] font-bold uppercase text-slate-400 block">Subject</span>
                    <span className="font-bold text-slate-900">{renderedEmailSubjectPreview}</span>
                  </div>
                  <div className="whitespace-pre-wrap leading-relaxed text-slate-700">
                    {renderedEmailBodyPreview}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Inline Save as Category Preset Drawer */}
          {showSavePresetForm && (
            <form
              onSubmit={handleSaveNewPreset}
              className="p-3.5 bg-indigo-50/70 border border-indigo-200 rounded-xl flex flex-col sm:flex-row items-end gap-2.5"
            >
              <div className="flex-1 w-full">
                <label className="block text-[10px] font-extrabold uppercase text-indigo-900 mb-1">
                  Preset Name *
                </label>
                <input
                  type="text"
                  required
                  value={newPresetName}
                  onChange={(e) => setNewPresetName(e.target.value)}
                  placeholder="e.g. Pre-Owned Car Dealers - Intro"
                  className="w-full px-3 py-1.5 bg-white border border-indigo-200 rounded-lg text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
              <div className="w-full sm:w-52">
                <label className="block text-[10px] font-extrabold uppercase text-indigo-900 mb-1">
                  Category Tag *
                </label>
                <input
                  type="text"
                  required
                  value={newPresetCategory}
                  onChange={(e) => setNewPresetCategory(e.target.value)}
                  placeholder="e.g. Used Car Dealers"
                  className="w-full px-3 py-1.5 bg-white border border-indigo-200 rounded-lg text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => setShowSavePresetForm(false)}
                  className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-white rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPreset}
                  className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg shadow-xs cursor-pointer"
                >
                  {savingPreset ? 'Saving...' : 'Save Preset'}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleResetAll}
              disabled={savingDraft}
              className="px-3 py-2 text-xs font-bold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg flex items-center space-x-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset to Fixed Defaults</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (!newPresetName) setNewPresetName(presetName);
                setShowSavePresetForm(!showSavePresetForm);
              }}
              className="px-3 py-2 text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg flex items-center space-x-1.5 cursor-pointer"
            >
              <BookmarkPlus className="w-3.5 h-3.5" />
              <span>Save as Category Preset</span>
            </button>
          </div>

          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-200 rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={savingDraft}
              onClick={handleApply}
              className="px-4 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm flex items-center space-x-1.5 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{savingDraft ? 'Applying...' : 'Apply & Use for Outreach'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
