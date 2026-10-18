export const VENDOR = {
  name: 'M DECORATER',
  contactPerson: 'Srinivasan .VM',
  address: 'No:11A Loganathan Street, Vetri Nagar Peravallur, Chennai-82',
  phone: '9841732896',
  email: 'mdecorater001@gmail.com',
  // Optional premium-PDF extras. Left empty on purpose — these appear on real
  // documents sent to real clients, so fill them in with your own real claims/quotes
  // rather than placeholder text. Each section is simply omitted while its array is empty.
  whyChooseUs: [] as string[],
  badges: [] as string[],
  testimonials: [] as Array<{ name: string; quote: string }>,
};

// API base URL selection
// Priority: VITE_API_BASE (if provided) -> runtime hostname check
// - localhost/127.0.0.1/::1 -> http://localhost:5001
// - LAN IPs (192.168.x.x, 10.x.x.x, 172.16-31.x.x) -> http://<same-host>:5001
// - otherwise -> prod API (Netlify)
const DEV = (import.meta as any)?.env?.DEV;
const rawEnv = (import.meta as any)?.env?.VITE_API_BASE as string | undefined;
const fromEnv = rawEnv && String(rawEnv).trim().length > 0 ? String(rawEnv).trim() : undefined;

// Determine at runtime based on window.location when available
const isBrowser = typeof window !== 'undefined';
const host = isBrowser ? window.location.hostname : '';
const isLocalHost = host === 'localhost' || host === '127.0.0.1' || host === '::1';
const isLanIp = /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[0-1])\.)/.test(host);
let runtimeDefault = 'https://mdecoratorapi.netlify.app';
const proto = isBrowser ? window.location.protocol : 'http:';
if (isLocalHost) {
  runtimeDefault = 'http://localhost:5001';
} else if (host && /^(192\.168\.|10\.|172\.(1[6-9]|2[0-9]|3[0-1])\.)/.test(host)) {
  // If running on a local network IP, assume the backend is on the same host at port 5001
  runtimeDefault = `${proto}//${host}:5001`;
}

export const API_BASE: string = fromEnv ?? runtimeDefault;
