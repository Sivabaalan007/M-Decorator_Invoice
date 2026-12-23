import { PassThrough } from 'stream';
import { initializeApp, cert, getApps, type App, type ServiceAccount } from 'firebase-admin/app';
import { getAuth as getAdminAuth, type DecodedIdToken } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import type { Response } from 'express';
import { EVENT_META, type Invoice } from '@m-decorator/shared';
import { generateInvoicePdf } from './pdf.js';
import { generateInvoicePdfModern } from './pdf_modern.js';
import { generateInvoicePdfPremium } from './pdf_premium.js';
import { generatePackagePdf } from './pdf_parts/package.js';
import { PREMIUM_THEMES, isPremiumThemeId } from './pdf_parts/premium/theme.js';
import {
  MAX_DECODED_JSON_BYTES,
  MAX_ENCODED_PAYLOAD_CHARS,
  validateAndNormalizeInvoice,
} from './security.js';

let cachedApp: App | undefined;
const accountIdCache = new Map<string, string>();
const MAX_ACCOUNT_CACHE_SIZE = 2000;

function cacheAccountId(uid: string, docId: string) {
  if (accountIdCache.size >= MAX_ACCOUNT_CACHE_SIZE && !accountIdCache.has(uid)) {
    const oldestKey = accountIdCache.keys().next().value;
    if (oldestKey !== undefined) accountIdCache.delete(oldestKey);
  }
  accountIdCache.set(uid, docId);
}

export type DocumentCategoryCollection = 'quotes' | 'invoices' | 'receipts' | 'packages';
export const DOCUMENT_CATEGORIES: readonly DocumentCategoryCollection[] = [
  'quotes',
  'invoices',
  'receipts',
  'packages',
];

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
  if (process.env.NODE_ENV === 'production') {
    return true;
  }
  const raw = String(process.env.REQUIRE_AUTH || '').trim().toLowerCase();
  if (raw === 'false' || raw === '0') return false;
  return true;
}

export type AuthVerifyResult =
  | { ok: true; user: DecodedIdToken | null }
  | { ok: false; status: number; error: string };

/**
 * Verify a Firebase Bearer ID token from an Authorization header.
 * Rejects malformed/expired/revoked tokens and unverified email accounts.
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
    return { ok: false, status: 500, error: 'Auth not configured on server' };
  }

  try {
    const decoded = await getAdminAuth().verifyIdToken(match[1], true);
    if (decoded.email_verified !== true) {
      return { ok: false, status: 403, error: 'Verified email address is required.' };
    }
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
 * Build a legacy flat Firestore document ID scoped to user + docType + sanitized invoiceNumber.
 */
export function invoiceDocId(uid: string, invoice: Invoice): string {
  const safeUid = uid.replace(/[^A-Za-z0-9_-]/g, '_');
  const safeType = String(invoice.docType || 'invoice').replace(/[^A-Za-z0-9_-]/g, '_');
  const safeNum = sanitizeInvoiceNumber(invoice.invoiceNumber).replace(/[^A-Za-z0-9._-]/g, '_');
  return `${safeUid}_${safeType}_${safeNum}`;
}

export function getCategoryCollection(invoice: Partial<Invoice>): DocumentCategoryCollection {
  if (
    invoice.isPackageDoc ||
    invoice.designStyle === 'elitePackage' ||
    invoice.designStyle === 'premiumPackage'
  ) {
    return 'packages';
  }
  if (invoice.docType === 'quote') return 'quotes';
  if (invoice.docType === 'receipt') return 'receipts';
  return 'invoices';
}

function slugifySegment(raw: unknown, maxLen: number, fallback: string): string {
  const slug = String(raw ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLen)
    .replace(/-+$/g, '');
  return slug || fallback;
}

