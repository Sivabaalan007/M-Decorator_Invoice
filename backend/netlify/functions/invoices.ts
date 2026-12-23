import {
  initFirebaseAdmin,
  verifyBearerHeader,
  listInvoicesForUser,
  deleteInvoiceForUser,
  migrateLegacyInvoicesForUser,
} from '../../src/firebaseAdmin.js';
import {
  SECURITY_RESPONSE_HEADERS,
  buildCorsHeaders,
  checkRateLimit,
  extractClientIp,
} from '../../src/security.js';

interface NetlifyEvent {
  httpMethod: string;
  headers: Record<string, string | undefined>;
  queryStringParameters?: Record<string, string | undefined> | null;
  body?: string | null;
}

export const handler = async (event: NetlifyEvent) => {
  const origin = event.headers.origin || event.headers.Origin;
  const baseHeaders = {
    ...SECURITY_RESPONSE_HEADERS,
    ...buildCorsHeaders(origin, 'GET, POST, DELETE, OPTIONS', ''),
  };

  if (event.httpMethod === 'OPTIONS') {
    return {
      statusCode: 204,
      headers: baseHeaders,
      body: '',
    };
  }

  if (event.httpMethod !== 'GET' && event.httpMethod !== 'POST' && event.httpMethod !== 'DELETE') {
    return {
      statusCode: 405,
      headers: { ...baseHeaders, Allow: 'GET, POST, DELETE, OPTIONS' },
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
        headers: { ...baseHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ error: authResult.error }),
      };
    }

    const user = authResult.user!;
    const isMigrate = event.httpMethod === 'POST' && event.queryStringParameters?.action === 'migrate';
    const rateDecision = checkRateLimit(
      `netlify:${isMigrate ? 'migrate' : 'invoices'}:uid:${user.uid}:${extractClientIp(event.headers)}`,
      isMigrate ? 5 : 60,
      60_000
    );
    if (!rateDecision.allowed) {
      return {
        statusCode: 429,
        headers: {
          ...baseHeaders,
          'Content-Type': 'application/json',
          'Retry-After': String(rateDecision.retryAfterSeconds),
        },
        body: JSON.stringify({ error: 'Too many requests. Please try again shortly.' }),
      };
    }

    if (event.httpMethod === 'POST') {
      const action = event.queryStringParameters?.action;
      if (action !== 'migrate') {
        return {
          statusCode: 400,
          headers: { ...baseHeaders, 'Content-Type': 'application/json' },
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
        headers: { ...baseHeaders, 'Content-Type': 'application/json' },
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
          headers: { ...baseHeaders, 'Content-Type': 'application/json' },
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
          headers: { ...baseHeaders, 'Content-Type': 'application/json' },
          body: JSON.stringify({ error: 'You do not have permission to delete this document.' }),
        };
      }
      if (!outcome.deleted) {
        return {
          statusCode: 404,
          headers: { ...baseHeaders, 'Content-Type': 'application/json' },
          body: JSON.stringify({ error: 'Document not found.' }),
        };
      }
      return {
        statusCode: 200,
        headers: { ...baseHeaders, 'Content-Type': 'application/json' },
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
        ...baseHeaders,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(invoices),
    };
  } catch (err) {
    console.error('Netlify invoices failed:', (err as Error).message);
    return {
      statusCode: 500,
      headers: { ...baseHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'Internal Server Error' }),
    };
  }
};
