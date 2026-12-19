import { PassThrough } from 'stream';
import { initializeApp, cert, getApps, type App, type ServiceAccount } from 'firebase-admin/app';
import { getAuth as getAdminAuth, type DecodedIdToken } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import type { Response } from 'express';
import type { Invoice } from '@m-decorator/shared';
import { generateInvoicePdf } from './pdf.js';
import { generateInvoicePdfModern } from './pdf_modern.js';
import { generateInvoicePdfPremium } from './pdf_premium.js';
import { generatePackagePdf } from './pdf_parts/package.js';
import { isPremiumThemeId } from './pdf_parts/premium/theme.js';

let cachedApp: App | undefined;

/**
 * Initialize Firebase Admin once from FIREBASE_SERVICE_ACCOUNT_JSON or
 * FIREBASE_SERVICE_ACCOUNT_BASE64. Returns undefined when not configured.
 */
export function initFirebaseAdmin(): App | undefined {
  if (getApps().length) {
    cachedApp = getApps()[0];
    return cachedApp;
  }

  const json = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  const b64 = process.env.FIREBASE_SERVICE_ACCOUNT_BASE64;
  let cfg: (ServiceAccount & { private_key?: string }) | undefined;

  if (json) {
    try {
      cfg = JSON.parse(json) as ServiceAccount & { private_key?: string };
    } catch {
      // Ignore malformed JSON here; caller checks whether an app was initialized.
    }
  }
  if (!cfg && b64) {
    try {
      cfg = JSON.parse(Buffer.from(b64, 'base64').toString('utf8')) as ServiceAccount & { private_key?: string };
    } catch {
      // Ignore malformed base64 JSON.
    }
  }

  if (cfg?.private_key) {
    cfg.private_key = cfg.private_key.replace(/\\n/g, '\n');
  }

  if (cfg && Object.keys(cfg).length > 0) {
    try {
      cachedApp = initializeApp({ credential: cert(cfg) });
    } catch (err) {
      console.error('Firebase Admin initialization failed:', (err as Error).message);
    }
  }
  return cachedApp;
}

export function isAuthRequired(): boolean {
  const raw = String(process.env.REQUIRE_AUTH || '').trim().toLowerCase();
  if (raw === 'true' || raw === '1') return true;
  if (raw === 'false' || raw === '0') return false;
  return process.env.NODE_ENV === 'production' && Boolean(initFirebaseAdmin());
}

export type AuthVerifyResult =
  | { ok: true; user: DecodedIdToken | null }
  | { ok: false; status: number; error: string };

/**
 * Verify a Firebase Bearer ID token from an Authorization header.
 * Rejects malformed/expired tokens whenever a token is supplied, even when auth is optional.
 */
export async function verifyBearerHeader(authHeader: string | undefined, requireAuth: boolean): Promise<AuthVerifyResult> {
  const header = authHeader || '';
  const match = /^Bearer\s+(.+)$/i.exec(header);

  if (!match) {
    if (requireAuth) return { ok: false, status: 401, error: 'Missing bearer token' };
    return { ok: true, user: null };
  }

  const app = initFirebaseAdmin();
  if (!app && !getApps().length) {
    if (requireAuth) return { ok: false, status: 500, error: 'Auth not configured on server' };
    return { ok: false, status: 500, error: 'Auth not configured on server' };
  }

  try {
    const decoded = await getAdminAuth().verifyIdToken(match[1], true);
    return { ok: true, user: decoded };
  } catch {
    return { ok: false, status: 401, error: 'Invalid or expired token' };
  }
}

/**
 * Strip path-breaking characters from invoice numbers and ensure a non-empty fallback.
 */
export function sanitizeInvoiceNumber(raw?: unknown): string {
  const cleaned = String(raw ?? '')
    .replace(/[\\/\r\n\t]+/g, '-')
    .replace(/\.\.+/g, '.')
    .trim();
  if (cleaned) return cleaned.slice(0, 80);

  const d = new Date();
  const yyyy = d.getFullYear();
  const random = String(Math.floor(Math.random() * 10000)).padStart(4, '0');
  return `INV-${yyyy}-${random}`;
}

