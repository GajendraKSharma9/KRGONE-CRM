import {
  collection,
  doc,
  getDocs,
  addDoc,
  deleteDoc,
  query,
  where,
  limit,
  onSnapshot
} from 'firebase/firestore';
import { db } from '../firebase/config';
import { Activity } from '../types';
import { businessService } from './businessService';
import { DEMO_ORG_ID, DEMO_STORAGE_KEYS, isDemoSession } from './demoService';

const COLLECTION_NAME = 'activities';
const LOCAL_STORAGE_KEY = 'krg_activities_store';
const LOCAL_CHANGE_EVENT = 'krg_activities_updated';

function getStorageKey(organizationId?: string): string {
  return isDemoSession() || organizationId === DEMO_ORG_ID
    ? DEMO_STORAGE_KEYS.activities
    : LOCAL_STORAGE_KEY;
}

function getLocalStore(organizationId?: string): Activity[] {
  try {
    const raw = localStorage.getItem(getStorageKey(organizationId));
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveLocalStore(items: Activity[], organizationId?: string): void {
  try {
    const key = getStorageKey(organizationId);
    localStorage.setItem(key, JSON.stringify(items));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(LOCAL_CHANGE_EVENT, { detail: { key } }));
    }
  } catch (e) {
    console.warn('Failed to save activities to localStorage:', e);
  }
}

function isLocalOnlyId(id?: string): boolean {
  return !id || id.startsWith('act_') || id.startsWith('demo_');
}

function mergeUniqueActivities(items: Activity[]): Activity[] {
  const map = new Map<string, Activity>();
  items.forEach((item) => {
    if (item.id) {
      map.set(item.id, item);
    }
  });
  return Array.from(map.values());
}

function sortActivitiesDesc(items: Activity[]): Activity[] {
  return [...items].sort(
    (a, b) =>
      new Date(b.activityDate || b.createdAt || 0).getTime() -
      new Date(a.activityDate || a.createdAt || 0).getTime()
  );
}

function reconcileActivitiesWithCache(organizationId: string, firestoreList: Activity[]): Activity[] {
  const allLocal = getLocalStore();
  const otherOrgs = allLocal.filter(
    (a) => a.organizationId && a.organizationId !== organizationId
  );

  const firestoreIds = new Set(firestoreList.map((a) => a.id).filter(Boolean));
  const localUnsynced = allLocal.filter((a) => {
    const belongs = a.organizationId === organizationId || !a.organizationId;
    if (!belongs) return false;
    return isLocalOnlyId(a.id) && !firestoreIds.has(a.id);
  });

  const mergedOrg = sortActivitiesDesc(mergeUniqueActivities([...firestoreList, ...localUnsynced]));
  saveLocalStore([...otherOrgs, ...mergedOrg]);
  return mergedOrg;
}

