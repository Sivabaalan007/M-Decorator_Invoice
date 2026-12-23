import type { Invoice } from '@m-decorator/shared';
import {
  initFirebaseAdmin,
  isAuthRequired,
  verifyBearerHeader,
  sanitizeInvoiceNumber,
  parseInvoiceBody,
  validateInvoicePayload,
  saveInvoiceToFirestore,
  renderPdfToBuffer,
} from '../../src/firebaseAdmin.js';

interface NetlifyEvent {
  httpMethod: string;
  headers: Record<string, string | undefined>;
  body: string | null;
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
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        'Access-Control-Expose-Headers': 'Content-Disposition',
        'Access-Control-Max-Age': '86400',
      },
      body: '',
    };
  }

  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers: { ...CORS_HEADERS, Allow: 'POST, OPTIONS' },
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
        headers: CORS_HEADERS,
        body: JSON.stringify({ error: authResult.error }),
      };
    }

    let invoice: Invoice;
    let skipSave = false;
    try {
      const rawBody = event.body ? (JSON.parse(event.body) as unknown) : {};
      ({ invoice, skipSave } = parseInvoiceBody(rawBody));
    } catch {
      return {
        statusCode: 400,
        headers: CORS_HEADERS,
        body: JSON.stringify({ error: 'Failed to decode payload' }),
      };
    }

    const validationError = validateInvoicePayload(invoice);
    if (validationError) {
      return {
        statusCode: 400,
        headers: CORS_HEADERS,
        body: JSON.stringify({ error: validationError }),
      };
    }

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
        ...CORS_HEADERS,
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
      headers: CORS_HEADERS,
      body: JSON.stringify({ error: 'Internal Server Error' }),
    };
  }
};
