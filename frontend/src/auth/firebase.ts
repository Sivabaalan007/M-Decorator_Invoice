import { initializeApp } from 'firebase/app';
import type { Analytics } from 'firebase/analytics';
import {
  getAuth,
  signOut,
  onAuthStateChanged,
  User,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  inMemoryPersistence,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  GoogleAuthProvider,
  signInWithPopup,
} from 'firebase/auth';

// Require environment variables (no hardcoded fallbacks). These are public client keys for Firebase.
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: (import.meta.env as any).VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: (import.meta.env as any).VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: (import.meta.env as any).VITE_FIREBASE_MEASUREMENT_ID,
};

const isFirebaseConfigured =
  typeof firebaseConfig.apiKey === 'string' &&
  firebaseConfig.apiKey.trim() !== '' &&
  typeof firebaseConfig.projectId === 'string' &&
  firebaseConfig.projectId.trim() !== '';

let app: any;
let auth: any;
let _persistence: 'local' | 'session' | 'memory' = 'local';
let _analytics: Analytics | undefined;

if (isFirebaseConfigured) {
  try {
    app = initializeApp(firebaseConfig);
    auth = getAuth(app);
    setPersistence(auth, browserLocalPersistence)
      .catch(() => { _persistence = 'session'; return setPersistence(auth, browserSessionPersistence); })
      .catch(() => { _persistence = 'memory'; return setPersistence(auth, inMemoryPersistence); })
      .catch(() => undefined);

    // Defer analytics loading until after initial UI hydration so it does not bloat first paint
    if (typeof window !== 'undefined' && firebaseConfig.measurementId) {
      window.setTimeout(() => {
        import('firebase/analytics')
          .then(({ getAnalytics }) => {
            try {
              _analytics = getAnalytics(app);
            } catch {}
          })
          .catch(() => {});
      }, 1000);
    }
  } catch (err) {
    console.error('⚠️ Firebase Initialization failed:', err);
    auth = { currentUser: null };
  }
} else {
  console.warn(
    '⚠️ Firebase environment variables are missing or incomplete. ' +
    'Firebase Authentication features are disabled.'
  );
  auth = { currentUser: null };
}

export { auth };
export const getPersistenceMode = () => _persistence;
export const getAppAnalytics = () => _analytics;

export function signInEmail(email: string, password: string) {
  if (!isFirebaseConfigured) throw new Error('Firebase Authentication is not configured.');
  return signInWithEmailAndPassword(auth, email, password);
}

export function signUpEmail(email: string, password: string) {
  if (!isFirebaseConfigured) throw new Error('Firebase Authentication is not configured.');
  return createUserWithEmailAndPassword(auth, email, password);
}

export function signInWithGoogle() {
  if (!isFirebaseConfigured) throw new Error('Firebase Authentication is not configured.');
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  return signInWithPopup(auth, provider);
}

export function sendReset(email: string) {
  if (!isFirebaseConfigured) throw new Error('Firebase Authentication is not configured.');
  return sendPasswordResetEmail(auth, email, { url: window.location.origin + '/login' });
}

export function signOutUser() {
  if (!isFirebaseConfigured) return Promise.resolve();
  return signOut(auth);
}

export function onUserChanged(cb: (u: User | null) => void) {
  if (!isFirebaseConfigured) {
    cb(null);
    return () => {};
  }
  return onAuthStateChanged(auth, cb);
}

// Safe to expose publicly for diagnostics; Firebase client keys are not secrets
export const getPublicFirebaseConfig = () => ({
  projectId: firebaseConfig.projectId || '',
  authDomain: firebaseConfig.authDomain || '',
  apiKey: firebaseConfig.apiKey ? firebaseConfig.apiKey.slice(0, 8) + '…' : '',
});
