import { generateInvoicePdf } from '../src/pdf.js';
import { generateInvoicePdfModern } from '../src/pdf_modern.js';
import { generateInvoicePdfPremium } from '../src/pdf_premium.js';
import { isPremiumThemeId } from '../src/pdf_parts/premium/theme.js';
import type { Invoice } from '@m-decorator/shared';

function setCors(res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition');
}

function genDocNumber() {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const yyyy = d.getFullYear();
  const mm = pad(d.getMonth() + 1);
  const dd = pad(d.getDate());
  const hh = pad(d.getHours());
  const mi = pad(d.getMinutes());
  const ss = pad(d.getSeconds());
  return `IN-${yyyy}${mm}${dd}-${hh}${mi}${ss}-TN`;
}

export default async function handler(req: any, res: any) {
  setCors(res);
  if (req.method === 'OPTIONS') {
    return res.status(204).send('');
  }
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    return res.status(405).json({ error: 'Method Not Allowed' });
  }
  try {
    let invoice: Invoice;
    if (req.body?.encodedPayload) {
      try {
        const decoded = decodeURIComponent(Buffer.from(req.body.encodedPayload, 'base64').toString('utf8'));
        invoice = JSON.parse(decoded);
      } catch (e) {
        return res.status(400).json({ error: 'Failed to decode payload' });
      }
    } else {
      invoice = (req.body || {}) as Invoice;
    }

    if (!invoice?.invoiceDate || !invoice?.company?.name) {
      return res.status(400).json({ error: 'Invalid payload. Required: invoiceDate, company.name.' });
    }

    // Document number normalization
    const validRe = /^IN-\d{8}-\d{6}-TN$/i;
    if (!invoice.invoiceNumber || !validRe.test(invoice.invoiceNumber)) {
      invoice.invoiceNumber = genDocNumber();
    } else {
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

    // Stream PDF to response
    if (isPremiumThemeId(invoice.designStyle)) {
      await generateInvoicePdfPremium(res as any, invoice);
    } else if (invoice.designStyle === 'modern') {
      generateInvoicePdfModern(res as any, invoice);
    } else {
      generateInvoicePdf(res as any, invoice);
    }
  } catch (err: any) {
    if (!res.headersSent) {
      return res.status(500).json({ error: 'Internal Server Error' });
    }
  }
}
