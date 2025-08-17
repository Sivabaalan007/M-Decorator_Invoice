import { generateInvoicePdf } from '../../src/pdf.js';
import type { Invoice } from '../../src/types.js';
import { PassThrough } from 'stream';

// We will return a base64-encoded PDF. Netlify Functions require base64 for binary.
// However, our PDF generator streams to an Express-like response. We'll collect chunks.

function toInvoice(obj: any): Invoice {
  return obj as Invoice;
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
    const invoice = toInvoice(payload);

    // Minimal validation similar to Express route
    if (!invoice?.invoiceDate || !invoice?.company?.name || !invoice?.client?.name) {
      return {
        statusCode: 400,
        headers: { 'Access-Control-Allow-Origin': '*' },
        body: JSON.stringify({ error: 'Invalid payload. Required: invoiceDate, company.name, client.name.' }),
      };
    }

    // Generate PDF by piping into a buffer collector that mimics Express response
    let statusCode = 200;
    const headers: Record<string, string> = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Expose-Headers': 'Content-Disposition',
      'Content-Type': 'application/pdf',
    };
    const chunks: Buffer[] = [];
    const stream = new PassThrough();
    // Allow startDoc() to set headers on this stream
    (stream as any).setHeader = (k: string, v: string) => { headers[k] = v; };
    // Collect PDF bytes
    stream.on('data', (chunk) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)));
    const done = new Promise<void>((resolve, reject) => {
      stream.on('end', () => resolve());
      stream.on('finish', () => resolve());
      stream.on('error', reject);
    });

    generateInvoicePdf(stream as any, invoice);
    await done;

    const body = Buffer.concat(chunks).toString('base64');
    return { statusCode, headers: { ...headers, 'Content-Disposition': headers['Content-Disposition'] || 'inline; filename="invoice.pdf"' }, body, isBase64Encoded: true };
  } catch (err: any) {
    console.error('[netlify/generate-pdf] error:', err);
    return { statusCode: 500, headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ error: 'Internal Server Error' }) };
  }
};
