import { initializeApp, deleteApp } from 'firebase/app';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  onAuthStateChanged,
  getAuth,
  User as FirebaseUser
} from 'firebase/auth';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  collection,
  query,
  where,
  limit,
  getDocs,
  onSnapshot,
  getFirestore
} from 'firebase/firestore';
import { firebaseConfig, auth, db, databaseId } from '../firebase/config';
import { handleFirestoreError, OperationType } from '../firebase/firestoreErrors';
import { UserProfile } from '../types';
import {
  DEMO_CREDENTIALS,
  DEMO_ORG_ID,
  DEMO_STORAGE_KEYS,
  DEMO_USER_PROFILE,
  demoService,
  isDemoSession,
  readDemoStore,
  writeDemoStore
} from './demoService';

export const SUPER_ADMIN_EMAIL = 'gajendraysharma@gmail.com';
export const PENDING_ORG_ID = 'pending_org';

export function isSuperAdminEmail(email?: string | null): boolean {
  return (email || '').trim().toLowerCase() === SUPER_ADMIN_EMAIL;
}

const USERS_LOCAL_STORAGE_KEY = 'krg_users_store';
const authListeners = new Set<(user: UserProfile | null) => void>();

function notifyAllListeners(user: UserProfile | null) {
  authListeners.forEach((cb) => {
    try {
      cb(user);
    } catch (e) {
      console.error('Auth listener callback error:', e);
    }
  });
}

