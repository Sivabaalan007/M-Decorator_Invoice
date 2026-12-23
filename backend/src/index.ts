import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import compression from 'compression';
import cors from 'cors';
import type { DecodedIdToken } from 'firebase-admin/auth';
import swaggerUi from 'swagger-ui-express';
import swaggerJSDoc from 'swagger-jsdoc';
import type { Invoice } from '@m-decorator/shared';
import {
  initFirebaseAdmin,
  isAuthRequired,
  verifyBearerHeader,
  sanitizeInvoiceNumber,
  parseAndValidateInvoiceBody,
  saveInvoiceToFirestore,
  listInvoicesForUser,
  deleteInvoiceForUser,
  migrateLegacyInvoicesForUser,
  renderPdfToBuffer,
} from './firebaseAdmin.js';
import { buildSwaggerDefinition } from './swagger.js';
import { renderSwaggerPage, SWAGGER_INIT_JS } from './swaggerTheme.js';
import {
  SECURITY_RESPONSE_HEADERS,
  checkRateLimit,
  extractClientIp,
  isOriginAllowed,
} from './security.js';

interface AuthenticatedRequest extends Request {
  user?: DecodedIdToken | null;
}

const app = express();
app.disable('x-powered-by');
const rawPort = process.env.PORT ? Number(process.env.PORT) : 5000;
const PORT = Number.isInteger(rawPort) && rawPort >= 0 && rawPort < 65536 ? rawPort : 5000;

initFirebaseAdmin();
const REQUIRE_AUTH = isAuthRequired();

app.use((req: Request, res: Response, next: NextFunction) => {
  for (const [k, v] of Object.entries(SECURITY_RESPONSE_HEADERS)) {
    res.setHeader(k, v);
  }
  const proto = req.headers['x-forwarded-proto'];
  if (process.env.NODE_ENV === 'production' && (req.secure || proto === 'https')) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  return next();
});

app.use(compression());
app.use(
  cors({
    origin(origin, callback) {
      if (isOriginAllowed(origin)) {
        callback(null, true);
      } else {
        callback(null, false);
      }
    },
    exposedHeaders: ['Content-Disposition'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
  })
);
app.use(express.json({ limit: '1mb' }));

function createRateLimiter(bucket: string, limit: number, windowMs: number) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const identity = req.user?.uid
      ? `uid:${req.user.uid}`
      : `ip:${extractClientIp(req.headers as Record<string, string | string[] | undefined>, req.ip)}`;
    const decision = checkRateLimit(`${bucket}:${identity}`, limit, windowMs);
    res.setHeader('RateLimit-Limit', String(decision.limit));
    res.setHeader('RateLimit-Remaining', String(decision.remaining));
    if (!decision.allowed) {
      res.setHeader('Retry-After', String(decision.retryAfterSeconds));
      return res.status(429).json({ error: 'Too many requests. Please try again shortly.' });
    }
    return next();
  };
}

const preAuthIpLimit = createRateLimiter('preauth', 120, 60_000);
const invoicesRateLimit = createRateLimiter('invoices', 60, 60_000);
const migrateRateLimit = createRateLimiter('migrate', 5, 60_000);
const pdfRateLimit = createRateLimiter('pdf', 30, 60_000);

async function verifyBearerToken(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const result = await verifyBearerHeader(req.headers.authorization, REQUIRE_AUTH);
  if (!result.ok) {
    return res.status(result.status).json({ error: result.error });
  }
  req.user = result.user;
  return next();
}

const enableSwagger =
  process.env.NODE_ENV !== 'production' || String(process.env.ENABLE_SWAGGER || '').toLowerCase() === 'true';

if (enableSwagger) {
  const swaggerSpec = swaggerJSDoc({
    definition: buildSwaggerDefinition(REQUIRE_AUTH) as swaggerJSDoc.OAS3Definition,
    apis: [],
  }) as Record<string, unknown>;
  const swaggerHtml = renderSwaggerPage({
    specUrl: '/api-docs.json',
    healthUrl: '/health',
    swaggerCssHref: '/api-docs/swagger-ui.css',
    swaggerBundleSrc: '/api-docs/swagger-ui-bundle.js',
    initScriptSrc: '/api-docs/swagger-init.js',
    requireAuth: REQUIRE_AUTH,
    version: '1.0.0',
  });
  const setSwaggerHeaders = (_req: Request, res: Response, next: NextFunction) => {
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'; frame-ancestors 'none'"
    );
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    return next();
  };
  app.use('/api-docs', setSwaggerHeaders, swaggerUi.serve);
  app.get('/api-docs/swagger-init.js', setSwaggerHeaders, (_req: Request, res: Response) => {
    res.type('application/javascript').send(SWAGGER_INIT_JS);
  });
  app.get(['/api-docs', '/api-docs/'], setSwaggerHeaders, (_req: Request, res: Response) => {
    res.type('html').send(swaggerHtml);
  });
  app.get('/api-docs.json', (_req: Request, res: Response) => {
    res.json(swaggerSpec);
  });
  app.get('/', (_req: Request, res: Response) => {
    res.redirect('/api-docs');
  });
} else {
  app.get('/', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'm-decorator-invoice-api' });
  });
}

app.get('/health', (_req: Request, res: Response) => {
  res.json({ ok: true, uptime: process.uptime() });
});