export function buildReadableDocId(invoice: Partial<Invoice>): string {
  const dateMatch = /^(\d{4}-\d{2}-\d{2})/.exec(String(invoice.invoiceDate || invoice.payment?.date || ''));
  const datePart = dateMatch ? dateMatch[1] : new Date().toISOString().slice(0, 10);
  const numberPart =
    sanitizeInvoiceNumber(invoice.invoiceNumber)
      .replace(/[^A-Za-z0-9._-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'DOC';
  const clientSlug = slugifySegment(invoice.client?.name, 32, 'unnamed');
  const categoryCol = getCategoryCollection(invoice);

  if (categoryCol === 'packages') {
    const tier =
      invoice.packageTier === 'premium' || invoice.designStyle === 'premiumPackage' ? 'premium' : 'elite';
    const docType =
      invoice.docType === 'invoice' || invoice.docType === 'receipt' ? invoice.docType : 'quote';
    return `${datePart}__${tier}-${docType}__${numberPart}__${clientSlug}`;
  }
  return `${datePart}__${numberPart}__${clientSlug}`;
}

function resolveThemeLabel(invoice: Partial<Invoice>): string {
  if (invoice.isPackageDoc || invoice.designStyle === 'elitePackage' || invoice.designStyle === 'premiumPackage') {
    return invoice.packageTier === 'premium' || invoice.designStyle === 'premiumPackage'
      ? 'Premium Package'
      : 'Elite Package';
  }
  if (invoice.designStyle === 'modern') return 'Modern';
  if (invoice.designStyle === 'legacy' || !invoice.designStyle) return 'Legacy Rose';
  if (isPremiumThemeId(invoice.designStyle)) {
    return PREMIUM_THEMES[invoice.designStyle].label;
  }
  return String(invoice.designStyle);
}

function computeEffectiveAmount(invoice: Partial<Invoice>): number {
  if (invoice.docType === 'receipt') {
    return Number(invoice.payment?.amount) || 0;
  }
  if (invoice.useCustomTotal && typeof invoice.customTotal === 'number' && Number.isFinite(invoice.customTotal)) {
    return invoice.customTotal;
  }
  if (typeof invoice.totalAmount === 'number' && Number.isFinite(invoice.totalAmount)) {
    return invoice.totalAmount;
  }
  const sub = Array.isArray(invoice.items)
    ? invoice.items.reduce((s, it) => s + (Number(it?.quantity) || 0) * (Number(it?.unitPrice) || 0), 0)
    : 0;
  const tax = sub * (Number(invoice.taxRate) || 0);
  return sub + tax;
}

export function buildSearchMetadata(invoice: Partial<Invoice>): Record<string, unknown> {
  const categoryCol = getCategoryCollection(invoice);
  const category =
    categoryCol === 'packages'
      ? 'package'
      : categoryCol === 'quotes'
        ? 'quote'
        : categoryCol === 'receipts'
          ? 'receipt'
          : 'invoice';

  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(invoice.invoiceDate || invoice.payment?.date || ''));
  const year = dateMatch ? Number(dateMatch[1]) : null;
  const yearMonth = dateMatch ? `${dateMatch[1]}-${dateMatch[2]}` : '';

  const rawName = String(invoice.client?.name || '').trim();
  const clientName = rawName
    ? invoice.client?.title
      ? `${invoice.client.title}. ${rawName}`
      : rawName
    : 'Unnamed Client';
  const clientNameLower = rawName.toLowerCase();
  const clientPhone = String(invoice.client?.phone || '').trim();
  const eventLabel = invoice.eventType ? EVENT_META[invoice.eventType]?.label || String(invoice.eventType) : '';
  const themeLabel = resolveThemeLabel(invoice);
  const effectiveAmount = computeEffectiveAmount(invoice);
  const itemCount = Array.isArray(invoice.items) ? invoice.items.length : 0;

  const keywords = new Set<string>();
  const addTokens = (val: unknown) => {
    const str = String(val ?? '')
      .toLowerCase()
      .trim();
    if (!str) return;
    if (str.length <= 48) keywords.add(str);
    for (const part of str.split(/[\s,./_-]+/)) {
      if (part.length >= 2 && keywords.size < 45) {
        keywords.add(part);
      }
    }
  };

  addTokens(invoice.invoiceNumber);
  addTokens(clientNameLower);
  addTokens(clientPhone);
  const digitsOnly = clientPhone.replace(/\D+/g, '');
  if (digitsOnly.length >= 4) {
    keywords.add(digitsOnly);
    keywords.add(digitsOnly.slice(-4));
  }
  addTokens(invoice.client?.email);
  addTokens(invoice.client?.address);
  addTokens(invoice.docType || 'invoice');
  if (invoice.isPackageDoc) {
    keywords.add('package');
    keywords.add(invoice.packageTier === 'premium' ? 'premium' : 'elite');
  }
  if (year) keywords.add(String(year));
  if (yearMonth) keywords.add(yearMonth);
  addTokens(eventLabel);
  addTokens(themeLabel);
  addTokens(invoice.payment?.method);
  addTokens(invoice.payment?.type);
  addTokens(invoice.payment?.reference);

  if (Array.isArray(invoice.packageSets)) {
    for (const s of invoice.packageSets.slice(0, 8)) {
      addTokens(s.title);
    }
  }
  if (Array.isArray(invoice.items)) {
    for (const it of invoice.items.slice(0, 10)) {
      addTokens(it?.description);
    }
  }

  return {
    category,
    year,
    yearMonth,
    clientName,
    clientNameLower,
    clientPhone,
    eventLabel,
    themeLabel,
    effectiveAmount,
    itemCount,
    searchKeywords: Array.from(keywords).slice(0, 45),
  };
}

/**
 * Allowlist and strip server-managed/computed fields before persisting to Firestore.
 */
export function sanitizeForFirestore(invoice: Invoice): Record<string, unknown> {
  const validated = validateAndNormalizeInvoice(invoice);
  if ('error' in validated) {
    throw new Error(validated.error);
  }
  return { ...(validated.invoice as unknown as Record<string, unknown>) };
}

function stripInternalDbFields(data: Record<string, unknown>): Record<string, unknown> {
  const clone = { ...data };
  delete clone.searchKeywords;
  delete clone.clientNameLower;
  return clone;
}

function isValidFirestoreDocSegment(docId: string): boolean {
  if (!docId || docId.length > 256 || docId.includes('/') || docId.includes('\\')) return false;
  if (docId === '.' || docId === '..') return false;
  if (/^__.*__$/.test(docId)) return false;
  return true;
}

function parseCompositeDocId(rawDocId: string):
  | { kind: 'organized'; category: DocumentCategoryCollection; docId: string }
  | { kind: 'legacy'; docId: string }
  | null {
  const trimmed = String(rawDocId || '').trim();
  if (!trimmed || trimmed.includes('/')) return null;

  const colonIdx = trimmed.indexOf(':');
  if (colonIdx > 0) {
    const prefix = trimmed.slice(0, colonIdx);
    const docId = trimmed.slice(colonIdx + 1).trim();
    if (!isValidFirestoreDocSegment(docId)) return null;
    if ((DOCUMENT_CATEGORIES as readonly string[]).includes(prefix)) {
      return { kind: 'organized', category: prefix as DocumentCategoryCollection, docId };
    }
    if (prefix === 'legacy') {
      return { kind: 'legacy', docId };
    }
  }
  if (!isValidFirestoreDocSegment(trimmed)) return null;
  return { kind: 'legacy', docId: trimmed };
}

async function findExistingAccountDocId(uid: string): Promise<string | null> {
  const cached = accountIdCache.get(uid);
  if (cached) return cached;

  const db = getFirestore();
  const snap = await db.collection('accounts').where('uid', '==', uid).limit(1).get();
  if (snap.empty) return null;

  const docId = snap.docs[0].id;
  cacheAccountId(uid, docId);
  return docId;
}

export async function resolveAccountDocId(
  uid: string,
  email?: string | null,
  displayName?: string | null
): Promise<string> {
  const existing = await findExistingAccountDocId(uid);
  const db = getFirestore();

  if (existing) {
    const patch: Record<string, unknown> = { updatedAt: FieldValue.serverTimestamp() };
    if (email) patch.email = email;
    if (displayName) patch.displayName = displayName;
    void db.collection('accounts').doc(existing).set(patch, { merge: true }).catch(() => {});
    return existing;
  }

  const baseSlug = email
    ? slugifySegment(email, 48, `account-${uid.slice(0, 8)}`)
    : displayName
      ? `${slugifySegment(displayName, 32, 'user')}-${uid.slice(0, 6)}`
      : `account-${uid.slice(0, 10)}`;

  let candidate = baseSlug;
  const candidateRef = db.collection('accounts').doc(candidate);
  const candidateSnap = await candidateRef.get();
  if (candidateSnap.exists && candidateSnap.data()?.uid !== uid) {
    candidate = `${baseSlug.slice(0, 40)}-${uid.slice(0, 6)}`;
  }

  await db
    .collection('accounts')
    .doc(candidate)
    .set(
      {
        uid,
        email: email || null,
        displayName: displayName || null,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

  cacheAccountId(uid, candidate);
  return candidate;
}

export function parseInvoiceBody(body: unknown): { invoice: Invoice; skipSave: boolean } {
  const payload = (body && typeof body === 'object' && !Array.isArray(body) ? body : {}) as Record<string, unknown>;
  const skipSave = Boolean(payload.skipSave);

  if (typeof payload.encodedPayload === 'string' && payload.encodedPayload.length > 0) {
    if (payload.encodedPayload.length > MAX_ENCODED_PAYLOAD_CHARS) {
      throw new Error('Encoded payload exceeds maximum allowed size');
    }
    const decodedBytes = Buffer.from(payload.encodedPayload, 'base64');
    if (decodedBytes.byteLength > MAX_DECODED_JSON_BYTES) {
      throw new Error('Decoded payload exceeds maximum allowed size');
    }
    const decoded = decodeURIComponent(decodedBytes.toString('utf8'));
    if (Buffer.byteLength(decoded, 'utf8') > MAX_DECODED_JSON_BYTES) {
      throw new Error('Decoded payload exceeds maximum allowed size');
    }
    const parsed = JSON.parse(decoded) as Invoice;
    return { invoice: parsed, skipSave };
  }

  return { invoice: payload as unknown as Invoice, skipSave };
}

export function validateInvoicePayload(invoice: Invoice): string | null {
  const res = validateAndNormalizeInvoice(invoice);
  return 'error' in res ? res.error : null;
}

export function parseAndValidateInvoiceBody(body: unknown):
  | { ok: true; invoice: Invoice; skipSave: boolean }
  | { ok: false; error: string } {
  let rawInvoice: unknown;
  let skipSave: boolean;
  try {
    ({ invoice: rawInvoice, skipSave } = parseInvoiceBody(body));
  } catch {
    return { ok: false, error: 'Failed to decode payload' };
  }
  const res = validateAndNormalizeInvoice(rawInvoice);
  if ('error' in res) {
    return { ok: false, error: res.error };
  }
  return { ok: true, invoice: res.invoice, skipSave };
}

export async function saveInvoiceToFirestore(
  uid: string,
  createdBy: string,
  invoice: Invoice,
  userEmail?: string | null,
  userName?: string | null
): Promise<string> {
  initFirebaseAdmin();
  const db = getFirestore();
  const inferredEmail = userEmail ?? (createdBy.includes('@') ? createdBy : null);
  const accountDocId = await resolveAccountDocId(uid, inferredEmail, userName);
  const categoryCol = getCategoryCollection(invoice);
  const colRef = db.collection('accounts').doc(accountDocId).collection(categoryCol);
  const desiredDocId = buildReadableDocId(invoice);
  const cleanInvoice = sanitizeForFirestore(invoice);
  const searchMeta = buildSearchMetadata(invoice);
  const payload = { ...cleanInvoice, ...searchMeta };
  const targetDocType = invoice.docType || 'invoice';

  // Look up existing record in this category by invoiceNumber so edits update in place
  // (or cleanly rename the readable doc ID if client name / date changed).
  const existingQuery = await colRef.where('invoiceNumber', '==', invoice.invoiceNumber).limit(5).get();
  const matchingExisting = existingQuery.docs.find(
    (d) => String(d.data().docType || 'invoice') === targetDocType
  );

  if (matchingExisting) {
    if (matchingExisting.id === desiredDocId) {
      await matchingExisting.ref.update({
        ...payload,
        userId: uid,
        updatedAt: FieldValue.serverTimestamp(),
      });
    } else {
      const prevData = matchingExisting.data();
      await colRef.doc(desiredDocId).set({
        ...payload,
        userId: uid,
        createdBy: prevData.createdBy || createdBy || 'Anonymous',
        createdAt: prevData.createdAt || FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
      await matchingExisting.ref.delete();
    }
    return `${categoryCol}:${desiredDocId}`;
  }

  // If promoting an older flat-collection record via Edit, preserve its original timestamps and clean up old flat entry.
  const legacyRef = db.collection('invoices').doc(invoiceDocId(uid, invoice));
  const legacySnap = await legacyRef.get();
  if (legacySnap.exists && legacySnap.data()?.userId === uid) {
    const legacyData = legacySnap.data()!;
    await colRef.doc(desiredDocId).set({
      ...payload,
      userId: uid,
      createdBy: legacyData.createdBy || createdBy || 'Anonymous',
      createdAt: legacyData.createdAt || FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    await legacyRef.delete();
    return `${categoryCol}:${desiredDocId}`;
  }

  await colRef.doc(desiredDocId).set({
    ...payload,
    userId: uid,
    createdBy: createdBy || 'Anonymous',
    createdAt: FieldValue.serverTimestamp(),
  });
  return `${categoryCol}:${desiredDocId}`;
}

function serializeTimestamp(raw: unknown): string | null {
  if (!raw) return null;
  if (typeof raw === 'string') return raw;
  if (typeof raw === 'object') {
    const obj = raw as { toDate?: () => Date; _seconds?: number; seconds?: number };
    if (typeof obj.toDate === 'function') {
      return obj.toDate().toISOString();
    }
    const secs = typeof obj._seconds === 'number' ? obj._seconds : obj.seconds;
    if (typeof secs === 'number' && Number.isFinite(secs)) {
      return new Date(secs * 1000).toISOString();
    }
  }
  return null;
}

function isOwnedLegacyDoc(
  data: Record<string, unknown> | undefined,
  uid: string,
  userEmail?: string | null,
  emailVerified = false
): boolean {
  if (!data) return false;
  if (data.userId === uid) return true;
  if (!data.userId && emailVerified && userEmail && data.createdBy === userEmail) return true;
  return false;
}

async function fetchOwnedLegacyDocs(
  uid: string,
  maxRows: number,
  userEmail?: string | null,
  emailVerified = false
) {
  const db = getFirestore();
  const byUidSnap = await db.collection('invoices').where('userId', '==', uid).limit(maxRows).get();
  const docsMap = new Map(byUidSnap.docs.map((d) => [d.id, d]));

  if (emailVerified && userEmail) {
    const byEmailSnap = await db
      .collection('invoices')
      .where('createdBy', '==', userEmail)
      .limit(maxRows)
      .get();
    for (const d of byEmailSnap.docs) {
      if (!docsMap.has(d.id) && isOwnedLegacyDoc(d.data(), uid, userEmail, emailVerified)) {
        docsMap.set(d.id, d);
      }
    }
  }

  return Array.from(docsMap.values());
}

export async function listInvoicesForUser(
  uid: string,
  maxRows = 500,
  userEmail?: string | null,
  emailVerified = false
): Promise<Array<Record<string, unknown>>> {
  const clampedMax = Math.min(Math.max(1, Math.floor(maxRows)), 500);
  initFirebaseAdmin();
  const db = getFirestore();
  const results: Array<Record<string, unknown>> = [];

  const accountDocId = await findExistingAccountDocId(uid);
  if (accountDocId) {
    const accountRef = db.collection('accounts').doc(accountDocId);
    const categorySnaps = await Promise.all(
      DOCUMENT_CATEGORIES.map((cat) => accountRef.collection(cat).limit(clampedMax).get())
    );
    categorySnaps.forEach((snap, idx) => {
      const cat = DOCUMENT_CATEGORIES[idx];
      for (const doc of snap.docs) {
        const cleanData = stripInternalDbFields(doc.data());
        results.push({
          ...cleanData,
          id: `${cat}:${doc.id}`,
          storageCategory: cat,
          isLegacyRecord: false,
          createdAt: serializeTimestamp(cleanData.createdAt),
          updatedAt: serializeTimestamp(cleanData.updatedAt),
        });
      }
    });
  }

  const legacyDocs = await fetchOwnedLegacyDocs(uid, clampedMax, userEmail, emailVerified);
  for (const doc of legacyDocs) {
    const cleanData = stripInternalDbFields(doc.data());
    results.push({
      ...cleanData,
      id: `legacy:${doc.id}`,
      isLegacyRecord: true,
      createdAt: serializeTimestamp(cleanData.createdAt),
      updatedAt: serializeTimestamp(cleanData.updatedAt),
    });
  }

  return results;
}

export async function deleteInvoiceForUser(
  uid: string,
  rawDocId: string,
  userEmail?: string | null,
  emailVerified = false
): Promise<{ deleted: boolean; forbidden?: boolean }> {
  const parsed = parseCompositeDocId(rawDocId);
  if (!parsed) {
    return { deleted: false };
  }

  initFirebaseAdmin();
  const db = getFirestore();

  if (parsed.kind === 'organized') {
    const accountDocId = await findExistingAccountDocId(uid);
    if (!accountDocId) return { deleted: false };
    const docRef = db
      .collection('accounts')
      .doc(accountDocId)
      .collection(parsed.category)
      .doc(parsed.docId);
    const snap = await docRef.get();
    if (!snap.exists) return { deleted: false };
    const data = snap.data();
    if (!data || data.userId !== uid) {
      return { deleted: false, forbidden: true };
    }
    await docRef.delete();
    return { deleted: true };
  }

  const docRef = db.collection('invoices').doc(parsed.docId);
  const snap = await docRef.get();
  if (!snap.exists) {
    return { deleted: false };
  }

  const data = snap.data();
  if (!isOwnedLegacyDoc(data, uid, userEmail, emailVerified)) {
    return { deleted: false, forbidden: true };
  }

  await docRef.delete();
  return { deleted: true };
}

export async function migrateLegacyInvoicesForUser(
  uid: string,
  createdBy: string,
  userEmail?: string | null,
  emailVerified = false
): Promise<{ accountDocId: string; migratedCount: number; skippedCount: number }> {
  initFirebaseAdmin();
  const db = getFirestore();
  const accountDocId = await resolveAccountDocId(uid, userEmail, createdBy);
  const legacyDocs = await fetchOwnedLegacyDocs(uid, 500, userEmail, emailVerified);

  let migratedCount = 0;
  let skippedCount = 0;

  for (const legacyDoc of legacyDocs) {
    const data = legacyDoc.data();
    const createdIso = serializeTimestamp(data.createdAt);
    const fallbackDate = createdIso ? createdIso.slice(0, 10) : new Date().toISOString().slice(0, 10);
    const normalizedInvoice = {
      ...data,
      invoiceNumber: sanitizeInvoiceNumber(data.invoiceNumber || legacyDoc.id),
      invoiceDate: String(data.invoiceDate || fallbackDate),
      docType: (data.docType as Invoice['docType']) || 'invoice',
      company: (data.company as Invoice['company']) || { name: 'M DECORATER' },
      client: (data.client as Invoice['client']) || {},
      items: Array.isArray(data.items) ? data.items : [],
    } as Invoice;

    const categoryCol = getCategoryCollection(normalizedInvoice);
    const colRef = db.collection('accounts').doc(accountDocId).collection(categoryCol);
    const desiredDocId = buildReadableDocId(normalizedInvoice);
    const targetDocType = normalizedInvoice.docType || 'invoice';

    const existingQuery = await colRef
      .where('invoiceNumber', '==', normalizedInvoice.invoiceNumber)
      .limit(5)
      .get();
    const alreadyExists = existingQuery.docs.some(
      (d) => String(d.data().docType || 'invoice') === targetDocType
    );

    if (alreadyExists) {
      await legacyDoc.ref.delete();
      skippedCount += 1;
      continue;
    }

    const cleanInvoice = sanitizeForFirestore(normalizedInvoice);
    const searchMeta = buildSearchMetadata(normalizedInvoice);
    await colRef.doc(desiredDocId).set({
      ...cleanInvoice,
      ...searchMeta,
      userId: uid,
      createdBy: data.createdBy || createdBy || 'Anonymous',
      createdAt: data.createdAt || FieldValue.serverTimestamp(),
      ...(data.updatedAt ? { updatedAt: data.updatedAt } : {}),
    });
    await legacyDoc.ref.delete();
    migratedCount += 1;
  }

  return { accountDocId, migratedCount, skippedCount };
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
