import {
  initFirebaseAdmin,
  isAuthRequired,
  verifyBearerHeader,
  sanitizeInvoiceNumber,
  parseAndValidateInvoiceBody,
  saveInvoiceToFirestore,
  renderPdfToBuffer,
} from '../src/firebaseAdmin.js';
import {
  SECURITY_RESPONSE_HEADERS,
  buildCorsHeaders,
  checkRateLimit,
  extractClientIp,
} from '../src/security.js';

interface VercelRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
}

interface VercelResponse {
  setHeader(name: string, value: string): void;
  status(code: number): { send: (body: string) => void; json: (body: unknown) => void };
}

function applyHeaders(res: VercelResponse, origin: string | undefined) {
  for (const [k, v] of Object.entries(SECURITY_RESPONSE_HEADERS)) {
    res.setHeader(k, v);
  }
  const corsHeaders = buildCorsHeaders(origin, 'POST, OPTIONS', 'Content-Disposition');
  for (const [k, v] of Object.entries(corsHeaders)) {
    res.setHeader(k, v);
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const rawOrigin = req.headers.origin;
  const origin = Array.isArray(rawOrigin) ? rawOrigin[0] : rawOrigin;
  applyHeaders(res, origin);

  if (req.method === 'OPTIONS') {
    return res.status(204).send('');
  }
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    initFirebaseAdmin();
    const rawAuth = req.headers.authorization;
    const authHeader = Array.isArray(rawAuth) ? rawAuth[0] : rawAuth;
    const authResult = await verifyBearerHeader(authHeader, isAuthRequired());
    if (!authResult.ok) {
      return res.status(authResult.status).json({ error: authResult.error });
    }

    const identity = authResult.user?.uid
      ? `uid:${authResult.user.uid}`
      : `ip:${extractClientIp(req.headers)}`;
    const rateDecision = checkRateLimit(`vercel:pdf:${identity}`, 30, 60_000);
    res.setHeader('RateLimit-Limit', String(rateDecision.limit));
    res.setHeader('RateLimit-Remaining', String(rateDecision.remaining));
    if (!rateDecision.allowed) {
      res.setHeader('Retry-After', String(rateDecision.retryAfterSeconds));
      return res.status(429).json({ error: 'Too many requests. Please try again shortly.' });
    }

    const parsed = parseAndValidateInvoiceBody(req.body);
    if (!parsed.ok) {
      return res.status(400).json({ error: parsed.error });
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
        console.error('Vercel Firestore save failed:', (dbErr as Error).message);
      }
    }

    const { buffer, filename } = await renderPdfToBuffer(invoice);
    return res.status(200).json({
      ok: true,
      key: invoice.invoiceNumber,
      username: user?.email || user?.name || 'Guest',
      time: new Date().toISOString(),
      filename,
      data: buffer.toString('base64'),
    });
  } catch (err) {
    console.error('Vercel generate-pdf failed:', (err as Error).message);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
}
