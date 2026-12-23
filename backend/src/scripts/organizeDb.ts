import 'dotenv/config';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import type { Invoice } from '@m-decorator/shared';
import {
  buildReadableDocId,
  buildSearchMetadata,
  getCategoryCollection,
  initFirebaseAdmin,
  resolveAccountDocId,
  sanitizeForFirestore,
  sanitizeInvoiceNumber,
} from '../firebaseAdmin.js';

function parseArgValue(prefix: string): string | undefined {
  const match = process.argv.find((arg) => arg.startsWith(`${prefix}=`));
  return match ? match.slice(prefix.length + 1).trim() : undefined;
}

function serializeIso(raw: unknown): string | null {
  if (!raw) return null;
  if (typeof raw === 'string') return raw;
  if (typeof raw === 'object') {
    const obj = raw as { toDate?: () => Date; _seconds?: number; seconds?: number };
    if (typeof obj.toDate === 'function') return obj.toDate().toISOString();
    const secs = typeof obj._seconds === 'number' ? obj._seconds : obj.seconds;
    if (typeof secs === 'number' && Number.isFinite(secs)) return new Date(secs * 1000).toISOString();
  }
  return null;
}

async function run() {
  const dryRun = process.argv.includes('--dry-run');
  const claimUid = parseArgValue('--claim-unowned-uid');
  let claimEmail = parseArgValue('--claim-unowned-email');

  const app = initFirebaseAdmin();
  if (!app) {
    console.error('Firebase Admin credentials not configured. Set FIREBASE_SERVICE_ACCOUNT_JSON or _BASE64.');
    process.exit(1);
  }

  const auth = getAuth();
  if (claimUid && !claimEmail) {
    try {
      const userRecord = await auth.getUser(claimUid);
      claimEmail = userRecord.email;
    } catch {
      // Proceed even if Auth lookup fails
    }
  }

  const db = getFirestore();
  const snapshot = await db.collection('invoices').get();
  if (snapshot.empty) {
    console.log('No legacy documents found in root "invoices" collection.');
    return;
  }

  console.log(`Found ${snapshot.size} legacy document(s) in root "invoices"${dryRun ? ' [DRY RUN]' : ''}.`);

  const emailToUidCache = new Map<string, string | null>();
  const uidProfileCache = new Map<string, { email: string | null; displayName: string | null }>();
  let migrated = 0;
  let skippedDuplicate = 0;
  let skippedUnowned = 0;

  for (const legacyDoc of snapshot.docs) {
    const data = legacyDoc.data();
    let uid = typeof data.userId === 'string' && data.userId.trim() ? data.userId.trim() : undefined;
    const createdByEmail =
      typeof data.createdBy === 'string' && data.createdBy.includes('@') ? data.createdBy.trim() : undefined;

    if (!uid && createdByEmail) {
      if (!emailToUidCache.has(createdByEmail)) {
        try {
          const userRec = await auth.getUserByEmail(createdByEmail);
          emailToUidCache.set(createdByEmail, userRec.uid);
          uidProfileCache.set(userRec.uid, {
            email: userRec.email || createdByEmail,
            displayName: userRec.displayName || null,
          });
        } catch {
          emailToUidCache.set(createdByEmail, null);
        }
      }
      uid = emailToUidCache.get(createdByEmail) ?? undefined;
    }

    if (!uid && claimUid) {
      uid = claimUid;
    }

    if (!uid) {
      skippedUnowned += 1;
      console.log(`- SKIP (unowned): invoices/${legacyDoc.id}`);
      continue;
    }

    if (!uidProfileCache.has(uid)) {
      try {
        const userRec = await auth.getUser(uid);
        uidProfileCache.set(uid, {
          email: userRec.email || createdByEmail || null,
          displayName: userRec.displayName || null,
        });
      } catch {
        uidProfileCache.set(uid, {
          email: createdByEmail || (uid === claimUid ? claimEmail || null : null),
          displayName: null,
        });
      }
    }

    const profile = uidProfileCache.get(uid)!;
    const email = createdByEmail || profile.email;
    const displayName = profile.displayName;
    const createdIso = serializeIso(data.createdAt);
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
    const readableId = buildReadableDocId(normalizedInvoice);

    if (dryRun) {
      console.log(`- PLAN: invoices/${legacyDoc.id} -> accounts/<${email || uid}>/${categoryCol}/${readableId}`);
      migrated += 1;
      continue;
    }

    const accountDocId = await resolveAccountDocId(uid, email, displayName);
    const colRef = db.collection('accounts').doc(accountDocId).collection(categoryCol);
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
      skippedDuplicate += 1;
      console.log(`- DEDUP (already organized, removed old): invoices/${legacyDoc.id}`);
      continue;
    }

    const cleanInvoice = sanitizeForFirestore(normalizedInvoice);
    const searchMeta = buildSearchMetadata(normalizedInvoice);
    await colRef.doc(readableId).set({
      ...cleanInvoice,
      ...searchMeta,
      userId: uid,
      createdBy: data.createdBy || email || 'Anonymous',
      createdAt: data.createdAt || FieldValue.serverTimestamp(),
      ...(data.updatedAt ? { updatedAt: data.updatedAt } : {}),
    });
    await legacyDoc.ref.delete();
    migrated += 1;
    console.log(`- MOVED: invoices/${legacyDoc.id} -> accounts/${accountDocId}/${categoryCol}/${readableId}`);
  }

  console.log(
    `\nDone${dryRun ? ' (dry run)' : ''}: migrated=${migrated}, deduped=${skippedDuplicate}, unownedSkipped=${skippedUnowned}`
  );
  if (skippedUnowned > 0 && !claimUid) {
    console.log(
      'Tip: Pass --claim-unowned-uid=<YOUR_FIREBASE_UID> to assign legacy unowned docs (e.g., IN-20260607-*) to your account.'
    );
  }
}

run()
  .then(() => {
    process.exit(0);
  })
  .catch((err) => {
    console.error('Database organization failed:', err);
    process.exit(1);
  });
