export const VENDOR = {
  name: 'M DECORATER',
  contactPerson: 'Srinivasan .VM',
  address: 'No:11A Loganathan Street, Vetri Nagar Peravallur, Chennai-82',
  phone: '9841732896',
  email: 'mdecorater001@gmail.com',
};

// API base URL selection
// Priority: VITE_API_BASE (if provided) -> runtime hostname check (localhost -> http://localhost:5000, else -> prod API)
const DEV = (import.meta as any)?.env?.DEV;
const rawEnv = (import.meta as any)?.env?.VITE_API_BASE as string | undefined;
const fromEnv = rawEnv && String(rawEnv).trim().length > 0 ? String(rawEnv).trim() : undefined;

// Determine at runtime based on window.location when available
const isBrowser = typeof window !== 'undefined';
const host = isBrowser ? window.location.hostname : '';
const isLocalHost = host === 'localhost' || host === '127.0.0.1' || host === '::1';
const runtimeDefault = isLocalHost ? 'http://localhost:5000' : 'https://mdecoratorapi.netlify.app';

export const API_BASE: string = fromEnv ?? runtimeDefault;

// Helpful debug once on startup
// eslint-disable-next-line no-console
console.log('[config] host =', host || '(n/a)', '| API_BASE =', API_BASE);