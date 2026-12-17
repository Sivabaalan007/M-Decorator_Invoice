import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import { PassThrough } from 'stream';
import { generateInvoicePdf } from './pdf.js';
import { generateInvoicePdfModern } from './pdf_modern.js';
import { generateInvoicePdfPremium } from './pdf_premium.js';
import { isPremiumThemeId } from './pdf_parts/premium/theme.js';
import { Invoice } from '@m-decorator/shared';
import swaggerUi from 'swagger-ui-express';
import swaggerJSDoc from 'swagger-jsdoc';
import { initializeApp, cert, getApps, App } from 'firebase-admin/app';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';

const app = express();
const rawPort = process.env.PORT ? Number(process.env.PORT) : 5001;
const PORT = Number.isInteger(rawPort) && rawPort >= 0 && rawPort < 65536 ? rawPort : 5001;
// Control whether API requires Firebase auth. Default: disabled (public API).
// Set REQUIRE_AUTH=true to enforce token verification.
const REQUIRE_AUTH =
  String(process.env.REQUIRE_AUTH || '').toLowerCase() === 'true' || process.env.REQUIRE_AUTH === '1';

app.use(
  cors({
    origin: process.env.FRONTEND_URL ? process.env.FRONTEND_URL.split(',') : '*',
    exposedHeaders: ['Content-Disposition'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);
app.use(express.json({ limit: '2mb' }));

// Firebase Admin init (supports either a JSON string or base64 JSON in env)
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

  // Ensure newlines in the private key are parsed correctly (fixes "Invalid PEM formatted message")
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
initFirebaseAdmin();

// Server-managed fields must never be overwritten by client-supplied payloads
// (e.g. re-downloading a saved invoice from History resends its own `id`/`createdAt`,
// which would otherwise clobber the Firestore Timestamp with a plain string).
function sanitizeForFirestore(invoice: Invoice): Invoice {
  const clone: any = { ...invoice };
  delete clone.id;
  delete clone.createdAt;
  delete clone.updatedAt;
  delete clone.userId;
  delete clone.createdBy;
  return clone;
}

// Invoice numbers are only unique per doc type (a quote and an invoice can share
// the same number), so the Firestore doc id must include docType or two different
// documents silently overwrite each other.
function invoiceDocId(uid: string, invoice: Invoice): string {
  return `${uid}_${invoice.docType || 'invoice'}_${invoice.invoiceNumber}`;
}

async function verifyBearerToken(req: Request, res: Response, next: NextFunction) {
  try {
    const header = req.headers.authorization || '';
    const m = /^Bearer\s+(.+)$/i.exec(header);
    if (!m) {
      if (REQUIRE_AUTH) return res.status(401).json({ error: 'Missing bearer token' });
      return next();
    }
    if (!getApps().length) {
      if (REQUIRE_AUTH) return res.status(500).json({ error: 'Auth not configured on server' });
      return next();
    }
    const idToken = m[1];
    const adminAuth = getAdminAuth();
    const decoded = await adminAuth.verifyIdToken(idToken, true);
    // attach user info if needed
    (req as any).user = decoded;
    return next();
  } catch (err) {
    if (REQUIRE_AUTH) return res.status(401).json({ error: 'Invalid or expired token' });
    return next();
  }
}

// Swagger setup (clean structure)
const swaggerDefinition = {
  openapi: '3.0.0',
  info: {
    title: 'M-Decorator Invoice API',
    version: '1.0.0',
    description: 'API for generating invoice PDFs',
  },
  // Use a relative server URL so the docs work on any host (Render, localhost, etc.)
  servers: [{ url: '/' }],
  // Require bearer auth globally when enabled, otherwise optional
  security: REQUIRE_AUTH ? [{ bearerAuth: [] as string[] }] : [],
  tags: [
    { name: 'Health', description: 'Service health' },
    { name: 'PDF', description: 'PDF generation' },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Paste a Firebase ID token (JWT) obtained after sign-in.',
      },
    },
    schemas: {
      LineItem: {
        type: 'object',
        required: ['description', 'quantity', 'unitPrice'],
        properties: {
          description: { type: 'string' },
          quantity: { type: 'number' },
          unitPrice: { type: 'number' },
        },
      },
      Invoice: {
        type: 'object',
        required: ['invoiceDate', 'company'],
        properties: {
          invoiceNumber: { type: 'string' },
          invoiceDate: { type: 'string', format: 'date' },
          dueDate: { type: 'string', format: 'date', nullable: true },
          docType: { type: 'string', enum: ['invoice', 'quote', 'receipt'], nullable: true },
          designStyle: {
            type: 'string',
            enum: [
              'legacy',
              'modern',
              'luxury',
              'wedding',
              'corporate',
              'modernMinimal',
              'elegantClassic',
              'southIndianTraditional',
              'weddingReception',
              'mandapPandal',
              'floral',
              'royalHeritage',
              'festiveCelebration',
              'contemporaryEvent',
            ],
            nullable: true,
          },
          eventType: {
            type: 'string',
            enum: [
              'wedding',
              'reception',
              'birthday',
              'corporate',
              'housewarming',
              'temple',
              'engagement',
              'babyShower',
              'anniversary',
              'other',
            ],
            nullable: true,
          },
          taxRate: { type: 'number', nullable: true },
          notes: { type: 'string', nullable: true },
          company: {
            type: 'object',
            required: ['name'],
            properties: {
              name: { type: 'string' },
              address: { type: 'string', nullable: true },
              phone: { type: 'string', nullable: true },
              email: { type: 'string', nullable: true },
            },
          },
          client: {
            type: 'object',
            properties: {
              title: { type: 'string', enum: ['Mr', 'Mrs'], nullable: true },
              name: { type: 'string', nullable: true },
              address: { type: 'string', nullable: true },
              phone: { type: 'string', nullable: true },
              email: { type: 'string', nullable: true },
            },
          },
          items: {
            type: 'array',
            items: { $ref: '#/components/schemas/LineItem' },
            description: 'Required for invoice and quote. Not required for receipt.',
          },
          payment: {
            type: 'object',
            description: 'Required for receipt: amount (number) and date (ISO). Optional for invoice/quote.',
            properties: {
              amount: { type: 'number' },
              date: { type: 'string', format: 'date' },
              method: { type: 'string' },
              type: { type: 'string', enum: ['Advance', 'Balance'] },
              reference: { type: 'string' },
            },
          },
        },
      },
    },
  },
  paths: {
    '/health': {
      get: {
        tags: ['Health'],
        summary: 'Health check',
        responses: {
          200: {
            description: 'Service is healthy',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    ok: { type: 'boolean' },
                    uptime: { type: 'number' },
                  },
                },
              },
            },
          },
        },
      },
    },
    '/api/generate-pdf': {
      post: {
        tags: ['PDF'],
        summary: 'Generate a PDF from invoice data',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/Invoice' },
            },
          },
        },
        // When auth is enabled, this operation requires a bearer token
        security: REQUIRE_AUTH ? [{ bearerAuth: [] as string[] }] : [],
        responses: {
          200: {
            description: 'PDF generated successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    ok: { type: 'boolean' },
                    key: { type: 'string' },
                    username: { type: 'string' },
                    time: { type: 'string' },
                    filename: { type: 'string' },
                    data: { type: 'string', description: 'Base64 encoded PDF' },
                  },
                },
              },
            },
          },
          400: { description: 'Invalid payload' },
          500: { description: 'Server error' },
        },
      },
    },
  },
} as const;