export const activityService = {
  // Real-time cross-browser listener for activities
  subscribeToActivities(
    organizationId: string,
    onUpdate: (items: Activity[]) => void,
    onError?: (err: Error) => void
  ): () => void {
    if (!organizationId) {
      onUpdate([]);
      return () => {};
    }

    if (isDemoSession() || organizationId === DEMO_ORG_ID) {
      const emitDemo = () => {
        onUpdate(
          sortActivitiesDesc(
            getLocalStore(DEMO_ORG_ID).filter((a) => a.organizationId === DEMO_ORG_ID)
          )
        );
      };
      emitDemo();

      const onStorage = (e: StorageEvent) => {
        if (!e.key || e.key === DEMO_STORAGE_KEYS.activities) emitDemo();
      };
      const onCustom = (e: Event) => {
        const detail = (e as CustomEvent).detail;
        if (!detail?.key || detail.key === DEMO_STORAGE_KEYS.activities) emitDemo();
      };

      window.addEventListener('storage', onStorage);
      window.addEventListener(LOCAL_CHANGE_EVENT, onCustom);
      return () => {
        window.removeEventListener('storage', onStorage);
        window.removeEventListener(LOCAL_CHANGE_EVENT, onCustom);
      };
    }

    const q = query(
      collection(db, COLLECTION_NAME),
      where('organizationId', '==', organizationId),
      limit(1000)
    );

    return onSnapshot(
      q,
      (snapshot) => {
        const firestoreList: Activity[] = [];
        snapshot.forEach((docSnap) => {
          firestoreList.push({
            id: docSnap.id,
            ...docSnap.data()
          } as Activity);
        });
        const merged = reconcileActivitiesWithCache(organizationId, firestoreList);
        onUpdate(merged);
      },
      (err) => {
        console.error('Real-time activities subscription error:', err);
        const cached = sortActivitiesDesc(
          getLocalStore().filter((a) => a.organizationId === organizationId)
        );
        onUpdate(cached);
        onError?.(err instanceof Error ? err : new Error(String(err)));
      }
    );
  },

  // Get all activities for an organization
  async getActivities(organizationId: string): Promise<Activity[]> {
    if (!organizationId) return [];

    if (isDemoSession() || organizationId === DEMO_ORG_ID) {
      return sortActivitiesDesc(
        getLocalStore(DEMO_ORG_ID).filter((a) => a.organizationId === DEMO_ORG_ID)
      );
    }

    let firestoreList: Activity[] = [];
    let fetchSucceeded = false;

    try {
      const q = query(
        collection(db, COLLECTION_NAME),
        where('organizationId', '==', organizationId)
      );
      const snapshot = await getDocs(q);
      snapshot.forEach((docSnap) => {
        firestoreList.push({
          id: docSnap.id,
          ...docSnap.data()
        } as Activity);
      });
      fetchSucceeded = true;
    } catch (error) {
      console.warn('Firestore fetch failed in getActivities, relying on local cache:', error);
    }

    if (fetchSucceeded) {
      return reconcileActivitiesWithCache(organizationId, firestoreList);
    }

    const filteredLocal = getLocalStore().filter(
      (a) => a.organizationId === organizationId || !a.organizationId
    );
    return sortActivitiesDesc(mergeUniqueActivities(filteredLocal));
  },

  // Get activities for a specific business
  async getActivitiesByBusiness(businessId: string): Promise<Activity[]> {
    if (!businessId) return [];

    if (isDemoSession()) {
      return sortActivitiesDesc(
        getLocalStore(DEMO_ORG_ID).filter((a) => a.businessId === businessId)
      );
    }

    let firestoreList: Activity[] = [];
    let fetchSucceeded = false;

    try {
      const q = query(
        collection(db, COLLECTION_NAME),
        where('businessId', '==', businessId)
      );
      const snapshot = await getDocs(q);
      snapshot.forEach((docSnap) => {
        firestoreList.push({
          id: docSnap.id,
          ...docSnap.data()
        } as Activity);
      });
      fetchSucceeded = true;
    } catch (error) {
      console.warn('Query in getActivitiesByBusiness failed, relying on local cache:', error);
    }

    if (fetchSucceeded) {
      const localUnsynced = getLocalStore().filter(
        (a) => a.businessId === businessId && isLocalOnlyId(a.id)
      );
      return sortActivitiesDesc(mergeUniqueActivities([...firestoreList, ...localUnsynced]));
    }

    return sortActivitiesDesc(getLocalStore().filter((a) => a.businessId === businessId));
  },

  // Add activity
  async addActivity(data: Omit<Activity, 'id'>): Promise<Activity> {
    const now = new Date().toISOString();
    const demo = isDemoSession() || data.organizationId === DEMO_ORG_ID;
    const payload: Record<string, any> = {
      organizationId: demo ? DEMO_ORG_ID : data.organizationId,
      businessId: data.businessId || '',
      businessName: data.businessName || '',
      type: data.type || data.channel || 'Call',
      channel: data.channel || data.type || 'Call',
      notes: (data.notes || '').trim(),
      activityDate: data.activityDate || new Date().toISOString().split('T')[0],
      createdAt: now
    };

    if (data.userId) payload.userId = data.userId;
    if (data.userName) payload.userName = data.userName;
    if (data.outcome) payload.outcome = data.outcome;
    if (data.followUpDate) payload.followUpDate = data.followUpDate;
    if (data.nextAction) payload.nextAction = data.nextAction;

    let generatedId = `${demo ? 'demo_act' : 'act'}_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    if (!demo) {
      const docRef = await addDoc(collection(db, COLLECTION_NAME), payload);
      generatedId = docRef.id;
    }

    const newActivity: Activity = {
      id: generatedId,
      ...payload
    } as Activity;

    const localStore = getLocalStore(payload.organizationId);
    saveLocalStore(mergeUniqueActivities([newActivity, ...localStore]), payload.organizationId);

    if (data.businessId) {
      const bizUpdate: Record<string, any> = {};
      if (data.followUpDate) bizUpdate.nextFollowUpDate = data.followUpDate;
      if (data.nextAction) bizUpdate.nextAction = data.nextAction;

      if (data.outcome) {
        try {
          const biz = await businessService.getBusinessById(data.businessId);
          if (biz && (biz.status === 'NEW' || biz.status === 'New')) {
            bizUpdate.status = 'CONTACTED';
          }
        } catch {
          // ignore error
        }
      }

      if (Object.keys(bizUpdate).length > 0) {
        businessService.updateBusiness(data.businessId, bizUpdate).catch((err) => {
          console.warn('Failed to auto-update business follow-up from activity:', err);
        });
      }
    }

    return newActivity;
  },

  // Delete activity
  async deleteActivity(id: string): Promise<void> {
    if (!id) return;
    const demo = isDemoSession() || id.startsWith('demo_');

    if (!demo && !isLocalOnlyId(id)) {
      const docRef = doc(db, COLLECTION_NAME, id);
      await deleteDoc(docRef);
    }

    const storageOrg = demo ? DEMO_ORG_ID : undefined;
    const localStore = getLocalStore(storageOrg);
    const filtered = localStore.filter((a) => a.id !== id);
    saveLocalStore(filtered, storageOrg);
  }
};
