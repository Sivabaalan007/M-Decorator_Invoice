import type { Response } from 'express';
import { Invoice } from '@m-decorator/shared';
import { renderPremiumDocument } from './pdf_parts/premium/render.js';
import { resolvePremiumTheme } from './pdf_parts/premium/theme.js';

// Mirrors the pdf.ts / pdf_modern.ts top-level entry convention. Unlike those two
// (synchronous, imperative renderers), this one is async because generating the
// WhatsApp QR code buffer must complete before PDFKit can draw it.
export async function generateInvoicePdfPremium(res: Response, invoice: Invoice): Promise<void> {
  const theme = resolvePremiumTheme(invoice.designStyle);
  return renderPremiumDocument(res, invoice, theme);
}
