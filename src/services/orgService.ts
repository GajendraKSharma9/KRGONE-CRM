import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase/config';
import { Organization } from '../types';
import { DEMO_ORG_ID, DEMO_STORAGE_KEYS, isDemoSession, readDemoStore, writeDemoStore } from './demoService';

export const orgService = {
  async getOrganization(orgId: string): Promise<Organization | null> {
    if (!orgId) return null;

    if (isDemoSession() || orgId === DEMO_ORG_ID) {
      return readDemoStore<Organization>(DEMO_STORAGE_KEYS.org, {
        id: DEMO_ORG_ID,
        name: 'KRGONE Demo Sandbox Workspace',
        monthlyTeamTarget: 1500000,
        createdAt: new Date().toISOString()
      });
    }

    try {
      const orgDoc = await getDoc(doc(db, 'organizations', orgId));
      if (orgDoc.exists()) {
        return { id: orgDoc.id, ...orgDoc.data() } as Organization;
      }
    } catch (error) {
      console.warn('Error fetching organization from Firestore:', error);
    }

    return {
      id: orgId,
      name: 'Sales Workspace',
      createdAt: new Date().toISOString()
    };
  },

  async updateOrganizationName(orgId: string, name: string): Promise<void> {
    if (isDemoSession() || orgId === DEMO_ORG_ID) {
      const org = readDemoStore<Organization>(DEMO_STORAGE_KEYS.org, {
        id: DEMO_ORG_ID,
        name: 'KRGONE Demo Sandbox Workspace',
        createdAt: new Date().toISOString()
      });
      writeDemoStore(DEMO_STORAGE_KEYS.org, { ...org, name });
      return;
    }

    try {
      await updateDoc(doc(db, 'organizations', orgId), { name });
    } catch (error) {
      console.warn('Error updating organization in Firestore:', error);
    }
  },

  async updateOrganizationTarget(orgId: string, monthlyTeamTarget: number): Promise<void> {
    if (isDemoSession() || orgId === DEMO_ORG_ID) {
      const org = readDemoStore<Organization>(DEMO_STORAGE_KEYS.org, {
        id: DEMO_ORG_ID,
        name: 'KRGONE Demo Sandbox Workspace',
        createdAt: new Date().toISOString()
      });
      writeDemoStore(DEMO_STORAGE_KEYS.org, { ...org, monthlyTeamTarget });
      return;
    }

    try {
      await updateDoc(doc(db, 'organizations', orgId), { monthlyTeamTarget });
    } catch (error) {
      console.warn('Error updating organization target in Firestore:', error);
    }
  }
};
