export const VENDOR = {
  name: 'M DECORATER',
  contactPerson: 'Srinivasan .VM',
  address: 'No:11A Loganathan Street, Vetri Nagar Peravallur, Chennai-82',
  phone: '9841732896',
  email: 'mdecorater001@gmail.com',
};

// API base URL
// - Dev (vite): defaults to http://localhost:5000
// - Prod (build): defaults to same-origin (""), so frontend calls /api/... on the same domain
// You can override with VITE_API_BASE if you deploy backend separately.
const DEV = (import.meta as any)?.env?.DEV;
const fromEnv = (import.meta as any)?.env?.VITE_API_BASE as string | undefined;
export const API_BASE: string = fromEnv ?? (DEV ? 'http://localhost:5000' : '');