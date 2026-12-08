import { db } from '../firebase/config';
import { 
  collection, 
  doc, 
  getDocs, 
  updateDoc, 
  deleteDoc, 
  query, 
  where, 
  addDoc 
} from 'firebase/firestore';
import { handleFirestoreError, OperationType } from '../firebase/firestoreErrors';
import { MarketingChannel, MarketingSOP, MarketingActivity, MarketingInsight } from '../types';
import { DEMO_ORG_ID, DEMO_STORAGE_KEYS, isDemoSession, readDemoStore, writeDemoStore } from './demoService';

const CHANNELS_COLLECTION = 'marketing_channels';
const SOPS_COLLECTION = 'marketing_sops';
const ACTIVITIES_COLLECTION = 'marketing_activities';
const INSIGHTS_COLLECTION = 'marketing_insights';

export const marketingService = {
  // --- CHANNELS ---
  async getChannels(organizationId: string): Promise<MarketingChannel[]> {
    if (isDemoSession() || organizationId === DEMO_ORG_ID) {
      return readDemoStore<MarketingChannel[]>(DEMO_STORAGE_KEYS.marketingChannels, []);
    }

    const cacheKey = `marketing_channels_${organizationId}`;
    try {
      const q = query(
        collection(db, CHANNELS_COLLECTION),
        where('organizationId', '==', organizationId)
      );
      const snapshot = await getDocs(q);
      const channels: MarketingChannel[] = [];
      snapshot.forEach((docSnap) => {
        channels.push({ id: docSnap.id, ...docSnap.data() } as MarketingChannel);
      });
      
      // Sort client-side to eliminate composite index requirements
      channels.sort((a, b) => {
        const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return dateB - dateA;
      });

      localStorage.setItem(cacheKey, JSON.stringify(channels));
      return channels;
    } catch (error) {
      const cached = localStorage.getItem(cacheKey);
      if (cached) {
        try {
          return JSON.parse(cached);
        } catch {
          // ignore
        }
      }
      handleFirestoreError(error, OperationType.GET, CHANNELS_COLLECTION);
    }
  },

  async createChannel(channel: Omit<MarketingChannel, 'id'>): Promise<string> {
    if (isDemoSession() || channel.organizationId === DEMO_ORG_ID) {
      const list = readDemoStore<MarketingChannel[]>(DEMO_STORAGE_KEYS.marketingChannels, []);
      const id = `demo_mch_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
      const now = new Date().toISOString();
      list.unshift({ id, ...channel, organizationId: DEMO_ORG_ID, createdAt: now, updatedAt: now });
      writeDemoStore(DEMO_STORAGE_KEYS.marketingChannels, list);
      return id;
    }

    try {
      const docRef = await addDoc(collection(db, CHANNELS_COLLECTION), {
        ...channel,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
      return docRef.id;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, CHANNELS_COLLECTION);
    }
  },

  async updateChannel(id: string, channel: Partial<MarketingChannel>): Promise<void> {
    if (isDemoSession()) {
      const list = readDemoStore<MarketingChannel[]>(DEMO_STORAGE_KEYS.marketingChannels, []);
      writeDemoStore(
        DEMO_STORAGE_KEYS.marketingChannels,
        list.map((c) => (c.id === id ? { ...c, ...channel, updatedAt: new Date().toISOString() } : c))
      );
      return;
    }

    try {
      const docRef = doc(db, CHANNELS_COLLECTION, id);
      await updateDoc(docRef, {
        ...channel,
        updatedAt: new Date().toISOString()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `${CHANNELS_COLLECTION}/${id}`);
    }
  },

  async archiveChannel(id: string): Promise<void> {
    if (isDemoSession()) {
      const list = readDemoStore<MarketingChannel[]>(DEMO_STORAGE_KEYS.marketingChannels, []);
      writeDemoStore(
        DEMO_STORAGE_KEYS.marketingChannels,
        list.map((c) => (c.id === id ? { ...c, active: false, updatedAt: new Date().toISOString() } : c))
      );
      return;
    }

    try {
      const docRef = doc(db, CHANNELS_COLLECTION, id);
      await updateDoc(docRef, {
        active: false,
        updatedAt: new Date().toISOString()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `${CHANNELS_COLLECTION}/${id}`);
    }
  },

  // --- SOPs ---
  async getSOPs(organizationId: string): Promise<MarketingSOP[]> {
    if (isDemoSession() || organizationId === DEMO_ORG_ID) {
      return readDemoStore<MarketingSOP[]>(DEMO_STORAGE_KEYS.marketingSops, []);
    }

    const cacheKey = `marketing_sops_${organizationId}`;
    try {
      const q = query(
        collection(db, SOPS_COLLECTION),
        where('organizationId', '==', organizationId)
      );
      const snapshot = await getDocs(q);
      const sops: MarketingSOP[] = [];
      snapshot.forEach((docSnap) => {
        sops.push({ id: docSnap.id, ...docSnap.data() } as MarketingSOP);
      });

      sops.sort((a, b) => {
        const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return dateB - dateA;
      });

      localStorage.setItem(cacheKey, JSON.stringify(sops));
      return sops;
    } catch (error) {
      const cached = localStorage.getItem(cacheKey);
      if (cached) {
        try {
          return JSON.parse(cached);
        } catch {
          // ignore
        }
      }
      handleFirestoreError(error, OperationType.GET, SOPS_COLLECTION);
    }
  },

  async createSOP(sop: Omit<MarketingSOP, 'id'>): Promise<string> {
    if (isDemoSession() || sop.organizationId === DEMO_ORG_ID) {
      const list = readDemoStore<MarketingSOP[]>(DEMO_STORAGE_KEYS.marketingSops, []);
      const id = `demo_msop_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
      const now = new Date().toISOString();
      list.unshift({ id, ...sop, organizationId: DEMO_ORG_ID, createdAt: now, updatedAt: now });
      writeDemoStore(DEMO_STORAGE_KEYS.marketingSops, list);
      return id;
    }

    try {
      const docRef = await addDoc(collection(db, SOPS_COLLECTION), {
        ...sop,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
      return docRef.id;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, SOPS_COLLECTION);
    }
  },

  async updateSOP(id: string, sop: Partial<MarketingSOP>): Promise<void> {
    if (isDemoSession()) {
      const list = readDemoStore<MarketingSOP[]>(DEMO_STORAGE_KEYS.marketingSops, []);
      writeDemoStore(
        DEMO_STORAGE_KEYS.marketingSops,
        list.map((s) => (s.id === id ? { ...s, ...sop, updatedAt: new Date().toISOString() } : s))
      );
      return;
    }

    try {
      const docRef = doc(db, SOPS_COLLECTION, id);
      await updateDoc(docRef, {
        ...sop,
        updatedAt: new Date().toISOString()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `${SOPS_COLLECTION}/${id}`);
    }
  },

  async archiveSOP(id: string): Promise<void> {
    if (isDemoSession()) {
      const list = readDemoStore<MarketingSOP[]>(DEMO_STORAGE_KEYS.marketingSops, []);
      writeDemoStore(
        DEMO_STORAGE_KEYS.marketingSops,
        list.map((s) => (s.id === id ? { ...s, active: false, updatedAt: new Date().toISOString() } : s))
      );
      return;
    }

    try {
      const docRef = doc(db, SOPS_COLLECTION, id);
      await updateDoc(docRef, {
        active: false,
        updatedAt: new Date().toISOString()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `${SOPS_COLLECTION}/${id}`);
    }
  },

  // --- ACTIVITIES ---
  async getActivities(organizationId: string): Promise<MarketingActivity[]> {
    if (isDemoSession() || organizationId === DEMO_ORG_ID) {
      return readDemoStore<MarketingActivity[]>(DEMO_STORAGE_KEYS.marketingActivities, []);
    }

    const cacheKey = `marketing_activities_${organizationId}`;
    try {
      const q = query(
        collection(db, ACTIVITIES_COLLECTION),
        where('organizationId', '==', organizationId)
      );
      const snapshot = await getDocs(q);
      const activities: MarketingActivity[] = [];
      snapshot.forEach((docSnap) => {
        activities.push({ id: docSnap.id, ...docSnap.data() } as MarketingActivity);
      });

      activities.sort((a, b) => {
        const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return dateB - dateA;
      });

      localStorage.setItem(cacheKey, JSON.stringify(activities));
      return activities;
    } catch (error) {
      const cached = localStorage.getItem(cacheKey);
      if (cached) {
        try {
          return JSON.parse(cached);
        } catch {
          // ignore
        }
      }
      handleFirestoreError(error, OperationType.GET, ACTIVITIES_COLLECTION);
    }
  },

  async createActivity(activity: Omit<MarketingActivity, 'id'>): Promise<string> {
    if (isDemoSession() || activity.organizationId === DEMO_ORG_ID) {
      const list = readDemoStore<MarketingActivity[]>(DEMO_STORAGE_KEYS.marketingActivities, []);
      const id = `demo_mact_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
      list.unshift({ id, ...activity, organizationId: DEMO_ORG_ID, createdAt: new Date().toISOString() });
      writeDemoStore(DEMO_STORAGE_KEYS.marketingActivities, list);
      return id;
    }

    try {
      const docRef = await addDoc(collection(db, ACTIVITIES_COLLECTION), {
        ...activity,
        createdAt: new Date().toISOString()
      });
      return docRef.id;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, ACTIVITIES_COLLECTION);
    }
  },

  async updateActivity(id: string, activity: Partial<MarketingActivity>): Promise<void> {
    if (isDemoSession()) {
      const list = readDemoStore<MarketingActivity[]>(DEMO_STORAGE_KEYS.marketingActivities, []);
      writeDemoStore(
        DEMO_STORAGE_KEYS.marketingActivities,
        list.map((a) => (a.id === id ? { ...a, ...activity } : a))
      );
      return;
    }

    try {
      const docRef = doc(db, ACTIVITIES_COLLECTION, id);
      await updateDoc(docRef, activity);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `${ACTIVITIES_COLLECTION}/${id}`);
    }
  },

  // --- INSIGHTS ---
  async getInsights(organizationId: string): Promise<MarketingInsight[]> {
    if (isDemoSession() || organizationId === DEMO_ORG_ID) {
      return readDemoStore<MarketingInsight[]>(DEMO_STORAGE_KEYS.marketingInsights, []);
    }

    const cacheKey = `marketing_insights_${organizationId}`;
    try {
      const q = query(
        collection(db, INSIGHTS_COLLECTION),
        where('organizationId', '==', organizationId)
      );
      const snapshot = await getDocs(q);
      const insights: MarketingInsight[] = [];
      snapshot.forEach((docSnap) => {
        insights.push({ id: docSnap.id, ...docSnap.data() } as MarketingInsight);
      });

      insights.sort((a, b) => {
        const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return dateB - dateA;
      });

      localStorage.setItem(cacheKey, JSON.stringify(insights));
      return insights;
    } catch (error) {
      const cached = localStorage.getItem(cacheKey);
      if (cached) {
        try {
          return JSON.parse(cached);
        } catch {
          // ignore
        }
      }
      handleFirestoreError(error, OperationType.GET, INSIGHTS_COLLECTION);
    }
  },

  async createInsight(insight: Omit<MarketingInsight, 'id'>): Promise<string> {
    if (isDemoSession() || insight.organizationId === DEMO_ORG_ID) {
      const list = readDemoStore<MarketingInsight[]>(DEMO_STORAGE_KEYS.marketingInsights, []);
      const id = `demo_mins_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
      list.unshift({ id, ...insight, organizationId: DEMO_ORG_ID, createdAt: new Date().toISOString() });
      writeDemoStore(DEMO_STORAGE_KEYS.marketingInsights, list);
      return id;
    }

    try {
      const docRef = await addDoc(collection(db, INSIGHTS_COLLECTION), {
        ...insight,
        createdAt: new Date().toISOString()
      });
      return docRef.id;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, INSIGHTS_COLLECTION);
    }
  },

  async updateInsight(id: string, insight: Partial<MarketingInsight>): Promise<void> {
    if (isDemoSession()) {
      const list = readDemoStore<MarketingInsight[]>(DEMO_STORAGE_KEYS.marketingInsights, []);
      writeDemoStore(
        DEMO_STORAGE_KEYS.marketingInsights,
        list.map((i) => (i.id === id ? { ...i, ...insight } : i))
      );
      return;
    }

    try {
      const docRef = doc(db, INSIGHTS_COLLECTION, id);
      await updateDoc(docRef, insight);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `${INSIGHTS_COLLECTION}/${id}`);
    }
  },

  async deleteInsight(id: string): Promise<void> {
    if (isDemoSession()) {
      const list = readDemoStore<MarketingInsight[]>(DEMO_STORAGE_KEYS.marketingInsights, []);
      writeDemoStore(
        DEMO_STORAGE_KEYS.marketingInsights,
        list.filter((i) => i.id !== id)
      );
      return;
    }

    try {
      const docRef = doc(db, INSIGHTS_COLLECTION, id);
      await deleteDoc(docRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `${INSIGHTS_COLLECTION}/${id}`);
    }
  }
};