const swaggerSpec = swaggerJSDoc({ definition: swaggerDefinition as any, apis: [] });
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
app.get('/api-docs.json', (_req: Request, res: Response) => {
  res.json(swaggerSpec);
});

// Friendly root: redirect to API docs instead of "Cannot GET /"
app.get('/', (_req: Request, res: Response) => {
  res.redirect('/api-docs');
});

app.get('/health', (_req: Request, res: Response) => {
  res.json({ ok: true, uptime: process.uptime() });
});

app.get('/api/invoices', verifyBearerToken, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = (req as any).user;
    if (!user) {
      return res.json([]);
    }

    try {
      const db = getFirestore();
      const snapshot = await db.collection('invoices').where('userId', '==', user.uid).get();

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

      res.json(invoices);
    } catch (dbErr) {
      // If Firestore is not configured or fails, gracefully return empty history
      return res.json([]);
    }
  } catch (err) {
    next(err);
  }
});

app.post('/api/invoices', verifyBearerToken, async (req: Request, res: Response, next: NextFunction) => {
  try {
    let invoice: Invoice;
    if (req.body.encodedPayload) {
      try {
        const decoded = decodeURIComponent(Buffer.from(req.body.encodedPayload, 'base64').toString('utf8'));
        invoice = JSON.parse(decoded);
      } catch (parseErr) {
        return res.status(400).json({ error: 'Failed to decode payload' });
      }
    } else {
      invoice = req.body;
    }

    if (!invoice?.invoiceDate || !invoice?.company?.name) {
      return res.status(400).json({ error: 'Invalid payload. Required: invoiceDate, company.name.' });
    }

    if (!invoice.invoiceNumber || String(invoice.invoiceNumber).trim() === '') {
      const d = new Date();
      const yyyy = d.getFullYear();
      const random = String(Math.floor(Math.random() * 10000)).padStart(4, '0');
      invoice.invoiceNumber = `INV-${yyyy}-${random}`;
    } else {
      invoice.invoiceNumber = String(invoice.invoiceNumber).trim();
    }

    const user = (req as any).user;
    if (user) {
      try {
        const db = getFirestore();
        const docId = invoiceDocId(user.uid, invoice);
        const docRef = db.collection('invoices').doc(docId);
        const cleanInvoice = sanitizeForFirestore(invoice);

        const docSnap = await docRef.get();
        if (docSnap.exists) {
          await docRef.update({ ...cleanInvoice, updatedAt: FieldValue.serverTimestamp() });
        } else {
          await docRef.set({
            ...cleanInvoice,
            userId: user.uid,
            createdBy: user.email || user.name || 'Anonymous',
            createdAt: FieldValue.serverTimestamp(),
          });
        }

        return res.json({ ok: true, id: docId, invoiceNumber: invoice.invoiceNumber });
      } catch (dbErr) {
        // Firestore save failed (e.g. Firebase Admin not configured) – still return success
        return res.json({ ok: true, invoiceNumber: invoice.invoiceNumber, saved: false });
      }
    }

    // No authenticated user – still acknowledge the request
    res.json({ ok: true, invoiceNumber: invoice.invoiceNumber, saved: false });
  } catch (err) {
    next(err);
  }
});

