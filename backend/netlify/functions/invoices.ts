import { getApps, App, initializeApp, cert } from 'firebase-admin/app';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

// Initialize Firebase Admin (lazy)
let firebaseApp: App | undefined;
function initFirebaseAdmin() {
  if (getApps().length) return getApps()[0];
  const json = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  const b64 = process.env.FIREBASE_SERVICE_ACCOUNT_BASE64;
  let cfg: unknown;
  if (json) {
    try {
      cfg = JSON.parse(json);
    } catch {
      /* ignore */
    }
  }
  if (!cfg && b64) {
    try {
      cfg = JSON.parse(Buffer.from(b64, 'base64').toString('utf8'));
    } catch {
      /* ignore */
    }
  }

  if (cfg && (cfg as any).private_key) {
    (cfg as any).private_key = (cfg as any).private_key.replace(/\\n/g, '\n');
  }

  if (cfg) {
    try {
      firebaseApp = initializeApp({ credential: cert(cfg) });
    } catch (error) {}
  }
  return firebaseApp;
}

export const handler = async (event: any) => {
  // Handle CORS preflight
  if (event.httpMethod === 'OPTIONS') {
    return {
      statusCode: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        'Access-Control-Max-Age': '86400',
      },
      body: '',
    };
  }

  if (event.httpMethod !== 'GET') {
    return {
      statusCode: 405,
      headers: {
        'Access-Control-Allow-Origin': '*',
        Allow: 'GET, OPTIONS',
      },
      body: JSON.stringify({ error: 'Method Not Allowed' }),
    };
  }

  try {
    const authHeader = event.headers.authorization || event.headers.Authorization || '';
    const match = /^Bearer\s+(.+)$/i.exec(authHeader);

    if (!match) {
      return {
        statusCode: 401,
        headers: { 'Access-Control-Allow-Origin': '*' },
        body: JSON.stringify({ error: 'Missing bearer token' }),
      };
    }

    initFirebaseAdmin();

    const idToken = match[1];
    const adminAuth = getAdminAuth();
    const decoded = await adminAuth.verifyIdToken(idToken, true);

    const db = getFirestore();
    const snapshot = await db.collection('invoices').where('userId', '==', decoded.uid).get();

    const invoices = snapshot.docs.map((doc) => {
      const data = doc.data();
      // createdAt should be a Firestore Timestamp, but guard against it having been
      // overwritten with a plain string so one bad doc can't break the whole list.
      const createdAt =
        data.createdAt && typeof data.createdAt.toDate === 'function'
          ? data.createdAt.toDate().toISOString()
          : data.createdAt || null;
      return {
        id: doc.id,
        ...data,
        createdAt,
      };
    });

    return {
      statusCode: 200,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(invoices),
    };
  } catch (err: any) {
    return {
      statusCode: err.code === 'auth/id-token-expired' ? 401 : 500,
      headers: { 'Access-Control-Allow-Origin': '*' },
      body: JSON.stringify({ error: 'Internal Server Error' }),
    };
  }
};