app.get(
  '/api/invoices',
  preAuthIpLimit,
  verifyBearerToken,
  invoicesRateLimit,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const user = req.user;
      if (!user) {
        return res.status(401).json({ error: 'Authentication required to list invoices.' });
      }
      const invoices = await listInvoicesForUser(
        user.uid,
        500,
        user.email || null,
        Boolean(user.email_verified)
      );
      return res.json(invoices);
    } catch (err) {
      console.error('Failed to list invoices:', (err as Error).message);
      return next(err);
    }
  }
);

async function handleMigrateInvoices(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const user = req.user;
    if (!user) {
      return res.status(401).json({ error: 'Authentication required to organize database.' });
    }
    const result = await migrateLegacyInvoicesForUser(
      user.uid,
      user.email || user.name || 'Anonymous',
      user.email || null,
      Boolean(user.email_verified)
    );
    return res.json({ ok: true, ...result });
  } catch (err) {
    console.error('Failed to migrate legacy invoices:', (err as Error).message);
    return next(err);
  }
}

app.post(
  '/api/invoices/migrate',
  preAuthIpLimit,
  verifyBearerToken,
  migrateRateLimit,
  handleMigrateInvoices
);

app.post(
  '/api/invoices',
  preAuthIpLimit,
  verifyBearerToken,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (req.query.action === 'migrate') {
      return migrateRateLimit(req, res, () => handleMigrateInvoices(req, res, next));
    }
    return invoicesRateLimit(req, res, async () => {
      try {
        const parsed = parseAndValidateInvoiceBody(req.body);
        if (!parsed.ok) {
          return res.status(400).json({ error: parsed.error });
        }
        const invoice: Invoice = parsed.invoice;
        invoice.invoiceNumber = sanitizeInvoiceNumber(invoice.invoiceNumber);

        const user = req.user;
        if (!user) {
          return res.status(401).json({ error: 'Authentication required to save invoices.' });
        }

        const docId = await saveInvoiceToFirestore(
          user.uid,
          user.email || user.name || 'Anonymous',
          invoice,
          user.email || null,
          user.name || null
        );
        return res.json({ ok: true, id: docId, invoiceNumber: invoice.invoiceNumber });
      } catch (err) {
        console.error('Failed to save invoice:', (err as Error).message);
        return next(err);
      }
    });
  }
);

async function handleDeleteInvoice(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const user = req.user;
    if (!user) {
      return res.status(401).json({ error: 'Authentication required to delete invoices.' });
    }

    const rawId = req.params.id ?? req.query.id ?? (req.body as { id?: unknown } | undefined)?.id;
    const docId = typeof rawId === 'string' ? rawId.trim() : '';
    if (!docId || docId.includes('/')) {
      return res.status(400).json({ error: 'Valid document id is required.' });
    }

    const outcome = await deleteInvoiceForUser(
      user.uid,
      docId,
      user.email || null,
      Boolean(user.email_verified)
    );
    if (outcome.forbidden) {
      return res.status(403).json({ error: 'You do not have permission to delete this document.' });
    }
    if (!outcome.deleted) {
      return res.status(404).json({ error: 'Document not found.' });
    }
    return res.json({ ok: true, id: docId });
  } catch (err) {
    console.error('Failed to delete invoice:', (err as Error).message);
    return next(err);
  }
}

app.delete('/api/invoices/:id', preAuthIpLimit, verifyBearerToken, invoicesRateLimit, handleDeleteInvoice);
app.delete('/api/invoices', preAuthIpLimit, verifyBearerToken, invoicesRateLimit, handleDeleteInvoice);

app.post(
  '/api/generate-pdf',
  preAuthIpLimit,
  verifyBearerToken,
  pdfRateLimit,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const parsed = parseAndValidateInvoiceBody(req.body);
      if (!parsed.ok) {
        return res.status(400).json({ error: parsed.error });
      }
      const { invoice, skipSave } = parsed;
      invoice.invoiceNumber = sanitizeInvoiceNumber(invoice.invoiceNumber);

      const user = req.user;
      if (user && !skipSave) {
        // Save asynchronously so PDF generation is never delayed, while logging unexpected failures.
        void saveInvoiceToFirestore(
          user.uid,
          user.email || user.name || 'Anonymous',
          invoice,
          user.email || null,
          user.name || null
        ).catch((dbErr) => {
          console.error('Background Firestore invoice save failed:', (dbErr as Error).message);
        });
      }

      const { buffer, filename } = await renderPdfToBuffer(invoice);
      return res.json({
        ok: true,
        key: invoice.invoiceNumber,
        username: user?.email || user?.name || 'Guest',
        time: new Date().toISOString(),
        filename,
        data: buffer.toString('base64'),
      });
    } catch (err) {
      return next(err);
    }
  }
);

// Error handler
app.use((_err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (!res.headersSent) {
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

const server = app.listen(PORT, () => {
  console.log(`Backend listening on port ${PORT}`);
});

server.on('error', (err: NodeJS.ErrnoException) => {
  if (err.code === 'EADDRINUSE') {
    console.error(
      `Port ${PORT} is already in use. Stop the other backend instance, then restart this server.`
    );
  } else {
    console.error('Backend failed to start:', err);
  }
  process.exit(1);
});
