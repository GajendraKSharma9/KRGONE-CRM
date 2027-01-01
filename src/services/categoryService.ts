import {
  collection,
  doc,
  getDocs,
  addDoc,
  setDoc,
  deleteDoc,
  query,
  where,
  writeBatch,
  onSnapshot
} from 'firebase/firestore';
import { db } from '../firebase/config';
import { Business, ContactCategory } from '../types';
import { DEMO_ORG_ID, DEMO_STORAGE_KEYS, isDemoSession } from './demoService';

const COLLECTION_NAME = 'contact_categories';
const BUSINESSES_COLLECTION = 'businesses';
const LOCAL_STORAGE_KEY = 'krg_contact_categories_store';
const BUSINESSES_LOCAL_KEY = 'krg_businesses_store';

export const DEFAULT_CATEGORY_TAXONOMY: Array<{ name: string; subCategories: string[] }> = [
  {
    name: 'Automotive',
    subCategories: ['Used Car Dealers', 'New Car Dealerships', 'Auto Spare Parts', 'Service & Detailing']
  },
  {
    name: 'Healthcare',
    subCategories: ['Hospitals', 'Specialty Clinics', 'Diagnostic Labs', 'Pharmacies']
  },
  {
    name: 'Education',
    subCategories: ['Schools', 'Colleges & Institutes', 'Coaching Centers', 'Preschools']
  },
  {
    name: 'Manufacturing',
    subCategories: ['Furniture Manufacturers', 'Industrial Machinery', 'Textiles & Apparel', 'Packaging & Plastics']
  },
  {
    name: 'Real Estate & Retail',
    subCategories: ['Real Estate & Builders', 'Showrooms & Retail', 'Interior & Building Materials']
  },
  {
    name: 'Technology & Services',
    subCategories: ['Technology', 'Finance & Consulting', 'Hospitality & Events']
  },
  {
    name: 'General',
    subCategories: []
  }
];

function getCategoriesKey(organizationId?: string): string {
  return isDemoSession() || organizationId === DEMO_ORG_ID
    ? DEMO_STORAGE_KEYS.categories
    : LOCAL_STORAGE_KEY;
}

function getBusinessesKey(organizationId?: string): string {
  return isDemoSession() || organizationId === DEMO_ORG_ID
    ? DEMO_STORAGE_KEYS.businesses
    : BUSINESSES_LOCAL_KEY;
}

