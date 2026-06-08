import { generateInvoicePdf } from '../../src/pdf.js';
import { generateInvoicePdfModern } from '../../src/pdf_modern.js';
import type { Invoice } from '../../src/types.js';
import { PassThrough } from 'stream';
import { getApps, App, initializeApp, cert } from 'firebase-admin/app';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';

// We will return a base64-encoded PDF. Netlify Functions require base64 for binary.
// However, our PDF generator streams to an Express-like response. We'll collect chunks.

function toInvoice(obj: any): Invoice {
  return obj as Invoice;
}

// Initialize Firebase Admin (lazy)
let firebaseApp: App | undefined;
function initFirebaseAdmin() {
  if (getApps().length) return getApps()[0];
  const json = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  const b64 = process.env.FIREBASE_SERVICE_ACCOUNT_BASE64;
  let cfg: unknown;
  if (json) {
    try { cfg = JSON.parse(json); } catch { /* ignore */ }
  }
  if (!cfg && b64) {
    try { cfg = JSON.parse(Buffer.from(b64, 'base64').toString('utf8')); } catch { /* ignore */ }
  }
  
  if (cfg && (cfg as any).private_key) {
    (cfg as any).private_key = (cfg as any).private_key.replace(/\\n/g, '\n');
  }

  if (cfg) {
    try {
      firebaseApp = initializeApp({ credential: cert(cfg) });
    } catch (error) {
      console.error('Firebase Admin init failed', error);
    }
  }
  return firebaseApp;
}

export const handler = async (event: any) => {
  if (event.httpMethod === 'OPTIONS') {
    return {
      statusCode: 204,
      headers: {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  // Must include Authorization since frontend sends a bearer token
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Expose-Headers': 'Content-Disposition',
  // Cache preflight for a day to reduce OPTIONS traffic
  'Access-Control-Max-Age': '86400',
      },
      body: '',
    };
  }
  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Allow': 'POST, OPTIONS',
      },
      body: JSON.stringify({ error: 'Method Not Allowed' }),
    };
  }

  try {
    const payload = event.body ? JSON.parse(event.body) : {};
    let invoice: Invoice;
    if (payload.encodedPayload) {
      try {
        const decoded = decodeURIComponent(Buffer.from(payload.encodedPayload, 'base64').toString('utf8'));
        invoice = JSON.parse(decoded);
      } catch (e) {
        return { statusCode: 400, headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ error: 'Failed to decode payload' }) };
      }
    } else {
      invoice = toInvoice(payload);
    }

    // Minimal validation similar to Express route
    if (!invoice?.invoiceDate || !invoice?.company?.name) {
      return {
        statusCode: 400,
        headers: { 'Access-Control-Allow-Origin': '*' },
        body: JSON.stringify({ error: 'Invalid payload. Required: invoiceDate, company.name.' }),
      };
    }

    // Ensure document number is present; generate a short fallback if completely missing
    if (!invoice.invoiceNumber || String(invoice.invoiceNumber).trim() === '') {
      const d = new Date();
      const yyyy = d.getFullYear();
      const random = String(Math.floor(Math.random() * 10000)).padStart(4, '0');
      invoice.invoiceNumber = `INV-${yyyy}-${random}`;
    } else {
      invoice.invoiceNumber = String(invoice.invoiceNumber).trim();
    }

    // Verify user if token exists and save to Firestore
    let user: any = null;
    try {
      const authHeader = event.headers.authorization || event.headers.Authorization || '';
      const match = /^Bearer\s+(.+)$/i.exec(authHeader);
      if (match) {
        initFirebaseAdmin();
        const idToken = match[1];
        user = await getAdminAuth().verifyIdToken(idToken, true);
      }
    } catch (e) {
      console.warn('Failed to verify token:', e);
    }

    if (user) {
      try {
        const db = getFirestore();
        const docId = `${user.uid}_${invoice.invoiceNumber}`;
        const docRef = db.collection('invoices').doc(docId);
        
        await docRef.get().then(docSnap => {
          if (docSnap.exists) {
            return docRef.update({ ...invoice, updatedAt: FieldValue.serverTimestamp() });
          } else {
            return docRef.set({
              ...invoice,
              userId: user.uid,
              createdBy: user.email || user.name || 'Anonymous',
              createdAt: FieldValue.serverTimestamp()
            });
          }
        });
      } catch (dbErr) {
        console.error('Firestore save error:', dbErr);
      }
    }

    // Generate PDF by piping into a buffer collector that mimics Express response
    let statusCode = 200;
    const headers: Record<string, string> = {
      'Access-Control-Allow-Origin': '*',
      'Content-Type': 'application/json',
    };
    const chunks: Buffer[] = [];
    const stream = new PassThrough();
    let filename = `${invoice.invoiceNumber}.pdf`;
    // Allow startDoc() to set headers on this stream
    (stream as any).setHeader = (k: string, v: string) => {
      if (k.toLowerCase() === 'content-disposition') {
        const m = /filename="?([^";]+)"?/i.exec(v);
        if (m) filename = m[1];
      }
    };
    // Collect PDF bytes
    stream.on('data', (chunk) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)));
    const done = new Promise<void>((resolve, reject) => {
      stream.on('end', () => resolve());
      stream.on('finish', () => resolve());
      stream.on('error', reject);
    });

    if (invoice.designStyle === 'modern') {
      generateInvoicePdfModern(stream as any, invoice);
    } else {
      generateInvoicePdf(stream as any, invoice);
    }
    await done;

    const body = Buffer.concat(chunks).toString('base64');
    return { statusCode, headers, body: JSON.stringify({
      ok: true,
      key: invoice.invoiceNumber,
      username: user?.email || user?.name || 'Guest',
      time: new Date().toISOString(),
      filename,
      data: body
    }) };
  } catch (err: any) {
    console.error('[netlify/generate-pdf] error:', err);
    return { statusCode: 500, headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ error: 'Internal Server Error' }) };
  }
};
