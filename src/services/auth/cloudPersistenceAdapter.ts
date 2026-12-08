import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  sendPasswordResetEmail,
  sendEmailVerification,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  getDocs,
  deleteDoc,
  type Firestore,
} from 'firebase/firestore';
import type { AuthUser, PersistenceBackendMode, SavedComputation } from '../../types/computation';

interface FirebasePublicConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId: string;
}

function readFirebaseConfig(): FirebasePublicConfig | null {
  const apiKey = import.meta.env.VITE_FIREBASE_API_KEY;
  const authDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN;
  const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID;
  const appId = import.meta.env.VITE_FIREBASE_APP_ID;

  if (!apiKey || !authDomain || !projectId || !appId) {
    return null;
  }

  return {
    apiKey,
    authDomain,
    projectId,
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId,
  };
}

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;

function ensureFirebase(): { auth: Auth; db: Firestore } | null {
  const config = readFirebaseConfig();
  if (!config) return null;

  if (!appInstance) {
    appInstance = getApps().length > 0 ? getApps()[0] : initializeApp(config);
    authInstance = getAuth(appInstance);
    dbInstance = getFirestore(appInstance);
  }
  return authInstance && dbInstance ? { auth: authInstance, db: dbInstance } : null;
}

function mapFirebaseUser(user: User | null): AuthUser | null {
  if (!user) return null;
  return {
    uid: user.uid,
    email: user.email,
    displayName: user.displayName,
    emailVerified: user.emailVerified,
    providerId: user.providerData[0]?.providerId ?? 'password',
  };
}

export const cloudPersistenceAdapter = {
  getMode(): PersistenceBackendMode {
    return readFirebaseConfig() ? 'firebase-cloud' : 'local-guest';
  },

  isConfigured(): boolean {
    return readFirebaseConfig() !== null;
  },

  subscribeAuth(callback: (user: AuthUser | null) => void): () => void {
    const fb = ensureFirebase();
    if (!fb) {
      callback(null);
      return () => {};
    }
    return onAuthStateChanged(fb.auth, (user) => callback(mapFirebaseUser(user)));
  },

  async signInEmail(email: string, password: string): Promise<AuthUser> {
    const fb = ensureFirebase();
    if (!fb) throw new Error('Firebase Authentication is not configured in environment variables.');
    const cred = await signInWithEmailAndPassword(fb.auth, email, password);
    return mapFirebaseUser(cred.user)!;
  },

  async registerEmail(email: string, password: string): Promise<AuthUser> {
    const fb = ensureFirebase();
    if (!fb) throw new Error('Firebase Authentication is not configured in environment variables.');
    const cred = await createUserWithEmailAndPassword(fb.auth, email, password);
    await sendEmailVerification(cred.user);
    return mapFirebaseUser(cred.user)!;
  },

  async signInGoogle(): Promise<AuthUser> {
    const fb = ensureFirebase();
    if (!fb) throw new Error('Firebase Authentication is not configured in environment variables.');
    const provider = new GoogleAuthProvider();
    const cred = await signInWithPopup(fb.auth, provider);
    return mapFirebaseUser(cred.user)!;
  },

  async sendPasswordReset(email: string): Promise<void> {
    const fb = ensureFirebase();
    if (!fb) throw new Error('Firebase Authentication is not configured in environment variables.');
    await sendPasswordResetEmail(fb.auth, email);
  },

  async signOutUser(): Promise<void> {
    const fb = ensureFirebase();
    if (!fb) return;
    await signOut(fb.auth);
  },

  async syncSavedToCloud(uid: string, items: SavedComputation[]): Promise<number> {
    const fb = ensureFirebase();
    if (!fb) throw new Error('Cloud Firestore is not configured.');
    let synced = 0;
    for (const item of items) {
      const ref = doc(fb.db, 'users', uid, 'savedComputations', item.id);
      await setDoc(ref, { ...item, uid });
      synced++;
    }
    return synced;
  },

  async fetchSavedFromCloud(uid: string): Promise<SavedComputation[]> {
    const fb = ensureFirebase();
    if (!fb) return [];
    const snap = await getDocs(collection(fb.db, 'users', uid, 'savedComputations'));
    return snap.docs.map((d) => d.data() as SavedComputation);
  },

  async deleteSavedFromCloud(uid: string, id: string): Promise<void> {
    const fb = ensureFirebase();
    if (!fb) return;
    await deleteDoc(doc(fb.db, 'users', uid, 'savedComputations', id));
  },
};