export function sanitizeFilename(name: string): string {
  const base = name
    .replace(/[\r\n"\\/:*?<>|]+/g, '_')
    .replace(/\.\.+/g, '.')
    .trim();
  if (!base) return 'document.pdf';
  return base.toLowerCase().endsWith('.pdf') ? base : `${base}.pdf`;
}

/**
 * Build a safe Firestore document ID scoped to user + docType + sanitized invoiceNumber.
 */
export function invoiceDocId(uid: string, invoice: Invoice): string {
  const safeUid = uid.replace(/[^A-Za-z0-9_-]/g, '_');
  const safeType = String(invoice.docType || 'invoice').replace(/[^A-Za-z0-9_-]/g, '_');
  const safeNum = sanitizeInvoiceNumber(invoice.invoiceNumber).replace(/[^A-Za-z0-9._-]/g, '_');
  return `${safeUid}_${safeType}_${safeNum}`;
}

/**
 * Remove server-managed and request-control fields before persisting to Firestore.
 */
export function sanitizeForFirestore(invoice: Invoice): Record<string, unknown> {
  const clone = { ...(invoice as unknown as Record<string, unknown>) };
  delete clone.id;
  delete clone.createdAt;
  delete clone.updatedAt;
  delete clone.userId;
  delete clone.createdBy;
  delete clone.skipSave;
  return clone;
}

export function parseInvoiceBody(body: unknown): { invoice: Invoice; skipSave: boolean } {
  const payload = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const skipSave = Boolean(payload.skipSave);

  if (typeof payload.encodedPayload === 'string' && payload.encodedPayload.length > 0) {
    const decoded = decodeURIComponent(Buffer.from(payload.encodedPayload, 'base64').toString('utf8'));
    const parsed = JSON.parse(decoded) as Invoice;
    return { invoice: parsed, skipSave };
  }

  return { invoice: payload as unknown as Invoice, skipSave };
}

export function validateInvoicePayload(invoice: Invoice): string | null {
  if (!invoice?.invoiceDate || !invoice?.company?.name) {
    return 'Invalid payload. Required: invoiceDate, company.name.';
  }

  const docType = invoice.docType || 'invoice';
  if (docType === 'invoice' || docType === 'quote') {
    if (!Array.isArray(invoice.items) || invoice.items.length === 0) {
      return 'Quote/Invoice require at least one line item.';
    }
  } else if (docType === 'receipt') {
    const amt = invoice.payment?.amount;
    const pdate = invoice.payment?.date;
    if (typeof amt !== 'number' || Number.isNaN(amt) || !pdate) {
      return 'Receipt requires payment.amount (number) and payment.date (ISO date).';
    }
  }

  return null;
}

export async function saveInvoiceToFirestore(
  uid: string,
  createdBy: string,
  invoice: Invoice
): Promise<string> {
  initFirebaseAdmin();
  const db = getFirestore();
  const docId = invoiceDocId(uid, invoice);
  const docRef = db.collection('invoices').doc(docId);
  const cleanInvoice = sanitizeForFirestore(invoice);

  const docSnap = await docRef.get();
  if (docSnap.exists) {
    await docRef.update({ ...cleanInvoice, updatedAt: FieldValue.serverTimestamp() });
  } else {
    await docRef.set({
      ...cleanInvoice,
      userId: uid,
      createdBy: createdBy || 'Anonymous',
      createdAt: FieldValue.serverTimestamp(),
    });
  }
  return docId;
}

export async function listInvoicesForUser(uid: string, maxRows = 200): Promise<Array<Record<string, unknown>>> {
  initFirebaseAdmin();
  const db = getFirestore();
  const snapshot = await db.collection('invoices').where('userId', '==', uid).limit(maxRows).get();

  return snapshot.docs.map((doc) => {
    const data = doc.data();
    const createdAtObj = data.createdAt as { toDate?: () => Date } | string | undefined;
    const createdAt =
      createdAtObj && typeof createdAtObj === 'object' && typeof createdAtObj.toDate === 'function'
        ? createdAtObj.toDate().toISOString()
        : (createdAtObj ?? null);
    return {
      id: doc.id,
      ...data,
      createdAt,
    };
  });
}

type StreamWithHeaders = PassThrough & { setHeader?: (key: string, val: string) => void };

export async function renderPdfToBuffer(invoice: Invoice): Promise<{ buffer: Buffer; filename: string }> {
  const chunks: Buffer[] = [];
  const stream: StreamWithHeaders = new PassThrough();
  let filename = sanitizeFilename(`${sanitizeInvoiceNumber(invoice.invoiceNumber)}.pdf`);

  stream.setHeader = (key: string, val: string) => {
    if (key.toLowerCase() === 'content-disposition') {
      const m = /filename="?([^";]+)"?/i.exec(val);
      if (m?.[1]) filename = sanitizeFilename(m[1]);
    }
  };

  const done = new Promise<Buffer>((resolve, reject) => {
    stream.on('data', (chunk: Buffer | string) => {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    });
    stream.on('end', () => resolve(Buffer.concat(chunks)));
    stream.on('error', reject);
  });

  const fakeRes = stream as unknown as Response;
  try {
    if (
      invoice.isPackageDoc ||
      invoice.designStyle === 'elitePackage' ||
      invoice.designStyle === 'premiumPackage'
    ) {
      await generatePackagePdf(fakeRes, invoice);
    } else if (isPremiumThemeId(invoice.designStyle)) {
      await generateInvoicePdfPremium(fakeRes, invoice);
    } else if (invoice.designStyle === 'modern') {
      generateInvoicePdfModern(fakeRes, invoice);
    } else {
      generateInvoicePdf(fakeRes, invoice);
    }
  } catch (err) {
    stream.destroy(err instanceof Error ? err : new Error('PDF generation failed'));
    throw err;
  }

  const buffer = await done;
  return { buffer, filename };
}
