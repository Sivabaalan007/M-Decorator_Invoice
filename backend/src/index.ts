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
  parseInvoiceBody,
  validateInvoicePayload,
  saveInvoiceToFirestore,
  listInvoicesForUser,
  deleteInvoiceForUser,
  migrateLegacyInvoicesForUser,
  renderPdfToBuffer,
} from './firebaseAdmin.js';
import { buildSwaggerDefinition } from './swagger.js';
import { renderSwaggerPage } from './swaggerTheme.js';

interface AuthenticatedRequest extends Request {
  user?: DecodedIdToken | null;
}

const app = express();
const rawPort = process.env.PORT ? Number(process.env.PORT) : 5000;
const PORT = Number.isInteger(rawPort) && rawPort >= 0 && rawPort < 65536 ? rawPort : 5000;

initFirebaseAdmin();
const REQUIRE_AUTH = isAuthRequired();

const allowedOrigins = process.env.FRONTEND_URL
  ? process.env.FRONTEND_URL.split(',').map((s) => s.trim()).filter(Boolean)
  : '*';

app.use(compression());
app.use(
  cors({
    origin: allowedOrigins,
    exposedHeaders: ['Content-Disposition'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);
app.use(express.json({ limit: '2mb' }));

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
    spec: swaggerSpec,
    swaggerCssHref: '/api-docs/swagger-ui.css',
    swaggerBundleSrc: '/api-docs/swagger-ui-bundle.js',
    requireAuth: REQUIRE_AUTH,
    version: '1.0.0',
  });
  app.use('/api-docs', swaggerUi.serve);
  app.get(['/api-docs', '/api-docs/'], (_req: Request, res: Response) => {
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

app.get('/api/invoices', verifyBearerToken, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const user = req.user;
    if (!user) {
      return res.json([]);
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
});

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

app.post('/api/invoices/migrate', verifyBearerToken, handleMigrateInvoices);

app.post('/api/invoices', verifyBearerToken, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  if (req.query.action === 'migrate') {
    return handleMigrateInvoices(req, res, next);
  }
  try {
    let invoice: Invoice;
    try {
      ({ invoice } = parseInvoiceBody(req.body));
    } catch {
      return res.status(400).json({ error: 'Failed to decode payload' });
    }

    const validationError = validateInvoicePayload(invoice);
    if (validationError) {
      return res.status(400).json({ error: validationError });
    }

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

app.delete('/api/invoices/:id', verifyBearerToken, handleDeleteInvoice);
app.delete('/api/invoices', verifyBearerToken, handleDeleteInvoice);

app.post('/api/generate-pdf', verifyBearerToken, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    let invoice: Invoice;
    let skipSave = false;
    try {
      ({ invoice, skipSave } = parseInvoiceBody(req.body));
    } catch {
      return res.status(400).json({ error: 'Failed to decode payload' });
    }

    const validationError = validateInvoicePayload(invoice);
    if (validationError) {
      return res.status(400).json({ error: validationError });
    }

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
});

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