app.post('/api/generate-pdf', verifyBearerToken, (req: Request, res: Response, next: NextFunction) => {
  try {
    let invoice: Invoice;
    if (req.body.encodedPayload) {
      try {
        // Decode the obfuscated frontend payload
        const decoded = decodeURIComponent(Buffer.from(req.body.encodedPayload, 'base64').toString('utf8'));
        invoice = JSON.parse(decoded);
      } catch (parseErr) {
        return res.status(400).json({ error: 'Failed to decode payload' });
      }
    } else {
      invoice = req.body;
    }
    // Minimal validation (docType-aware)
    if (!invoice?.invoiceDate || !invoice?.company?.name) {
      return res.status(400).json({ error: 'Invalid payload. Required: invoiceDate, company.name.' });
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

    const docType = invoice.docType || 'invoice';
    if (docType === 'invoice' || docType === 'quote') {
      if (!Array.isArray(invoice.items) || invoice.items.length === 0) {
        return res.status(400).json({ error: 'Quote/Invoice require at least one line item.' });
      }
    } else if (docType === 'receipt') {
      const amt = invoice.payment?.amount;
      const pdate = invoice.payment?.date;
      if (typeof amt !== 'number' || !pdate) {
        return res.status(400).json({ error: 'Receipt requires payment.amount (number) and payment.date (ISO date).' });
      }
    }

    // Save to Firestore if authenticated (done asynchronously so it doesn't delay PDF generation)
    const user = (req as any).user;
    if (user) {
      try {
        const db = getFirestore();
        // Prepend user UID and docType to the document ID: invoice numbers are only
        // unique per doc type, so a quote and an invoice can share the same number.
        const docId = invoiceDocId(user.uid, invoice);
        const docRef = db.collection('invoices').doc(docId);
        const cleanInvoice = sanitizeForFirestore(invoice);

        docRef
          .get()
          .then((docSnap) => {
            if (docSnap.exists) {
              // Invoice exists: Update it (allows users to fix typos without creating duplicate DB records)
              return docRef.update({ ...cleanInvoice, updatedAt: FieldValue.serverTimestamp() });
            } else {
              // New invoice: Create it and log the creation time
              return docRef.set({
                ...cleanInvoice,
                userId: user.uid,
                createdBy: user.email || user.name || 'Anonymous',
                createdAt: FieldValue.serverTimestamp(),
              });
            }
          })
          .catch(() => {});
      } catch (dbErr) {
        // Ignore sync initialization errors
      }
    }

    // Buffer PDF and return as base64 JSON response
    const chunks: Buffer[] = [];
    const stream = new PassThrough();
    let filename = `${invoice.invoiceNumber}.pdf`;

    (stream as any).setHeader = (key: string, val: string) => {
      if (key.toLowerCase() === 'content-disposition') {
        const m = /filename="?([^";]+)"?/i.exec(val);
        if (m) filename = m[1];
      }
    };

    stream.on('data', (chunk) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)));
    stream.on('end', () => {
      const pdfBase64 = Buffer.concat(chunks).toString('base64');
      res.json({
        ok: true,
        key: invoice.invoiceNumber,
        username: user?.email || user?.name || 'Guest',
        time: new Date().toISOString(),
        filename,
        data: pdfBase64,
      });
    });
    stream.on('error', (err) => next(err));

    if (isPremiumThemeId(invoice.designStyle)) {
      generateInvoicePdfPremium(stream as any, invoice).catch(next);
    } else if (invoice.designStyle === 'modern') {
      generateInvoicePdfModern(stream as any, invoice);
    } else {
      generateInvoicePdf(stream as any, invoice);
    }
  } catch (err) {
    next(err);
  }
});

// Error handler
app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  res.status(500).json({ error: 'Internal Server Error' });
});

const server = app.listen(PORT, () => {
  console.log(`Backend listening on port ${PORT}`);
});

server.on('error', (err: NodeJS.ErrnoException) => {
  if (err.code === 'EADDRINUSE') {
    console.error(
      `Port ${PORT} is already in use. Stop the other backend instance, then restart this server.`,
    );
  } else {
    console.error('Backend failed to start:', err);
  }
  process.exit(1);
});
