import {
  collection,
  doc,
  getDocs,
  getDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  deleteField,
  query,
  where,
  limit,
  onSnapshot,
  writeBatch
} from 'firebase/firestore';
import { db } from '../firebase/config';
import { handleFirestoreError, OperationType } from '../firebase/firestoreErrors';
import { Business } from '../types';
import { DEMO_ORG_ID, DEMO_STORAGE_KEYS, isDemoSession } from './demoService';
import { normalizeEmail, normalizeWebsite } from '../utils/contactFormat';

const COLLECTION_NAME = 'businesses';
const LOCAL_STORAGE_KEY = 'krg_businesses_store';
const LOCAL_CHANGE_EVENT = 'krg_businesses_updated';

function getStorageKey(organizationId?: string): string {
  return isDemoSession() || organizationId === DEMO_ORG_ID
    ? DEMO_STORAGE_KEYS.businesses
    : LOCAL_STORAGE_KEY;
}

function getLocalStore(organizationId?: string): Business[] {
  try {
    const raw = localStorage.getItem(getStorageKey(organizationId));
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveLocalStore(items: Business[], organizationId?: string): void {
  try {
    const key = getStorageKey(organizationId);
    localStorage.setItem(key, JSON.stringify(items));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(LOCAL_CHANGE_EVENT, { detail: { key } }));
    }
  } catch (e) {
    console.warn('Failed to save to localStorage:', e);
  }
}

function isLocalOnlyId(id?: string): boolean {
  return !id || id.startsWith('biz_') || id.startsWith('demo_');
}

function mergeUniqueBusinesses(items: Business[]): Business[] {
  const map = new Map<string, Business>();
  items.forEach((item) => {
    if (item.id) {
      map.set(item.id, item);
    }
  });
  return Array.from(map.values());
}

