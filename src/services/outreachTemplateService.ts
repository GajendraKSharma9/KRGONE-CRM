import {
  collection,
  doc,
  getDocs,
  getDoc,
  addDoc,
  setDoc,
  deleteDoc,
  query,
  where
} from 'firebase/firestore';
import { db } from '../firebase/config';
import { ActiveOutreachDraft, OutreachPreset } from '../types';
import { WHATSAPP_TEMPLATES } from '../utils/whatsappTemplates';
import { EMAIL_TEMPLATES } from '../utils/emailTemplates';
import { DEMO_ORG_ID, DEMO_STORAGE_KEYS, isDemoSession } from './demoService';

const PRESETS_COLLECTION = 'outreach_templates';
const DRAFTS_COLLECTION = 'outreach_drafts';
const PRESETS_LOCAL_KEY = 'krg_outreach_presets_store';
const ACTIVE_DRAFT_LOCAL_KEY = 'krg_active_outreach_draft';

/**
 * Built-in static quick-fill category starters for multi-category outreach
 * where only phone/email and organization name may be available.
 * Note: Uses WhatsApp-safe universal symbols (➤, ★, •) and "Sir" fallback.
 */
export const STARTER_CATEGORY_PRESETS: Array<Omit<OutreachPreset, 'organizationId' | 'createdBy' | 'createdAt' | 'updatedAt'>> = [
  {
    id: 'starter_used_car_dealers',
    name: 'Used Car Dealers — Lead & Stock CRM',
    category: 'Used Car Dealers',
    isDefaultStarter: true,
    whatsappTemplate: `Hi *{ContactName}* Ji, {SenderName} here from *KRGONE*.

Is *{CompanyName}* losing genuine car buyer inquiries because follow-ups or stock updates get missed across calls and WhatsApp?

We help pre-owned car dealerships streamline:
➤ *Buyer & Seller Lead Tracking* (never miss a hot inquiry)
➤ *Automated 5-Day Follow-up Reminders* for your sales team
➤ *Vehicle Stock & Deal Pipeline Visibility* for owners

★ Let us know if you would like a quick 10-minute walkthrough tailored for *{CompanyName}*.`,
    emailSubject: 'Managing Buyer Inquiries & Follow-ups at {CompanyName}',
    emailBody: `Dear {ContactName} Ji,

I’m {SenderName} from KRGONE. I wanted to reach out to {CompanyName} regarding a common challenge we see in pre-owned vehicle dealerships.

When buyer inquiries come in across phone calls, WhatsApp, and walk-ins, interested leads often slip through the cracks without structured follow-up tracking.

KRGONE helps dealerships bring:
• Every buyer & seller inquiry into one organized directory
• Clear salesperson & telecaller follow-up accountability
• Daily visibility for owners on pending callbacks & closures

If relevant, I would be happy to share a brief 10-minute walkthrough of how this works for {CompanyName}.

Regards,
{SenderName}
KRGONE
{SenderPhone} | {SenderEmail}`
  },
  {
    id: 'starter_hospitals_clinics',
    name: 'Hospitals & Clinics — Patient & Referral CRM',
    category: 'Hospitals & Clinics',
    isDefaultStarter: true,
    whatsappTemplate: `Hi *{ContactName}* Ji, {SenderName} here from *KRGONE*.

We work with hospitals and specialty clinics to organize patient inquiries, doctor referrals, and follow-up coordination.

With a structured system for *{CompanyName}*, your team can:
➤ *Track every OPD / procedure inquiry* in one place
➤ *Schedule timely patient callbacks* without manual spreadsheets
➤ *Monitor coordinator & front-desk follow-up speed*

★ Would you be open to a short 10-minute discussion this week?`,
    emailSubject: 'Streamlining Patient Inquiry Follow-ups for {CompanyName}',
    emailBody: `Dear {ContactName} Ji,

I’m {SenderName} from KRGONE. I wanted to introduce how we help hospitals and healthcare centers like {CompanyName} organize patient inquiries and follow-up workflows.

We support healthcare teams with:
• Centralized patient & referral inquiry tracking
• Timely callback scheduling so no inquiry goes cold
• Clear coordinator performance and daily activity visibility

I would appreciate a brief 10-minute call to understand your current process at {CompanyName} and share relevant ideas.

Regards,
{SenderName}
KRGONE
{SenderPhone} | {SenderEmail}`
  },
  {
    id: 'starter_schools_institutes',
    name: 'Schools & Institutes — Admissions Outreach',
    category: 'Schools & Institutes',
    isDefaultStarter: true,
    whatsappTemplate: `Hi *{ContactName}* Ji, {SenderName} here from *KRGONE*.

During admissions season, tracking every parent inquiry, campus visit, and counselor callback manually becomes difficult.

We help schools and institutes like *{CompanyName}* improve admission conversions with:
➤ *Centralized Parent Inquiry & Lead Tracking*
➤ *Automated Counselor Follow-up Reminders*
➤ *Daily Management Visibility* on inquiries vs. admissions

★ Reply if you would like a quick demo for *{CompanyName}*.`,
    emailSubject: 'Improving Admission Inquiry Follow-ups at {CompanyName}',
    emailBody: `Dear {ContactName} Ji,

I’m {SenderName} from KRGONE. I wanted to connect with {CompanyName} regarding managing parent inquiries and admissions follow-ups smoothly.

Many institutions lose confirmed admissions simply due to delayed callbacks or scattered Excel tracking. KRGONE helps admissions teams:
• Capture and assign every parent inquiry cleanly
• Track WhatsApp, email, and call follow-ups in one place
• Give management clear daily visibility on admission progress

If you are open to it, I would be glad to arrange a brief 10-minute walkthrough for {CompanyName}.

Regards,
{SenderName}
KRGONE
{SenderPhone} | {SenderEmail}`
  }
];

