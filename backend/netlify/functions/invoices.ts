import {
  initFirebaseAdmin,
  verifyBearerHeader,
  listInvoicesForUser,
  deleteInvoiceForUser,
  migrateLegacyInvoicesForUser,
} from '../../src/firebaseAdmin.js';

interface NetlifyEvent {
  httpMethod: string;
  headers: Record<string, string | undefined>;
  queryStringParameters?: Record<string, string | undefined> | null;
  body?: string | null;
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
        'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        'Access-Control-Max-Age': '86400',
      },
      body: '',
    };
  }

  if (event.httpMethod !== 'GET' && event.httpMethod !== 'POST' && event.httpMethod !== 'DELETE') {
    return {
      statusCode: 405,
      headers: { ...CORS_HEADERS, Allow: 'GET, POST, DELETE, OPTIONS' },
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

    const user = authResult.user!;

    if (event.httpMethod === 'POST') {
      const action = event.queryStringParameters?.action;
      if (action !== 'migrate') {
        return {
          statusCode: 400,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
          body: JSON.stringify({ error: 'Unsupported action. Use ?action=migrate.' }),
        };
      }
      const outcome = await migrateLegacyInvoicesForUser(
        user.uid,
        user.email || user.name || 'Anonymous',
        user.email || null,
        Boolean(user.email_verified)
      );
      return {
        statusCode: 200,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ok: true, ...outcome }),
      };
    }

    if (event.httpMethod === 'DELETE') {
      let bodyId = '';
      if (event.body) {
        try {
          const parsed = JSON.parse(event.body) as { id?: unknown };
          if (typeof parsed.id === 'string') bodyId = parsed.id;
        } catch {
          // Ignore malformed JSON body when query parameter may still exist.
        }
      }
      const docId = String(event.queryStringParameters?.id || bodyId || '').trim();
      if (!docId || docId.includes('/')) {
        return {
          statusCode: 400,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
          body: JSON.stringify({ error: 'Valid document id is required.' }),
        };
      }

      const outcome = await deleteInvoiceForUser(
        user.uid,
        docId,
        user.email || null,
        Boolean(user.email_verified)
      );
      if (outcome.forbidden) {
        return {
          statusCode: 403,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
          body: JSON.stringify({ error: 'You do not have permission to delete this document.' }),
        };
      }
      if (!outcome.deleted) {
        return {
          statusCode: 404,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
          body: JSON.stringify({ error: 'Document not found.' }),
        };
      }
      return {
        statusCode: 200,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ok: true, id: docId }),
      };
    }

    const invoices = await listInvoicesForUser(
      user.uid,
      500,
      user.email || null,
      Boolean(user.email_verified)
    );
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
