import {
  initFirebaseAdmin,
  verifyBearerHeader,
  listInvoicesForUser,
} from '../../src/firebaseAdmin.js';

interface NetlifyEvent {
  httpMethod: string;
  headers: Record<string, string | undefined>;
}

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
};

export const handler = async (event: NetlifyEvent) => {
  if (event.httpMethod === 'OPTIONS') {
    return {
      statusCode: 204,
      headers: {
        ...CORS_HEADERS,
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
      headers: { ...CORS_HEADERS, Allow: 'GET, OPTIONS' },
      body: JSON.stringify({ error: 'Method Not Allowed' }),
    };
  }

  try {
    initFirebaseAdmin();
    const authHeader = event.headers.authorization || event.headers.Authorization;
    const authResult = await verifyBearerHeader(authHeader, true);
    if ('error' in authResult) {
      return {
        statusCode: authResult.status,
        headers: CORS_HEADERS,
        body: JSON.stringify({ error: authResult.error }),
      };
    }

    const invoices = await listInvoicesForUser(authResult.user!.uid);
    return {
      statusCode: 200,
      headers: {
        ...CORS_HEADERS,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(invoices),
    };
  } catch (err) {
    console.error('Netlify invoices failed:', (err as Error).message);
    return {
      statusCode: 500,
      headers: CORS_HEADERS,
      body: JSON.stringify({ error: 'Internal Server Error' }),
    };
  }
};
