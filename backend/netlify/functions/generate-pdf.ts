import {
  initFirebaseAdmin,
  isAuthRequired,
  verifyBearerHeader,
  sanitizeInvoiceNumber,
  parseAndValidateInvoiceBody,
  saveInvoiceToFirestore,
  renderPdfToBuffer,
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
  body: string | null;
}

export const handler = async (event: NetlifyEvent) => {
  const origin = event.headers.origin || event.headers.Origin;
  const baseHeaders = {
    ...SECURITY_RESPONSE_HEADERS,
    ...buildCorsHeaders(origin, 'POST, OPTIONS', 'Content-Disposition'),
  };

  if (event.httpMethod === 'OPTIONS') {
    return {
      statusCode: 204,
      headers: baseHeaders,
      body: '',
    };
  }

  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers: { ...baseHeaders, Allow: 'POST, OPTIONS' },
      body: JSON.stringify({ error: 'Method Not Allowed' }),
    };
  }

  try {
    initFirebaseAdmin();
    const authHeader = event.headers.authorization || event.headers.Authorization;
    const authResult = await verifyBearerHeader(authHeader, isAuthRequired());
    if ('error' in authResult) {
      return {
        statusCode: authResult.status,
        headers: { ...baseHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ error: authResult.error }),
      };
    }

    const identity = authResult.user?.uid
      ? `uid:${authResult.user.uid}`
      : `ip:${extractClientIp(event.headers)}`;
    const rateDecision = checkRateLimit(`netlify:pdf:${identity}`, 30, 60_000);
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

    let rawBody: unknown = {};
    if (event.body) {
      if (Buffer.byteLength(event.body, 'utf8') > 1_200_000) {
        return {
          statusCode: 413,
          headers: { ...baseHeaders, 'Content-Type': 'application/json' },
          body: JSON.stringify({ error: 'Payload too large.' }),
        };
      }
      try {
        rawBody = JSON.parse(event.body) as unknown;
      } catch {
        return {
          statusCode: 400,
          headers: { ...baseHeaders, 'Content-Type': 'application/json' },
          body: JSON.stringify({ error: 'Failed to decode payload' }),
        };
      }
    }

    const parsed = parseAndValidateInvoiceBody(rawBody);
    if ('error' in parsed) {
      return {
        statusCode: 400,
        headers: { ...baseHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ error: parsed.error }),
      };
    }
    const { invoice, skipSave } = parsed;
    invoice.invoiceNumber = sanitizeInvoiceNumber(invoice.invoiceNumber);

    const user = authResult.user;
    if (user && !skipSave) {
      try {
        await saveInvoiceToFirestore(
          user.uid,
          user.email || user.name || 'Anonymous',
          invoice,
          user.email || null,
          user.name || null
        );
      } catch (dbErr) {
        console.error('Netlify Firestore save failed:', (dbErr as Error).message);
      }
    }

    const { buffer, filename } = await renderPdfToBuffer(invoice);
    return {
      statusCode: 200,
      headers: {
        ...baseHeaders,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        ok: true,
        key: invoice.invoiceNumber,
        username: user?.email || user?.name || 'Guest',
        time: new Date().toISOString(),
        filename,
        data: buffer.toString('base64'),
      }),
    };
  } catch (err) {
    console.error('Netlify generate-pdf failed:', (err as Error).message);
    return {
      statusCode: 500,
      headers: { ...baseHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'Internal Server Error' }),
    };
  }
};
