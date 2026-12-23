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
} from '../src/firebaseAdmin.js';

interface VercelRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
}

interface VercelResponse {
  setHeader(name: string, value: string): void;
  status(code: number): { send: (body: string) => void; json: (body: unknown) => void };
}

function setCors(res: VercelResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition');
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  setCors(res);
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
    if ('error' in authResult) {
      return res.status(authResult.status).json({ error: authResult.error });
    }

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
