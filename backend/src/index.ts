import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import { generateInvoicePdf } from './pdf.js';
import { Invoice } from './types.js';
import swaggerUi from 'swagger-ui-express';
import swaggerJSDoc from 'swagger-jsdoc';
import { initializeApp, cert, getApps, App } from 'firebase-admin/app';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';

const app = express();
const PORT = process.env.PORT ? Number(process.env.PORT) : 5000;
// Control whether API requires Firebase auth. Default: disabled (public API).
// Set REQUIRE_AUTH=true to enforce token verification.
const REQUIRE_AUTH = String(process.env.REQUIRE_AUTH || '').toLowerCase() === 'true' || process.env.REQUIRE_AUTH === '1';

app.use(cors({
  exposedHeaders: ['Content-Disposition'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));
app.use(express.json({ limit: '2mb' }));

// Firebase Admin init (supports either a JSON string or base64 JSON in env)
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
  if (cfg) {
    firebaseApp = initializeApp({ credential: cert(cfg) });
  }
  return firebaseApp;
}
initFirebaseAdmin();

async function verifyBearerToken(req: Request, res: Response, next: NextFunction) {
  try {
    // If auth is not required, allow request to proceed without checks.
    if (!REQUIRE_AUTH) return next();
    const header = req.headers.authorization || '';
    const m = /^Bearer\s+(.+)$/i.exec(header);
    if (!m) return res.status(401).json({ error: 'Missing bearer token' });
    if (!getApps().length) {
      return res.status(500).json({ error: 'Auth not configured on server' });
    }
    const idToken = m[1];
    const adminAuth = getAdminAuth();
    const decoded = await adminAuth.verifyIdToken(idToken, true);
    // attach user info if needed
    (req as any).user = decoded;
    return next();
  } catch (err) {
    console.warn('Token verification failed:', err);
    return res.status(401).json({ error: 'Invalid or expired token' });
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
        required: ['invoiceDate', 'company', 'client'],
        properties: {
          invoiceNumber: { type: 'string' },
          invoiceDate: { type: 'string', format: 'date' },
          dueDate: { type: 'string', format: 'date', nullable: true },
          docType: { type: 'string', enum: ['invoice', 'quote', 'receipt'], nullable: true },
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
            required: ['name'],
            properties: {
              title: { type: 'string', enum: ['Mr', 'Mrs'], nullable: true },
              name: { type: 'string' },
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
            description: 'PDF file stream',
            content: {
              'application/pdf': { schema: { type: 'string', format: 'binary' } },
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
app.get('/api-docs.json', (_req: Request, res: Response) => { res.json(swaggerSpec); });

// Friendly root: redirect to API docs instead of "Cannot GET /"
app.get('/', (_req: Request, res: Response) => {
  res.redirect('/api-docs');
});

app.get('/health', (_req: Request, res: Response) => {
  res.json({ ok: true, uptime: process.uptime() });
});

app.post('/api/generate-pdf', verifyBearerToken, (req: Request, res: Response, next: NextFunction) => {
  try {
    const invoice: Invoice = req.body;
    // Minimal validation (docType-aware)
    if (!invoice?.invoiceDate || !invoice?.company?.name || !invoice?.client?.name) {
      return res.status(400).json({ error: 'Invalid payload. Required: invoiceDate, company.name, client.name.' });
    }

    // Ensure document number follows IN-YYYYMMDD-HHmmss-TN; generate if missing or invalid
    const genDocNumber = () => {
      const d = new Date();
      const pad = (n: number) => String(n).padStart(2, '0');
      const yyyy = d.getFullYear();
      const mm = pad(d.getMonth() + 1);
      const dd = pad(d.getDate());
      const hh = pad(d.getHours());
      const mi = pad(d.getMinutes());
      const ss = pad(d.getSeconds());
      return `IN-${yyyy}${mm}${dd}-${hh}${mi}${ss}-TN`;
    };
    const validRe = /^IN-\d{8}-\d{6}-TN$/i;
    if (!invoice.invoiceNumber || !validRe.test(invoice.invoiceNumber)) {
      invoice.invoiceNumber = genDocNumber();
    } else {
      // Normalize suffix to uppercase 'TN'
      invoice.invoiceNumber = String(invoice.invoiceNumber).replace(/-tn$/i, '-TN');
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

    generateInvoicePdf(res, invoice);
  } catch (err) {
    next(err);
  }
});

// Error handler
app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  res.status(500).json({ error: 'Internal Server Error' });
});

app.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});