function getPresetsStorageKey(organizationId?: string): string {
  return isDemoSession() || organizationId === DEMO_ORG_ID
    ? DEMO_STORAGE_KEYS.presets
    : PRESETS_LOCAL_KEY;
}

function getLocalPresets(organizationId?: string): OutreachPreset[] {
  try {
    const raw = localStorage.getItem(getPresetsStorageKey(organizationId));
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveLocalPresets(items: OutreachPreset[], organizationId?: string): void {
  try {
    localStorage.setItem(getPresetsStorageKey(organizationId), JSON.stringify(items));
  } catch (e) {
    console.warn('Failed to save outreach presets to localStorage:', e);
  }
}

function getDraftStorageKey(organizationId: string, userId: string): string {
  if (isDemoSession() || organizationId === DEMO_ORG_ID) {
    return DEMO_STORAGE_KEYS.activeDraft;
  }
  return `${ACTIVE_DRAFT_LOCAL_KEY}_${organizationId}_${userId}`;
}

export function createDefaultActiveDraft(organizationId: string, userId: string): ActiveOutreachDraft {
  return {
    organizationId,
    userId,
    presetName: 'Default KRGONE Templates',
    useCustomWhatsapp: false,
    whatsappDraft: WHATSAPP_TEMPLATES.cold.template,
    useCustomEmail: false,
    emailSubjectDraft: EMAIL_TEMPLATES.cold.defaultSubject,
    emailBodyDraft: EMAIL_TEMPLATES.cold.template,
    updatedAt: new Date().toISOString()
  };
}

export const outreachTemplateService = {
  async getPresets(organizationId: string): Promise<OutreachPreset[]> {
    if (!organizationId) return [];

    if (isDemoSession() || organizationId === DEMO_ORG_ID) {
      return getLocalPresets(DEMO_ORG_ID)
        .filter((p) => p.organizationId === DEMO_ORG_ID)
        .sort((a, b) => new Date(b.updatedAt || b.createdAt || 0).getTime() - new Date(a.updatedAt || a.createdAt || 0).getTime());
    }

    let firestoreList: OutreachPreset[] = [];
    let fetchSucceeded = false;
    try {
      const q = query(
        collection(db, PRESETS_COLLECTION),
        where('organizationId', '==', organizationId)
      );
      const snapshot = await getDocs(q);
      snapshot.forEach((docSnap) => {
        firestoreList.push({
          id: docSnap.id,
          ...docSnap.data()
        } as OutreachPreset);
      });
      fetchSucceeded = true;
    } catch (error) {
      console.warn('Firestore getPresets failed, using local cache:', error);
    }

    if (fetchSucceeded) {
      const allLocal = getLocalPresets();
      const otherOrgs = allLocal.filter((p) => p.organizationId !== organizationId);
      const localOnly = allLocal.filter(
        (p) => p.organizationId === organizationId && p.id?.startsWith('local_')
      );
      const map = new Map<string, OutreachPreset>();
      [...localOnly, ...firestoreList].forEach((p) => {
        if (p.id) map.set(p.id, p);
      });
      const merged = Array.from(map.values()).sort(
        (a, b) => new Date(b.updatedAt || b.createdAt || 0).getTime() - new Date(a.updatedAt || a.createdAt || 0).getTime()
      );
      saveLocalPresets([...otherOrgs, ...merged]);
      return merged;
    }

    return getLocalPresets()
      .filter((p) => p.organizationId === organizationId)
      .sort((a, b) => new Date(b.updatedAt || b.createdAt || 0).getTime() - new Date(a.updatedAt || a.createdAt || 0).getTime());
  },

  async savePreset(
    preset: Omit<OutreachPreset, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
  ): Promise<OutreachPreset> {
    const now = new Date().toISOString();
    const demo = isDemoSession() || preset.organizationId === DEMO_ORG_ID;
    const payload = {
      organizationId: demo ? DEMO_ORG_ID : preset.organizationId,
      name: preset.name.trim(),
      category: preset.category.trim() || 'General',
      whatsappTemplate: preset.whatsappTemplate,
      emailSubject: preset.emailSubject,
      emailBody: preset.emailBody,
      createdBy: preset.createdBy,
      updatedAt: now
    };

    let saved: OutreachPreset;

    if (demo) {
      const nextId = preset.id && !preset.id.startsWith('starter_')
        ? preset.id
        : `demo_preset_${Date.now()}`;
      saved = { id: nextId, ...payload, createdAt: now };
    } else if (preset.id && !preset.id.startsWith('local_') && !preset.id.startsWith('starter_')) {
      try {
        await setDoc(
          doc(db, PRESETS_COLLECTION, preset.id),
          { ...payload, createdAt: now },
          { merge: true }
        );
        saved = { id: preset.id, ...payload, createdAt: now };
      } catch (error) {
        console.warn('Firestore update preset failed, saving locally:', error);
        saved = { id: preset.id, ...payload, createdAt: now };
      }
    } else {
      try {
        const docRef = await addDoc(collection(db, PRESETS_COLLECTION), {
          ...payload,
          createdAt: now
        });
        saved = { id: docRef.id, ...payload, createdAt: now };
      } catch (error) {
        console.warn('Firestore add preset failed, saving locally:', error);
        saved = { id: `local_${Date.now()}`, ...payload, createdAt: now };
      }
    }

    const existing = getLocalPresets(payload.organizationId).filter((p) => p.id !== saved.id);
    saveLocalPresets([saved, ...existing], payload.organizationId);
    return saved;
  },

  async deletePreset(id: string): Promise<void> {
    const demo = isDemoSession();
    const existing = getLocalPresets(demo ? DEMO_ORG_ID : undefined).filter((p) => p.id !== id);
    saveLocalPresets(existing, demo ? DEMO_ORG_ID : undefined);

    if (!demo && !id.startsWith('local_') && !id.startsWith('starter_') && !id.startsWith('demo_')) {
      try {
        await deleteDoc(doc(db, PRESETS_COLLECTION, id));
      } catch (error) {
        console.warn('Firestore deletePreset failed:', error);
      }
    }
  },

  async getActiveDraft(organizationId: string, userId: string): Promise<ActiveOutreachDraft> {
    if (!organizationId || !userId) {
      return createDefaultActiveDraft(organizationId || 'org_default', userId || 'anon');
    }

    const demo = isDemoSession() || organizationId === DEMO_ORG_ID;
    const storageKey = getDraftStorageKey(organizationId, userId);
    let localDraft: ActiveOutreachDraft | null = null;
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) localDraft = JSON.parse(raw);
    } catch {
      localDraft = null;
    }

    if (demo) {
      return localDraft || createDefaultActiveDraft(DEMO_ORG_ID, userId);
    }

    const draftDocId = `${organizationId}_${userId}`;
    try {
      const snap = await getDoc(doc(db, DRAFTS_COLLECTION, draftDocId));
      if (snap.exists()) {
        const remote = { id: snap.id, ...snap.data() } as ActiveOutreachDraft;
        // Prefer whichever was updated most recently
        if (!localDraft || new Date(remote.updatedAt || 0).getTime() >= new Date(localDraft.updatedAt || 0).getTime()) {
          try {
            localStorage.setItem(storageKey, JSON.stringify(remote));
          } catch {
            // ignore storage errors
          }
          return remote;
        }
      }
    } catch (error) {
      console.warn('Firestore getActiveDraft failed, falling back to local draft:', error);
    }

    return localDraft || createDefaultActiveDraft(organizationId, userId);
  },

  async saveActiveDraft(draft: ActiveOutreachDraft): Promise<ActiveOutreachDraft> {
    const now = new Date().toISOString();
    const demo = isDemoSession() || draft.organizationId === DEMO_ORG_ID;
    const orgId = demo ? DEMO_ORG_ID : draft.organizationId;
    const draftDocId = `${orgId}_${draft.userId}`;
    const updated: ActiveOutreachDraft = {
      id: draftDocId,
      organizationId: orgId,
      userId: draft.userId,
      presetId: draft.presetId || '',
      presetName: draft.presetName || 'Custom Batch Draft',
      useCustomWhatsapp: Boolean(draft.useCustomWhatsapp),
      whatsappDraft: draft.whatsappDraft || '',
      useCustomEmail: Boolean(draft.useCustomEmail),
      emailSubjectDraft: draft.emailSubjectDraft || '',
      emailBodyDraft: draft.emailBodyDraft || '',
      updatedAt: now
    };

    try {
      localStorage.setItem(getDraftStorageKey(orgId, draft.userId), JSON.stringify(updated));
    } catch {
      // ignore localStorage failure
    }

    if (!demo) {
      try {
        await setDoc(doc(db, DRAFTS_COLLECTION, draftDocId), updated, { merge: true });
      } catch (error) {
        console.warn('Firestore saveActiveDraft failed, kept in localStorage:', error);
      }
    }

    return updated;
  },

  async resetActiveDraft(organizationId: string, userId: string): Promise<ActiveOutreachDraft> {
    const defaultDraft = createDefaultActiveDraft(organizationId, userId);
    return this.saveActiveDraft(defaultDraft);
  }
};
