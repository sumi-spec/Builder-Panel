import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  browserLocalPersistence,
  connectAuthEmulator,
  getAuth,
  setPersistence,
  type Auth,
} from 'firebase/auth';
import {
  connectFirestoreEmulator,
  getFirestore,
  type Firestore,
} from 'firebase/firestore';
import {
  connectStorageEmulator,
  getStorage,
  type FirebaseStorage,
} from 'firebase/storage';

const REQUIRED_FIREBASE_ENV_KEYS = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_STORAGE_BUCKET',
  'VITE_FIREBASE_MESSAGING_SENDER_ID',
  'VITE_FIREBASE_APP_ID',
] as const;

export const useFirebaseEmulator =
  import.meta.env.VITE_USE_FIREBASE_EMULATOR === 'true';

export function getMissingFirebaseEnvVars(): string[] {
  return REQUIRED_FIREBASE_ENV_KEYS.filter((key) => {
    const value = import.meta.env[key];
    return typeof value !== 'string' || value.trim().length === 0;
  });
}

export const missingFirebaseEnvVars = getMissingFirebaseEnvVars();
export const isFirebaseConfigured =
  missingFirebaseEnvVars.length === 0 || useFirebaseEmulator;

export function isValidStorageBucket(bucket: string | undefined): boolean {
  if (!bucket || typeof bucket !== 'string') return false;
  const trimmed = bucket.trim();
  return (
    /^[a-z0-9][a-z0-9._-]*\.firebasestorage\.app$/i.test(trimmed) ||
    /^[a-z0-9][a-z0-9._-]*\.appspot\.com$/i.test(trimmed)
  );
}

export function getStorageConfigurationIssue(): string | null {
  if (useFirebaseEmulator) return null;
  if (missingFirebaseEnvVars.length > 0) {
    return `Missing Firebase environment configuration: ${missingFirebaseEnvVars.join(', ')}.`;
  }
  const bucket = import.meta.env.VITE_FIREBASE_STORAGE_BUCKET;
  if (!isValidStorageBucket(bucket)) {
    return 'Storage bucket is not configured. Set VITE_FIREBASE_STORAGE_BUCKET to your .firebasestorage.app or .appspot.com bucket.';
  }
  return null;
}

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'demo-api-key',
  authDomain:
    import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'demo-buildmore.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'demo-buildmore',
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'demo-buildmore.appspot.com',
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '000000000000',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:000000000000:web:demo',
};

// Single-instance initialization across Vite HMR reloads.
export const firebaseApp: FirebaseApp = getApps().length
  ? getApp()
  : initializeApp(firebaseConfig);

export const auth: Auth = getAuth(firebaseApp);
export const db: Firestore = getFirestore(firebaseApp);
export const storage: FirebaseStorage = getStorage(firebaseApp);

declare global {
  var __BUILDMORE_EMULATORS_CONNECTED__: boolean | undefined;
}

if (useFirebaseEmulator && !globalThis.__BUILDMORE_EMULATORS_CONNECTED__) {
  try {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', {
      disableWarnings: true,
    });
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
    connectStorageEmulator(storage, '127.0.0.1', 9299);
    globalThis.__BUILDMORE_EMULATORS_CONNECTED__ = true;
  } catch (err) {
    console.warn('Firebase emulator connection skipped or already active:', err);
  }
}

export const persistenceReady: Promise<void> = setPersistence(
  auth,
  browserLocalPersistence,
).catch((err) => {
  console.warn('Could not enforce browserLocalPersistence:', err);
});
