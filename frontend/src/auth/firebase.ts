import { initializeApp } from 'firebase/app';
import { getAnalytics } from 'firebase/analytics';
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

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
// Make auth state persist across reloads; fall back to session; final fallback memory
let _persistence: 'local' | 'session' | 'memory' = 'local';
setPersistence(auth, browserLocalPersistence)
  .catch(() => { _persistence = 'session'; return setPersistence(auth, browserSessionPersistence); })
  .catch(() => { _persistence = 'memory'; return setPersistence(auth, inMemoryPersistence); })
  .catch(() => undefined);
export const getPersistenceMode = () => _persistence;
// Initialize Analytics only in browser environments; ignore failures (e.g., unsupported contexts)
let _analytics: ReturnType<typeof getAnalytics> | undefined;
try {
  if (typeof window !== 'undefined') {
    _analytics = getAnalytics(app);
  }
} catch {}
export const getAppAnalytics = () => _analytics;

export function signInEmail(email: string, password: string) {
  return signInWithEmailAndPassword(auth, email, password);
}

export function signUpEmail(email: string, password: string) {
  return createUserWithEmailAndPassword(auth, email, password);
}

export function sendReset(email: string) {
  return sendPasswordResetEmail(auth, email, { url: window.location.origin + '/login' });
}

export function signOutUser() {
  return signOut(auth);
}

export function onUserChanged(cb: (u: User | null) => void) {
  return onAuthStateChanged(auth, cb);
}

// Safe to expose publicly for diagnostics; Firebase client keys are not secrets
export const getPublicFirebaseConfig = () => ({
  projectId: firebaseConfig.projectId,
  authDomain: firebaseConfig.authDomain,
  apiKey: firebaseConfig.apiKey ? firebaseConfig.apiKey.slice(0, 8) + '…' : '',
});