function sortBusinessesDesc(items: Business[]): Business[] {
  return [...items].sort(
    (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
  );
}

function buildBusinessPayload(
  data: Partial<Business>,
  defaultOrgId: string,
  now: string
): Record<string, any> {
  const payload: Record<string, any> = {
    organizationId: (data.organizationId || defaultOrgId || 'org_default').trim(),
    companyName: (data.companyName || '').trim().slice(0, 300),
    contactPerson: (data.contactPerson || '').trim().slice(0, 200),
    mobile: (data.mobile || '').trim().slice(0, 100),
    email: normalizeEmail(data.email),
    industry: ((data.industry || 'General').trim() || 'General').slice(0, 120),
    status: data.status || 'NEW',
    createdAt: data.createdAt || now,
    updatedAt: data.updatedAt || now
  };

  const cleanWebsite = normalizeWebsite(data.website);
  if (cleanWebsite) payload.website = cleanWebsite;
  if (data.subCategory && data.subCategory.trim()) payload.subCategory = data.subCategory.trim().slice(0, 120);
  if (data.city && data.city.trim()) payload.city = data.city.trim().slice(0, 120);
  if (data.temperature) payload.temperature = data.temperature;
  if (data.leadTemperature) payload.leadTemperature = data.leadTemperature;
  if (data.assignedTelecaller) payload.assignedTelecaller = data.assignedTelecaller.trim().slice(0, 200);
  if (data.assignedTelecallerId) payload.assignedTelecallerId = data.assignedTelecallerId;
  if (data.assignedTelecallerName) payload.assignedTelecallerName = data.assignedTelecallerName.trim().slice(0, 200);
  if (data.assignedSalesperson) payload.assignedSalesperson = data.assignedSalesperson.trim().slice(0, 200);
  if (data.assignedSalespersonId) payload.assignedSalespersonId = data.assignedSalespersonId;
  if (data.assignedSalespersonName) payload.assignedSalespersonName = data.assignedSalespersonName.trim().slice(0, 200);
  if (data.nextFollowUpDate) payload.nextFollowUpDate = data.nextFollowUpDate;
  if (data.nextAction) payload.nextAction = data.nextAction.trim().slice(0, 500);
  if (Array.isArray(data.tags) && data.tags.length > 0) payload.tags = data.tags.slice(0, 30);
  if (data.dealValue !== undefined && data.dealValue !== null && !Number.isNaN(Number(data.dealValue))) {
    payload.dealValue = Number(data.dealValue);
  }
  if (data.expectedClosureDate) payload.expectedClosureDate = data.expectedClosureDate;
  if (Array.isArray(data.contactChannels) && data.contactChannels.length > 0) {
    payload.contactChannels = data.contactChannels.slice(0, 10);
  }
  if (data.lastContactMode) payload.lastContactMode = data.lastContactMode;
  if (data.lastContactedAt) payload.lastContactedAt = data.lastContactedAt;
  if (typeof data.emailSentCount === 'number') payload.emailSentCount = data.emailSentCount;
  if (typeof data.whatsappSentCount === 'number') payload.whatsappSentCount = data.whatsappSentCount;
  if (typeof data.callLoggedCount === 'number') payload.callLoggedCount = data.callLoggedCount;

  return payload;
}

/**
 * Reconciles authoritative Firestore docs with local cache for an org:
 * - Preserves other organizations' cached records untouched
 * - Keeps ONLY truly offline/local-only unsynced records (`biz_*`) for the current org
 *   so any Firestore doc deleted from another browser/device is immediately pruned.
 */
function reconcileOrgWithCache(organizationId: string, firestoreList: Business[]): {
  mergedOrgList: Business[];
  unsyncedCount: number;
} {
  const allLocal = getLocalStore();
  const otherOrgs = allLocal.filter(
    (b) => b.organizationId && b.organizationId !== organizationId
  );

  const firestoreIds = new Set(firestoreList.map((b) => b.id).filter(Boolean));
  const localUnsyncedForOrg = allLocal.filter((b) => {
    const belongsToOrg = b.organizationId === organizationId || !b.organizationId;
    if (!belongsToOrg) return false;
    // Only keep genuine offline fallback records that never received a Firestore ID
    return isLocalOnlyId(b.id) && !firestoreIds.has(b.id);
  });

  const mergedOrgList = sortBusinessesDesc(
    mergeUniqueBusinesses([...firestoreList, ...localUnsyncedForOrg])
  );

  saveLocalStore([...otherOrgs, ...mergedOrgList]);
  return {
    mergedOrgList,
    unsyncedCount: localUnsyncedForOrg.length
  };
}

export const businessService = {
  // Real-time cross-browser & cross-device listener for an organization's businesses
  subscribeToBusinesses(
    organizationId: string,
    onUpdate: (items: Business[], unsyncedCount: number) => void,
    onError?: (err: Error) => void
  ): () => void {
    if (!organizationId) {
      onUpdate([], 0);
      return () => {};
    }

    if (isDemoSession() || organizationId === DEMO_ORG_ID) {
      const emitDemo = () => {
        const demoItems = sortBusinessesDesc(
          getLocalStore(DEMO_ORG_ID).filter((b) => b.organizationId === DEMO_ORG_ID)
        );
        onUpdate(demoItems, 0);
      };
      emitDemo();

      const onStorage = (e: StorageEvent) => {
        if (!e.key || e.key === DEMO_STORAGE_KEYS.businesses) emitDemo();
      };
      const onCustom = (e: Event) => {
        const detail = (e as CustomEvent).detail;
        if (!detail?.key || detail.key === DEMO_STORAGE_KEYS.businesses) emitDemo();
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

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const firestoreList: Business[] = [];
        snapshot.forEach((docSnap) => {
          firestoreList.push({
            id: docSnap.id,
            ...docSnap.data()
          } as Business);
        });

        const { mergedOrgList, unsyncedCount } = reconcileOrgWithCache(organizationId, firestoreList);
        onUpdate(mergedOrgList, unsyncedCount);
      },
      (err) => {
        console.error('Real-time business subscription error:', err);
        const cached = sortBusinessesDesc(
          getLocalStore().filter((b) => b.organizationId === organizationId)
        );
        const unsynced = cached.filter((b) => isLocalOnlyId(b.id)).length;
        onUpdate(cached, unsynced);
        onError?.(err instanceof Error ? err : new Error(String(err)));
      }
    );

    return unsubscribe;
  },

  // Retrieve all businesses belonging to the user's organization
  async getBusinesses(organizationId: string): Promise<Business[]> {
    if (!organizationId) return [];

    if (isDemoSession() || organizationId === DEMO_ORG_ID) {
      return sortBusinessesDesc(
        getLocalStore(DEMO_ORG_ID).filter((b) => b.organizationId === DEMO_ORG_ID)
      );
    }

    let firestoreList: Business[] = [];
    let fetchSucceeded = false;

    try {
      const q = query(
        collection(db, COLLECTION_NAME),
        where('organizationId', '==', organizationId),
        limit(1000)
      );
      const snapshot = await getDocs(q);
      snapshot.forEach((docSnap) => {
        firestoreList.push({
          id: docSnap.id,
          ...docSnap.data()
        } as Business);
      });
      fetchSucceeded = true;
    } catch (error) {
      console.warn('Query with where clause failed in getBusinesses, relying on local cache:', error);
    }

    if (fetchSucceeded) {
      const { mergedOrgList } = reconcileOrgWithCache(organizationId, firestoreList);
      return mergedOrgList;
    }

    const localStore = getLocalStore();
    const filteredLocal = localStore.filter(
      (b) => b.organizationId === organizationId || !b.organizationId
    );
    return sortBusinessesDesc(mergeUniqueBusinesses(filteredLocal));
  },

  // Get number of offline-only local items not yet synced
  async getUnsyncedCount(organizationId: string): Promise<number> {
    if (isDemoSession() || organizationId === DEMO_ORG_ID) return 0;

    const localStore = getLocalStore().filter(
      (b) => b.organizationId === organizationId || !b.organizationId
    );
    return localStore.filter((b) => isLocalOnlyId(b.id)).length;
  },

  // Method to explicitly trigger syncing local offline records using writeBatch
  async syncUnsyncedToFirestore(organizationId: string): Promise<{ syncedCount: number; failedCount: number; totalCount: number }> {
    if (isDemoSession() || organizationId === DEMO_ORG_ID) {
      const demoCount = getLocalStore(DEMO_ORG_ID).length;
      return { syncedCount: 0, failedCount: 0, totalCount: demoCount };
    }

    const localStore = getLocalStore();
    const now = new Date().toISOString();

    let firestoreIds = new Set<string>();
    let totalFirestore = 0;
    try {
      const q = query(
        collection(db, COLLECTION_NAME),
        where('organizationId', '==', organizationId),
        limit(1000)
      );
      const snapshot = await getDocs(q);
      totalFirestore = snapshot.size;
      snapshot.forEach((docSnap) => firestoreIds.add(docSnap.id));
    } catch (e) {
      console.warn('Failed to query Firestore during sync:', e);
    }

    // Only upload genuine offline-created local records (`biz_*`), never deleted Firestore docs
    const unsyncedLocals = localStore.filter((b) => {
      if (b.organizationId && b.organizationId !== organizationId) return false;
      return isLocalOnlyId(b.id) && !firestoreIds.has(b.id);
    });

    if (unsyncedLocals.length === 0) {
      return { syncedCount: 0, failedCount: 0, totalCount: totalFirestore };
    }

    const chunkSize = 100;
    let syncedCount = 0;
    let failedCount = 0;
    let lastError: unknown = null;
    const updatedLocal = [...localStore];

    for (let i = 0; i < unsyncedLocals.length; i += chunkSize) {
      const chunk = unsyncedLocals.slice(i, i + chunkSize);
      const batch = writeBatch(db);
      const chunkMappings: { oldId: string; ref: any; payload: any }[] = [];

      chunk.forEach((item) => {
        const docRef = doc(collection(db, COLLECTION_NAME));
        const payload = buildBusinessPayload(item, organizationId, now);
        batch.set(docRef, payload);
        chunkMappings.push({ oldId: item.id || '', ref: docRef, payload });
      });

      try {
        await batch.commit();
        chunkMappings.forEach(({ oldId, ref, payload }) => {
          const syncedItem: Business = { id: ref.id, ...payload };
          const idx = updatedLocal.findIndex((b) => b.id === oldId);
          if (idx !== -1) {
            updatedLocal[idx] = syncedItem;
          } else {
            updatedLocal.push(syncedItem);
          }
          syncedCount++;
        });
      } catch (err) {
        lastError = err;
        console.warn('Batch commit failed during sync, falling back to single inserts:', err);
        for (const { oldId, payload } of chunkMappings) {
          try {
            const docRef = await addDoc(collection(db, COLLECTION_NAME), payload);
            const syncedItem: Business = { id: docRef.id, ...payload };
            const idx = updatedLocal.findIndex((b) => b.id === oldId);
            if (idx !== -1) {
              updatedLocal[idx] = syncedItem;
            } else {
              updatedLocal.push(syncedItem);
            }
            syncedCount++;
          } catch (singleErr) {
            lastError = singleErr;
            console.error('Single insert failed during sync:', singleErr);
            failedCount++;
          }
        }
      }
    }

    saveLocalStore(mergeUniqueBusinesses(updatedLocal));
    if (syncedCount === 0 && failedCount > 0 && lastError) {
      handleFirestoreError(lastError, OperationType.WRITE, COLLECTION_NAME);
    }
    return { syncedCount, failedCount, totalCount: totalFirestore + syncedCount };
  },

  // Get single business by ID
  async getBusinessById(id: string): Promise<Business | null> {
    if (!id) return null;
    if (isDemoSession()) {
      return getLocalStore(DEMO_ORG_ID).find((b) => b.id === id) || null;
    }
    try {
      const docRef = doc(db, COLLECTION_NAME, id);
      const snapshot = await getDoc(docRef);
      if (snapshot.exists()) {
        return {
          id: snapshot.id,
          ...snapshot.data()
        } as Business;
      }
      return null;
    } catch (error) {
      console.warn('Error in getBusinessById Firestore fetch:', error);
      const local = getLocalStore().find((b) => b.id === id);
      return local || null;
    }
  },

  // Add a single business
  async addBusiness(data: Omit<Business, 'id'>): Promise<Business> {
    const now = new Date().toISOString();
    const demo = isDemoSession() || data.organizationId === DEMO_ORG_ID;
    const payload = buildBusinessPayload(
      { ...data, organizationId: demo ? DEMO_ORG_ID : (data.organizationId || 'org_default') },
      demo ? DEMO_ORG_ID : 'org_default',
      now
    );

    let generatedId = `${demo ? 'demo_biz' : 'biz'}_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    if (!demo) {
      try {
        const docRef = await addDoc(collection(db, COLLECTION_NAME), payload);
        generatedId = docRef.id;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, COLLECTION_NAME);
      }
    }

    const newBusiness: Business = {
      id: generatedId,
      ...payload
    } as Business;

    const localStore = getLocalStore(payload.organizationId);
    saveLocalStore(mergeUniqueBusinesses([newBusiness, ...localStore]), payload.organizationId);

    return newBusiness;
  },

  // Add multiple businesses in batches
  async addBusinessesBatch(
    businessesData: Omit<Business, 'id'>[],
    onProgress?: (current: number, total: number) => void
  ): Promise<Business[]> {
    if (!businessesData.length) return [];

    const now = new Date().toISOString();
    const preparedRecords = businessesData.map((data) =>
      buildBusinessPayload(data, 'org_default', now)
    );

    if (isDemoSession()) {
      const inserted: Business[] = preparedRecords.map((payload, idx) => ({
        id: `demo_biz_${Date.now()}_${idx}_${Math.random().toString(36).substring(2, 6)}`,
        ...payload,
        organizationId: DEMO_ORG_ID
      } as Business));
      if (onProgress) onProgress(inserted.length, preparedRecords.length);
      const currentDemo = getLocalStore(DEMO_ORG_ID);
      saveLocalStore(mergeUniqueBusinesses([...inserted, ...currentDemo]), DEMO_ORG_ID);
      return inserted;
    }

    const chunkSize = 100;
    const inserted: Business[] = [];
    let remoteSavedCount = 0;
    let lastError: unknown = null;

    for (let i = 0; i < preparedRecords.length; i += chunkSize) {
      const chunk = preparedRecords.slice(i, i + chunkSize);
      const batch = writeBatch(db);
      const chunkDocRefs: { ref: any; payload: any; tempId: string }[] = [];

      chunk.forEach((payload, idx) => {
        const docRef = doc(collection(db, COLLECTION_NAME));
        batch.set(docRef, payload);
        chunkDocRefs.push({
          ref: docRef,
          payload,
          tempId: `biz_${Date.now()}_${i + idx}_${Math.random().toString(36).substring(2, 7)}`
        });
      });

      try {
        await batch.commit();
        chunkDocRefs.forEach(({ ref, payload }) => {
          remoteSavedCount++;
          inserted.push({
            id: ref.id,
            ...payload
          });
        });
        if (onProgress) {
          onProgress(inserted.length, preparedRecords.length);
        }
      } catch (error) {
        lastError = error;
        console.warn('Batch write to Firestore failed, falling back to single inserts:', error);

        for (const { payload, tempId } of chunkDocRefs) {
          let recId = tempId;
          try {
            const docRef = await addDoc(collection(db, COLLECTION_NAME), payload);
            recId = docRef.id;
            remoteSavedCount++;
          } catch (singleErr) {
            lastError = singleErr;
            // Keep genuine `biz_*` prefix so failed item stays marked unsynced
          }

          inserted.push({
            id: recId,
            ...payload
          });

          if (onProgress) {
            onProgress(inserted.length, preparedRecords.length);
          }
        }
      }
    }

    if (remoteSavedCount === 0 && lastError) {
      handleFirestoreError(lastError, OperationType.CREATE, COLLECTION_NAME);
    }

    const currentLocal = getLocalStore();
    const updatedLocal = mergeUniqueBusinesses([...inserted, ...currentLocal]);
    saveLocalStore(updatedLocal);

    return inserted;
  },

  // Update existing business
  async updateBusiness(id: string, data: Partial<Business>): Promise<void> {
    if (!id) return;
    const now = new Date().toISOString();
    const firestorePatch: Record<string, any> = {
      updatedAt: now
    };
    const localPatch: Record<string, any> = {
      updatedAt: now
    };
    const fieldsToDelete: string[] = [];

    Object.entries(data).forEach(([k, v]) => {
      if (k === 'id' || v === undefined) return;

      if (v === null) {
        firestorePatch[k] = deleteField();
        fieldsToDelete.push(k);
        return;
      }

      let normalizedValue: any = v;
      if (k === 'email') {
        normalizedValue = normalizeEmail(String(v));
      } else if (k === 'website') {
        const cleanWeb = normalizeWebsite(String(v));
        if (!cleanWeb) {
          firestorePatch[k] = deleteField();
          fieldsToDelete.push(k);
          return;
        }
        normalizedValue = cleanWeb;
      } else if (typeof v === 'string') {
        normalizedValue = v.trim();
      }

      firestorePatch[k] = normalizedValue;
      localPatch[k] = normalizedValue;
    });

    const demo = isDemoSession() || id.startsWith('demo_');

    if (!demo && !isLocalOnlyId(id)) {
      try {
        const docRef = doc(db, COLLECTION_NAME, id);
        await updateDoc(docRef, firestorePatch);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `${COLLECTION_NAME}/${id}`);
      }
    }

    const storageOrg = demo ? DEMO_ORG_ID : undefined;
    const localStore = getLocalStore(storageOrg);
    const index = localStore.findIndex((b) => b.id === id);

    if (index !== -1) {
      const updatedRecord: Record<string, any> = {
        ...localStore[index],
        ...localPatch
      };
      fieldsToDelete.forEach((field) => {
        delete updatedRecord[field];
      });

      // If this was a non-demo offline `biz_*` record, promote it into Firestore now
      if (!demo && isLocalOnlyId(id)) {
        try {
          const promotePayload = buildBusinessPayload(
            updatedRecord as Partial<Business>,
            updatedRecord.organizationId || 'org_default',
            now
          );
          const docRef = await addDoc(collection(db, COLLECTION_NAME), promotePayload);
          localStore[index] = {
            id: docRef.id,
            ...promotePayload
          } as Business;
        } catch (err) {
          console.warn('Could not promote offline record during update:', err);
          localStore[index] = updatedRecord as Business;
        }
      } else {
        localStore[index] = updatedRecord as Business;
      }

      saveLocalStore(localStore, storageOrg);
    }
  },

  // Delete single business (Firestore first so deletion propagates across all browsers)
  async deleteBusiness(id: string): Promise<void> {
    if (!id) return;
    const demo = isDemoSession() || id.startsWith('demo_');

    if (!demo && !isLocalOnlyId(id)) {
      try {
        const docRef = doc(db, COLLECTION_NAME, id);
        await deleteDoc(docRef);
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `${COLLECTION_NAME}/${id}`);
      }
    }

    const storageOrg = demo ? DEMO_ORG_ID : undefined;
    const localStore = getLocalStore(storageOrg);
    const filtered = localStore.filter((b) => b.id !== id);
    saveLocalStore(filtered, storageOrg);
  },

  // Atomic batch delete for Lead Data Master multi-select deletions
  async deleteBusinessesBatch(ids: string[]): Promise<void> {
    const uniqueIds = Array.from(new Set(ids.filter(Boolean)));
    if (uniqueIds.length === 0) return;

    const demo = isDemoSession();
    if (!demo) {
      const remoteIds = uniqueIds.filter((id) => !isLocalOnlyId(id));
      const chunkSize = 400;
      for (let i = 0; i < remoteIds.length; i += chunkSize) {
        const chunk = remoteIds.slice(i, i + chunkSize);
        const batch = writeBatch(db);
        chunk.forEach((id) => {
          batch.delete(doc(db, COLLECTION_NAME, id));
        });
        try {
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, COLLECTION_NAME);
        }
      }
    }

    const idSet = new Set(uniqueIds);
    const storageOrg = demo ? DEMO_ORG_ID : undefined;
    const filtered = getLocalStore(storageOrg).filter((b) => !b.id || !idSet.has(b.id));
    saveLocalStore(filtered, storageOrg);
  },

  // Bulk update Category (industry) and Sub-Category across multiple contacts
  async batchUpdateCategory(
    businessIds: string[],
    category: string,
    subCategory: string = ''
  ): Promise<void> {
    if (!businessIds.length) return;
    const now = new Date().toISOString();
    const cleanCat = (category || 'General').trim().slice(0, 120) || 'General';
    const cleanSub = (subCategory || '').trim().slice(0, 120);

    if (!isDemoSession()) {
      const chunkSize = 100;
      for (let i = 0; i < businessIds.length; i += chunkSize) {
        const chunk = businessIds.slice(i, i + chunkSize);
        const batch = writeBatch(db);
        let hasRemote = false;
        chunk.forEach((id) => {
          if (!isLocalOnlyId(id)) {
            batch.update(doc(db, COLLECTION_NAME, id), {
              industry: cleanCat,
              subCategory: cleanSub,
              updatedAt: now
            });
            hasRemote = true;
          }
        });
        if (hasRemote) {
          try {
            await batch.commit();
          } catch (err) {
            handleFirestoreError(err, OperationType.UPDATE, COLLECTION_NAME);
          }
        }
      }
    }

    const idSet = new Set(businessIds);
    const storageOrg = isDemoSession() ? DEMO_ORG_ID : undefined;
    const localStore = getLocalStore(storageOrg).map((b) =>
      b.id && idSet.has(b.id)
        ? { ...b, industry: cleanCat, subCategory: cleanSub, updatedAt: now }
        : b
    );
    saveLocalStore(localStore, storageOrg);
  }
};