function getLocalStore(organizationId?: string): ContactCategory[] {
  try {
    const raw = localStorage.getItem(getCategoriesKey(organizationId));
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveLocalStore(items: ContactCategory[], organizationId?: string): void {
  try {
    localStorage.setItem(getCategoriesKey(organizationId), JSON.stringify(items));
  } catch (e) {
    console.warn('Failed to save contact categories to localStorage:', e);
  }
}

function normalizeSubCategories(subs: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  subs.forEach((s) => {
    const trimmed = (s || '').trim();
    const key = trimmed.toLowerCase();
    if (trimmed && !seen.has(key)) {
      seen.add(key);
      result.push(trimmed);
    }
  });
  return result.slice(0, 50);
}

/**
 * Ensures every existing `biz.industry` / `biz.subCategory` is represented in the taxonomy
 * without auto-writing unnecessary documents to Firestore.
 */
export function buildMergedCategories(
  storedCategories: ContactCategory[],
  businesses: Business[],
  organizationId: string,
  userId: string
): ContactCategory[] {
  const now = new Date().toISOString();
  const byNameLower = new Map<string, ContactCategory>();

  if (storedCategories.length > 0) {
    storedCategories.forEach((cat, idx) => {
      const key = cat.name.trim().toLowerCase();
      if (key) {
        byNameLower.set(key, {
          ...cat,
          subCategories: normalizeSubCategories(cat.subCategories || []),
          sortOrder: cat.sortOrder ?? idx
        });
      }
    });
  } else {
    DEFAULT_CATEGORY_TAXONOMY.forEach((def, idx) => {
      byNameLower.set(def.name.toLowerCase(), {
        id: `default_${def.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
        organizationId,
        name: def.name,
        subCategories: [...def.subCategories],
        sortOrder: idx,
        createdBy: userId || 'system',
        createdAt: now,
        updatedAt: now
      });
    });
  }

  // Merge any categories/sub-categories already present on business records
  businesses.forEach((biz) => {
    const catName = (biz.industry || 'General').trim() || 'General';
    const subName = (biz.subCategory || '').trim();
    const key = catName.toLowerCase();

    // If a stored business has industry === a known sub-category (like "Used Car Dealers" or "Hospitals"),
    // keep it accessible as its own category entry unless already grouped
    const existing = byNameLower.get(key);
    if (existing) {
      if (subName && !existing.subCategories.some((s) => s.toLowerCase() === subName.toLowerCase())) {
        existing.subCategories = normalizeSubCategories([...existing.subCategories, subName]);
      }
    } else {
      byNameLower.set(key, {
        id: `inferred_${key.replace(/[^a-z0-9]+/g, '_')}`,
        organizationId,
        name: catName,
        subCategories: subName ? [subName] : [],
        sortOrder: byNameLower.size + 10,
        createdBy: userId || 'system',
        createdAt: now,
        updatedAt: now
      });
    }
  });

  // Always ensure "General" exists
  if (!byNameLower.has('general')) {
    byNameLower.set('general', {
      id: 'default_general',
      organizationId,
      name: 'General',
      subCategories: [],
      sortOrder: 999,
      createdBy: userId || 'system',
      createdAt: now,
      updatedAt: now
    });
  }

  return Array.from(byNameLower.values()).sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99));
}

export const categoryService = {
  subscribeToCategories(
    organizationId: string,
    onUpdate: (items: ContactCategory[]) => void
  ): () => void {
    if (!organizationId) {
      onUpdate([]);
      return () => {};
    }

    if (isDemoSession() || organizationId === DEMO_ORG_ID) {
      const items = getLocalStore(DEMO_ORG_ID)
        .filter((c) => c.organizationId === DEMO_ORG_ID)
        .sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99));
      onUpdate(items);
      return () => {};
    }

    const q = query(
      collection(db, COLLECTION_NAME),
      where('organizationId', '==', organizationId)
    );

    return onSnapshot(
      q,
      (snapshot) => {
        const firestoreList: ContactCategory[] = [];
        snapshot.forEach((docSnap) => {
          firestoreList.push({
            id: docSnap.id,
            ...docSnap.data()
          } as ContactCategory);
        });

        const allLocal = getLocalStore();
        const otherOrgs = allLocal.filter((c) => c.organizationId !== organizationId);
        const localOnly = allLocal.filter(
          (c) => c.organizationId === organizationId && c.id?.startsWith('local_')
        );

        const map = new Map<string, ContactCategory>();
        [...localOnly, ...firestoreList].forEach((c) => {
          if (c.id) map.set(c.id, c);
        });

        const merged = Array.from(map.values()).sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99));
        saveLocalStore([...otherOrgs, ...merged]);
        onUpdate(merged);
      },
      (error) => {
        console.warn('Real-time categories subscription error:', error);
        const cached = getLocalStore()
          .filter((c) => c.organizationId === organizationId)
          .sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99));
        onUpdate(cached);
      }
    );
  },

  async getCategories(organizationId: string): Promise<ContactCategory[]> {
    if (!organizationId) return [];

    if (isDemoSession() || organizationId === DEMO_ORG_ID) {
      return getLocalStore(DEMO_ORG_ID)
        .filter((c) => c.organizationId === DEMO_ORG_ID)
        .sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99));
    }

    let firestoreList: ContactCategory[] = [];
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
        } as ContactCategory);
      });
      fetchSucceeded = true;
    } catch (error) {
      console.warn('Firestore getCategories failed, using local cache:', error);
    }

    if (fetchSucceeded) {
      const allLocal = getLocalStore();
      const otherOrgs = allLocal.filter((c) => c.organizationId !== organizationId);
      const localOnly = allLocal.filter(
        (c) => c.organizationId === organizationId && c.id?.startsWith('local_')
      );
      const map = new Map<string, ContactCategory>();
      [...localOnly, ...firestoreList].forEach((c) => {
        if (c.id) map.set(c.id, c);
      });
      const merged = Array.from(map.values()).sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99));
      saveLocalStore([...otherOrgs, ...merged]);
      return merged;
    }

    return getLocalStore()
      .filter((c) => c.organizationId === organizationId)
      .sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99));
  },

  async saveCategory(
    category: Omit<ContactCategory, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
  ): Promise<ContactCategory> {
    const now = new Date().toISOString();
    const demo = isDemoSession() || category.organizationId === DEMO_ORG_ID;
    const cleanName = category.name.trim();
    const cleanSubs = normalizeSubCategories(category.subCategories || []);
    const payload = {
      organizationId: demo ? DEMO_ORG_ID : category.organizationId,
      name: cleanName,
      subCategories: cleanSubs,
      sortOrder: category.sortOrder ?? 50,
      createdBy: category.createdBy,
      updatedAt: now
    };

    let saved: ContactCategory;
    const isSyntheticId =
      !category.id ||
      category.id.startsWith('default_') ||
      category.id.startsWith('inferred_') ||
      category.id.startsWith('local_') ||
      category.id.startsWith('demo_');

    if (demo) {
      const nextId = category.id && !category.id.startsWith('default_') && !category.id.startsWith('inferred_')
        ? category.id
        : `demo_cat_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
      saved = { id: nextId, ...payload, createdAt: now };
    } else if (!isSyntheticId && category.id) {
      try {
        await setDoc(
          doc(db, COLLECTION_NAME, category.id),
          { ...payload, createdAt: now },
          { merge: true }
        );
        saved = { id: category.id, ...payload, createdAt: now };
      } catch (error) {
        console.warn('Firestore update category failed, keeping local:', error);
        saved = { id: category.id, ...payload, createdAt: now };
      }
    } else {
      try {
        const docRef = await addDoc(collection(db, COLLECTION_NAME), {
          ...payload,
          createdAt: now
        });
        saved = { id: docRef.id, ...payload, createdAt: now };
      } catch (error) {
        console.warn('Firestore add category failed, saving locally:', error);
        saved = { id: `local_cat_${Date.now()}`, ...payload, createdAt: now };
      }
    }

    const withoutOld = getLocalStore(payload.organizationId).filter(
      (c) => c.id !== category.id && c.id !== saved.id
    );
    saveLocalStore([...withoutOld, saved], payload.organizationId);
    return saved;
  },

  async initializeDefaultsForOrg(
    categoriesToPersist: ContactCategory[],
    organizationId: string,
    userId: string
  ): Promise<ContactCategory[]> {
    const results: ContactCategory[] = [];
    for (let i = 0; i < categoriesToPersist.length; i++) {
      const c = categoriesToPersist[i];
      const saved = await this.saveCategory({
        id: c.id,
        organizationId,
        name: c.name,
        subCategories: c.subCategories,
        sortOrder: c.sortOrder ?? i,
        createdBy: userId
      });
      results.push(saved);
    }
    return results;
  },

  async renameCategoryAndSyncBusinesses(
    category: ContactCategory,
    newName: string,
    businesses: Business[]
  ): Promise<ContactCategory> {
    const oldName = category.name.trim();
    const cleanNewName = newName.trim();
    const saved = await this.saveCategory({
      ...category,
      name: cleanNewName
    });

    if (oldName.toLowerCase() !== cleanNewName.toLowerCase()) {
      const affected = businesses.filter(
        (b) => (b.industry || 'General').trim().toLowerCase() === oldName.toLowerCase()
      );
      await syncBusinessCategoryFields(affected, cleanNewName, undefined);
    }

    return saved;
  },

  async renameSubCategoryAndSyncBusinesses(
    category: ContactCategory,
    oldSub: string,
    newSub: string,
    businesses: Business[]
  ): Promise<ContactCategory> {
    const cleanOld = oldSub.trim();
    const cleanNew = newSub.trim();
    const updatedSubs = category.subCategories.map((s) =>
      s.toLowerCase() === cleanOld.toLowerCase() ? cleanNew : s
    );
    const saved = await this.saveCategory({
      ...category,
      subCategories: updatedSubs
    });

    if (cleanOld.toLowerCase() !== cleanNew.toLowerCase()) {
      const affected = businesses.filter(
        (b) =>
          (b.industry || 'General').trim().toLowerCase() === category.name.trim().toLowerCase() &&
          (b.subCategory || '').trim().toLowerCase() === cleanOld.toLowerCase()
      );
      await syncBusinessCategoryFields(affected, undefined, cleanNew);
    }

    return saved;
  },

  async removeSubCategoryAndSyncBusinesses(
    category: ContactCategory,
    subToRemove: string,
    businesses: Business[],
    replacementSub: string = ''
  ): Promise<ContactCategory> {
    const cleanOld = subToRemove.trim();
    const updatedSubs = category.subCategories.filter(
      (s) => s.toLowerCase() !== cleanOld.toLowerCase()
    );
    const saved = await this.saveCategory({
      ...category,
      subCategories: updatedSubs
    });

    const affected = businesses.filter(
      (b) =>
        (b.industry || 'General').trim().toLowerCase() === category.name.trim().toLowerCase() &&
        (b.subCategory || '').trim().toLowerCase() === cleanOld.toLowerCase()
    );
    await syncBusinessCategoryFields(affected, undefined, replacementSub.trim());

    return saved;
  },

  async deleteCategory(
    category: ContactCategory,
    businesses: Business[],
    reassignToCategory: string = 'General'
  ): Promise<void> {
    const remaining = getLocalStore(category.organizationId).filter((c) => c.id !== category.id);
    saveLocalStore(remaining, category.organizationId);

    if (
      !isDemoSession() &&
      category.organizationId !== DEMO_ORG_ID &&
      category.id &&
      !category.id.startsWith('default_') &&
      !category.id.startsWith('inferred_') &&
      !category.id.startsWith('local_') &&
      !category.id.startsWith('demo_')
    ) {
      try {
        await deleteDoc(doc(db, COLLECTION_NAME, category.id));
      } catch (error) {
        console.warn('Firestore deleteCategory failed:', error);
      }
    }

    const affected = businesses.filter(
      (b) => (b.industry || 'General').trim().toLowerCase() === category.name.trim().toLowerCase()
    );
    await syncBusinessCategoryFields(affected, reassignToCategory, '');
  }
};

async function syncBusinessCategoryFields(
  affectedBusinesses: Business[],
  newCategory?: string,
  newSubCategory?: string
): Promise<void> {
  if (!affectedBusinesses.length) return;
  const now = new Date().toISOString();
  const demo = isDemoSession() || affectedBusinesses.some((b) => b.organizationId === DEMO_ORG_ID);
  const chunkSize = 100;

  if (!demo) {
    for (let i = 0; i < affectedBusinesses.length; i += chunkSize) {
      const chunk = affectedBusinesses.slice(i, i + chunkSize);
      const batch = writeBatch(db);
      let hasRemoteWrites = false;

      chunk.forEach((biz) => {
        if (biz.id && !biz.id.startsWith('biz_')) {
          const updates: Record<string, any> = { updatedAt: now };
          if (newCategory !== undefined) updates.industry = newCategory;
          if (newSubCategory !== undefined) updates.subCategory = newSubCategory;
          batch.update(doc(db, BUSINESSES_COLLECTION, biz.id), updates);
          hasRemoteWrites = true;
        }
      });

      if (hasRemoteWrites) {
        try {
          await batch.commit();
        } catch (error) {
          console.warn('syncBusinessCategoryFields batch failed:', error);
        }
      }
    }
  }

  try {
    const affectedIds = new Set(affectedBusinesses.map((b) => b.id).filter(Boolean));
    const bizKey = getBusinessesKey(demo ? DEMO_ORG_ID : undefined);
    const raw = localStorage.getItem(bizKey);
    if (raw) {
      const list = JSON.parse(raw) as Business[];
      const updated = list.map((b) => {
        if (!b.id || !affectedIds.has(b.id)) return b;
        return {
          ...b,
          industry: newCategory !== undefined ? newCategory : b.industry,
          subCategory: newSubCategory !== undefined ? newSubCategory : b.subCategory,
          updatedAt: now
        };
      });
      localStorage.setItem(bizKey, JSON.stringify(updated));
    }
  } catch {
    // ignore localStorage error
  }
}
