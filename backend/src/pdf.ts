import type { Response } from 'express';
import { Invoice } from '@m-decorator/shared';
import { renderReceipt } from './pdf_parts/receipt.js';
import { renderInvoice } from './pdf_parts/invoice.js';
import { renderQuote } from './pdf_parts/quote.js';

// Dispatcher – chooses a template per doc type
export function generateInvoicePdf(res: Response, invoice: Invoice) {
  const kind = (invoice.docType || 'invoice') as 'invoice' | 'quote' | 'receipt';
  if (kind === 'receipt') return renderReceipt(res, invoice);
  if (kind === 'quote') return renderQuote(res, invoice);
  return renderInvoice(res, invoice);
}