function getLocalUsers(): UserProfile[] {
  try {
    const raw = localStorage.getItem(USERS_LOCAL_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveLocalUsers(users: UserProfile[]): void {
  try {
    localStorage.setItem(USERS_LOCAL_STORAGE_KEY, JSON.stringify(users));
  } catch (e) {
    console.warn('Failed to save users to localStorage:', e);
  }
}

function getDemoTeam(): UserProfile[] {
  demoService.ensureSeeded(false);
  return readDemoStore<UserProfile[]>(DEMO_STORAGE_KEYS.team, [DEMO_USER_PROFILE]);
}

function saveDemoTeam(users: UserProfile[]): void {
  writeDemoStore(DEMO_STORAGE_KEYS.team, users);
}

export const authService = {
  isSuperAdmin(user?: UserProfile | null): boolean {
    if (!user || user.isDemo || isDemoSession()) return false;
    return isSuperAdminEmail(user.email);
  },

  // Listen for auth state changes (supports both Demo Mode and Firebase Auth)
  onAuthChange(callback: (user: UserProfile | null) => void) {
    authListeners.add(callback);

    if (isDemoSession()) {
      const demoUser = demoService.startDemoSession();
      setTimeout(() => callback(demoUser), 0);
    }

    const unsubscribeFirebase = onAuthStateChanged(auth, async (firebaseUser: FirebaseUser | null) => {
      if (isDemoSession()) {
        return;
      }

      if (firebaseUser) {
        try {
          const profile = await this.resolveApprovedUserProfile(firebaseUser);
          if (!profile || profile.active === false || profile.approvalStatus === 'pending' || profile.approvalStatus === 'rejected') {
            await signOut(auth);
            callback(null);
            return;
          }
          callback(profile);
        } catch (error) {
          console.error('Error resolving user profile:', error);
          callback(null);
        }
      } else {
        callback(null);
      }
    });

    return () => {
      authListeners.delete(callback);
      unsubscribeFirebase();
    };
  },

  // Resolves an approved user's profile; ONLY bootstraps Super Admin if missing.
  async resolveApprovedUserProfile(firebaseUser: FirebaseUser): Promise<UserProfile | null> {
    const userDocRef = doc(db, 'users', firebaseUser.uid);

    try {
      const userDocSnap = await getDoc(userDocRef);
      if (userDocSnap.exists()) {
        const data = userDocSnap.data() as UserProfile;
        const normalized: UserProfile = {
          ...data,
          uid: data.uid || firebaseUser.uid,
          approvalStatus: data.approvalStatus || (data.active === false ? 'rejected' : 'approved')
        };

        if (normalized.active !== false && normalized.approvalStatus === 'approved') {
          const locals = getLocalUsers();
          const idx = locals.findIndex((u) => u.uid === normalized.uid);
          if (idx !== -1) {
            locals[idx] = normalized;
          } else {
            locals.push(normalized);
          }
          saveLocalUsers(locals);
        }

        return normalized;
      }
    } catch (error) {
      console.warn('Could not fetch user profile from Firestore:', error);
    }

    // Auto-bootstrap ONLY for Super Admin if profile doc doesn't exist yet
    if (isSuperAdminEmail(firebaseUser.email)) {
      const orgId = `org_${firebaseUser.uid}`;
      const userName = firebaseUser.displayName || 'Gajendra Sharma';
      const now = new Date().toISOString();
      const adminProfile: UserProfile = {
        uid: firebaseUser.uid,
        email: firebaseUser.email || SUPER_ADMIN_EMAIL,
        name: userName,
        role: 'Manager',
        active: true,
        approvalStatus: 'approved',
        organizationId: orgId,
        createdAt: now,
        updatedAt: now
      };

      try {
        const orgRef = doc(db, 'organizations', orgId);
        const orgSnap = await getDoc(orgRef);
        if (!orgSnap.exists()) {
          await setDoc(orgRef, {
            name: 'KRGONE Technologies',
            createdAt: now
          });
        }
      } catch (err) {
        console.warn('Could not ensure Super Admin org:', err);
      }

      try {
        await setDoc(userDocRef, adminProfile);
      } catch (err) {
        console.warn('Could not save Super Admin profile:', err);
      }

      return adminProfile;
    }

    return null;
  },

  // Option 1: Launch instant browser-only Demo Mode (zero Firestore reads/writes)
  startDemoMode(): UserProfile {
    const demoUser = demoService.startDemoSession();
    notifyAllListeners(demoUser);
    return demoUser;
  },

  resetDemoMode(): UserProfile {
    const demoUser = demoService.resetDemoData();
    notifyAllListeners(demoUser);
    return demoUser;
  },

  // Option 2: Sign In with existing approved credentials (or Demo credentials)
  async login(email: string, pass: string): Promise<UserProfile> {
    const cleanEmail = email.trim();
    if (
      cleanEmail.toLowerCase() === DEMO_CREDENTIALS.email &&
      pass === DEMO_CREDENTIALS.password
    ) {
      return this.startDemoMode();
    }

    demoService.exitDemoSession();
    const cred = await signInWithEmailAndPassword(auth, cleanEmail, pass);
    const profile = await this.resolveApprovedUserProfile(cred.user);

    if (!profile) {
      await signOut(auth);
      throw new Error('PENDING_APPROVAL: Your account is not activated yet. Please wait for Super Admin approval.');
    }

    if (profile.approvalStatus === 'pending') {
      await signOut(auth);
      throw new Error('PENDING_APPROVAL: Your account request is pending approval by the Super Admin (gajendraysharma@gmail.com).');
    }

    if (profile.approvalStatus === 'rejected') {
      await signOut(auth);
      throw new Error('REJECTED_ACCOUNT: Your account request was declined by the Super Admin.');
    }

    if (profile.active === false) {
      await signOut(auth);
      throw new Error('DEACTIVATED_ACCOUNT: Account has been deactivated. Please contact your manager.');
    }

    return profile;
  },

  // Option 3: Request Account (creates Firebase Auth + locked pending Firestore profile; does NOT log user in)
  async requestAccount(params: {
    email: string;
    password: string;
    name: string;
    requestedCompany: string;
    requestedRole: 'Manager' | 'Telecaller' | 'Salesperson';
  }): Promise<UserProfile> {
    const cleanEmail = params.email.trim();
    const cleanName = params.name.trim();
    const cleanCompany = params.requestedCompany.trim();

    if (cleanEmail.toLowerCase() === DEMO_CREDENTIALS.email) {
      throw new Error('This email is reserved for the live demo. Please use your work email.');
    }

    const secondaryAppName = `SignupReq_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const secondaryApp = initializeApp(firebaseConfig, secondaryAppName);
    const secondaryAuth = getAuth(secondaryApp);
    const secondaryDb =
      databaseId && databaseId !== '(default)'
        ? getFirestore(secondaryApp, databaseId)
        : getFirestore(secondaryApp);

    try {
      const cred = await createUserWithEmailAndPassword(secondaryAuth, cleanEmail, params.password);
      const now = new Date().toISOString();
      const pendingProfile: UserProfile = {
        uid: cred.user.uid,
        email: cleanEmail,
        name: cleanName,
        requestedCompany: cleanCompany,
        requestedRole: params.requestedRole || 'Manager',
        role: 'Telecaller', // least-privilege until Super Admin approves
        active: false,
        approvalStatus: 'pending',
        organizationId: PENDING_ORG_ID,
        createdAt: now,
        updatedAt: now
      };

      await setDoc(doc(secondaryDb, 'users', cred.user.uid), pendingProfile);
      await signOut(secondaryAuth);
      return pendingProfile;
    } catch (error) {
      try {
        await signOut(secondaryAuth);
      } catch {
        // ignore cleanup error
      }
      throw error;
    } finally {
      try {
        await deleteApp(secondaryApp);
      } catch {
        // ignore cleanup error
      }
    }
  },

  async logout(): Promise<void> {
    if (isDemoSession()) {
      demoService.exitDemoSession();
      notifyAllListeners(null);
      return;
    }
    await signOut(auth);
  },

  async sendPasswordResetLink(email: string): Promise<void> {
    await sendPasswordResetEmail(auth, email.trim());
  },

  async getCurrentUserProfile(): Promise<UserProfile | null> {
    if (isDemoSession()) {
      return demoService.startDemoSession();
    }
    const currentUser = auth.currentUser;
    if (!currentUser) return null;
    return await this.resolveApprovedUserProfile(currentUser);
  },

  // =====================================================
  // SUPER ADMIN APPROVAL QUEUE METHODS
  // =====================================================
  async getPendingAccessRequests(): Promise<UserProfile[]> {
    if (isDemoSession() || !isSuperAdminEmail(auth.currentUser?.email)) {
      return [];
    }

    const path = 'users';
    try {
      const q = query(
        collection(db, path),
        where('approvalStatus', '==', 'pending'),
        limit(100)
      );
      const snap = await getDocs(q);
      const list: UserProfile[] = [];
      snap.forEach((docSnap) => {
        list.push(docSnap.data() as UserProfile);
      });
      return list.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  async getRejectedAccessRequests(): Promise<UserProfile[]> {
    if (isDemoSession() || !isSuperAdminEmail(auth.currentUser?.email)) {
      return [];
    }

    const path = 'users';
    try {
      const q = query(
        collection(db, path),
        where('approvalStatus', '==', 'rejected'),
        limit(50)
      );
      const snap = await getDocs(q);
      const list: UserProfile[] = [];
      snap.forEach((docSnap) => {
        list.push(docSnap.data() as UserProfile);
      });
      return list.sort((a, b) => new Date(b.rejectedAt || b.createdAt || 0).getTime() - new Date(a.rejectedAt || a.createdAt || 0).getTime());
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  subscribeToPendingRequestsCount(callback: (count: number) => void): () => void {
    if (isDemoSession() || !isSuperAdminEmail(auth.currentUser?.email)) {
      callback(0);
      return () => {};
    }

    const path = 'users';
    const q = query(
      collection(db, path),
      where('approvalStatus', '==', 'pending'),
      limit(50)
    );

    return onSnapshot(
      q,
      (snapshot) => {
        callback(snapshot.size);
      },
      (error) => {
        console.warn('Pending requests badge listener error:', error);
      }
    );
  },

  async approveUserToExistingOrg(
    targetUid: string,
    organizationId: string,
    role: 'Manager' | 'Telecaller' | 'Salesperson'
  ): Promise<void> {
    if (isDemoSession() || !isSuperAdminEmail(auth.currentUser?.email)) {
      throw new Error('Only Super Admin can approve account requests.');
    }

    const now = new Date().toISOString();
    const path = `users/${targetUid}`;
    try {
      await updateDoc(doc(db, 'users', targetUid), {
        organizationId,
        role,
        active: true,
        approvalStatus: 'approved',
        approvedBy: auth.currentUser?.email || SUPER_ADMIN_EMAIL,
        approvedAt: now,
        updatedAt: now
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async approveUserNewWorkspace(targetUid: string, workspaceName: string): Promise<string> {
    if (isDemoSession() || !isSuperAdminEmail(auth.currentUser?.email)) {
      throw new Error('Only Super Admin can approve new workspaces.');
    }

    const now = new Date().toISOString();
    const newOrgId = `org_${targetUid}`;
    const orgPath = `organizations/${newOrgId}`;

    try {
      await setDoc(doc(db, 'organizations', newOrgId), {
        name: workspaceName.trim() || 'Client Workspace',
        createdAt: now
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, orgPath);
    }

    const userPath = `users/${targetUid}`;
    try {
      await updateDoc(doc(db, 'users', targetUid), {
        organizationId: newOrgId,
        role: 'Manager',
        active: true,
        approvalStatus: 'approved',
        approvedBy: auth.currentUser?.email || SUPER_ADMIN_EMAIL,
        approvedAt: now,
        updatedAt: now
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, userPath);
    }

    return newOrgId;
  },

  async rejectAccessRequest(targetUid: string): Promise<void> {
    if (isDemoSession() || !isSuperAdminEmail(auth.currentUser?.email)) {
      throw new Error('Only Super Admin can reject account requests.');
    }

    const now = new Date().toISOString();
    const path = `users/${targetUid}`;
    try {
      await updateDoc(doc(db, 'users', targetUid), {
        active: false,
        approvalStatus: 'rejected',
        rejectedAt: now,
        updatedAt: now
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  // =====================================================
  // TEAM MANAGEMENT METHODS
  // =====================================================
  async getTeamMembers(organizationId: string): Promise<UserProfile[]> {
    if (!organizationId) return [];

    if (isDemoSession() || organizationId === DEMO_ORG_ID) {
      return getDemoTeam();
    }

    let fetched: UserProfile[] = [];

    try {
      const q = query(collection(db, 'users'), where('organizationId', '==', organizationId));
      const snap = await getDocs(q);
      snap.forEach((docSnap) => {
        const u = docSnap.data() as UserProfile;
        if (u.approvalStatus !== 'pending' && u.approvalStatus !== 'rejected') {
          fetched.push(u);
        }
      });
    } catch (error) {
      console.warn('Error fetching team members from Firestore:', error);
    }

    const locals = getLocalUsers().filter(
      (u) => u.organizationId === organizationId && u.approvalStatus !== 'pending' && u.approvalStatus !== 'rejected'
    );
    const map = new Map<string, UserProfile>();
    locals.forEach((u) => map.set(u.uid, u));
    fetched.forEach((u) => map.set(u.uid, u));

    const combined = Array.from(map.values());
    const otherOrgLocals = getLocalUsers().filter((u) => u.organizationId !== organizationId);
    saveLocalUsers([...otherOrgLocals, ...combined]);
    return combined;
  },

  // Update a team member's role and/or active status
  async updateUserRoleAndStatus(
    uid: string,
    role: 'Manager' | 'Telecaller' | 'Salesperson',
    active: boolean
  ): Promise<void> {
    if (isDemoSession()) {
      const team = getDemoTeam().map((m) => (m.uid === uid ? { ...m, role, active } : m));
      saveDemoTeam(team);
      return;
    }

    const userRef = doc(db, 'users', uid);
    await updateDoc(userRef, {
      role,
      active,
      updatedAt: new Date().toISOString()
    });

    const locals = getLocalUsers();
    const idx = locals.findIndex((u) => u.uid === uid);
    if (idx !== -1) {
      locals[idx].role = role;
      locals[idx].active = active;
      saveLocalUsers(locals);
    }
  },

  // Update a team member's monthly sales target
  async updateUserTarget(uid: string, monthlyTarget: number): Promise<void> {
    if (isDemoSession()) {
      const team = getDemoTeam().map((m) => (m.uid === uid ? { ...m, monthlyTarget } : m));
      saveDemoTeam(team);
      return;
    }

    try {
      const userRef = doc(db, 'users', uid);
      await updateDoc(userRef, { monthlyTarget, updatedAt: new Date().toISOString() });
    } catch (error) {
      console.warn('Firestore user target update failed, updating local cache:', error);
    }

    const locals = getLocalUsers();
    const idx = locals.findIndex((u) => u.uid === uid);
    if (idx !== -1) {
      locals[idx].monthlyTarget = monthlyTarget;
      saveLocalUsers(locals);
    }
  },

  // Add a team member using REAL Firebase Authentication with a secondary Auth App instance
  // so the Manager's active session is NEVER logged out or disrupted.
  async addTeamMember(
    organizationId: string,
    name: string,
    email: string,
    role: 'Manager' | 'Telecaller' | 'Salesperson',
    customPassword?: string
  ): Promise<UserProfile & { tempPassword?: string; emailSent?: boolean; firestoreSaved?: boolean }> {
    if (isDemoSession() || organizationId === DEMO_ORG_ID) {
      const now = new Date().toISOString();
      const newDemoMember: UserProfile = {
        uid: `demo_member_${Date.now()}`,
        name: name.trim(),
        email: email.trim(),
        role,
        active: true,
        approvalStatus: 'approved',
        isDemo: true,
        organizationId: DEMO_ORG_ID,
        createdAt: now
      };
      const team = getDemoTeam();
      team.push(newDemoMember);
      saveDemoTeam(team);
      return {
        ...newDemoMember,
        tempPassword: customPassword || 'demo-local-only',
        emailSent: false,
        firestoreSaved: false
      };
    }

    if (!organizationId) {
      throw new Error('Organization ID is missing. Cannot add team member.');
    }

    const tempPassword =
      customPassword && customPassword.length >= 6
        ? customPassword
        : `KrgNav@${Math.floor(100000 + Math.random() * 900000)}`;

    const secondaryAppName = `SecondaryAuth_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const secondaryApp = initializeApp(firebaseConfig, secondaryAppName);
    const secondaryAuth = getAuth(secondaryApp);

    let realUid = '';
    try {
      const userCred = await createUserWithEmailAndPassword(secondaryAuth, email.trim(), tempPassword);
      realUid = userCred.user.uid;
    } catch (authError: any) {
      try {
        await deleteApp(secondaryApp);
      } catch {
        // ignore
      }

      if (authError.code === 'auth/email-already-in-use') {
        throw new Error('This email is already registered. Use another email or resend the password setup link.');
      }
      if (authError.code === 'auth/invalid-email') {
        throw new Error('Invalid email address format.');
      }
      if (authError.code === 'auth/weak-password') {
        throw new Error('Password should be at least 6 characters long.');
      }
      if (authError.code === 'auth/operation-not-allowed') {
        throw new Error('Email/Password sign-in is currently disabled. Please contact your administrator.');
      }
      throw new Error(authError.message || 'Failed to create team user account.');
    }

    const now = new Date().toISOString();
    const newMember: UserProfile = {
      uid: realUid,
      name: name.trim(),
      email: email.trim(),
      role,
      active: true,
      approvalStatus: 'approved',
      approvedBy: auth.currentUser?.email || '',
      approvedAt: now,
      organizationId,
      createdAt: now,
      updatedAt: now
    };

    let firestoreSaved = false;
    try {
      const userRef = doc(db, 'users', realUid);
      await setDoc(userRef, newMember);
      firestoreSaved = true;
    } catch (error) {
      console.warn('Firestore setDoc failed for new team profile, caching locally:', error);
    }

    let emailSent = false;
    try {
      await sendPasswordResetEmail(auth, email.trim());
      emailSent = true;
    } catch {
      try {
        await sendPasswordResetEmail(secondaryAuth, email.trim());
        emailSent = true;
      } catch {
        emailSent = false;
      }
    }

    try {
      await signOut(secondaryAuth);
    } catch {
      // ignore
    }

    try {
      await deleteApp(secondaryApp);
    } catch {
      // ignore
    }

    const locals = getLocalUsers();
    locals.push(newMember);
    saveLocalUsers(locals);

    return { ...newMember, tempPassword, emailSent, firestoreSaved };
  }
};
