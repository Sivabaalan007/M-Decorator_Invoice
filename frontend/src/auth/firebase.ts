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

// Prefer environment variables, fall back to provided defaults.
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyC0BICqCf9KEw6SPRUjc-sIaThSUfafVO0',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'mdecorator-95873.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'mdecorator-95873',
  storageBucket: (import.meta.env as any).VITE_FIREBASE_STORAGE_BUCKET || 'mdecorator-95873.appspot.com',
  messagingSenderId: (import.meta.env as any).VITE_FIREBASE_MESSAGING_SENDER_ID || '309654053180',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:309654053180:web:3659e45da1248410c43e39',
  measurementId: (import.meta.env as any).VITE_FIREBASE_MEASUREMENT_ID || 'G-681DM1VWLS',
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
