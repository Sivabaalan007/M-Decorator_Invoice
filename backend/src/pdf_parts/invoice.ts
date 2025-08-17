import type { Response } from 'express';
import { Invoice } from '../types.js';
import { startDoc, resolveFonts, border, header, getHeading, formatCurrencyPdf, buildPdfFilename, footer, PAGE_BOTTOM_RESERVE, getHeaderHeight } from './utils.js';

export function renderInvoice(res: Response, invoice: Invoice) {
  const filename = buildPdfFilename(invoice);
  const doc = startDoc(res, filename);
  const pageWidth = (doc as any).page.width as number;
  const pageHeight = (doc as any).page.height as number;
  const fonts = resolveFonts(doc);

  border(doc);
  header(doc, fonts, getHeading(invoice.docType), invoice);

  const contentX = 30; const tableW = pageWidth - 60;
  const cols = [contentX, contentX + Math.floor(tableW * 0.58), contentX + Math.floor(tableW * 0.75), contentX + Math.floor(tableW * 0.88), contentX + tableW];

  const headerY = 20 + getHeaderHeight(invoice.docType) + 16 + 120 + 16; // roughly below cards; simplified for separate template
  doc.save();
  doc.roundedRect(contentX, headerY, tableW, 24, 6).fill('#fff6fb');
  doc.fillColor('#7a234b').font(fonts.fontBold).fontSize(11);
  doc.text('Description', cols[0] + 8, headerY + 6, { width: cols[1] - cols[0] - 12 });
  doc.text('Qty', cols[1], headerY + 6, { width: cols[2] - cols[1] - 12, align: 'right' });
  doc.text('Unit Price', cols[2], headerY + 6, { width: cols[3] - cols[2] - 12, align: 'right' });
  doc.text('Amount', cols[3], headerY + 6, { width: cols[4] - cols[3] - 12, align: 'right' });
  doc.restore();

  let y = headerY + 30; let zebra = false; let subtotal = 0;
  for (const item of invoice.items || []) {
    // If the next row would exceed the page, advance before drawing
  if (y + 20 > pageHeight - PAGE_BOTTOM_RESERVE) { doc.addPage(); y = 50; }
    const amount = (item.quantity || 0) * (item.unitPrice || 0);
    subtotal += amount;

    if (zebra) { doc.save(); doc.rect(contentX, y - 4, tableW, 20).fill('#fffaff'); doc.restore(); }
    zebra = !zebra;

    doc.fillColor('#111827').font(fonts.fontRegular).fontSize(10);
    doc.text(item.description || '-', cols[0] + 8, y, { width: cols[1] - cols[0] - 12 });
    doc.text(String(item.quantity ?? 0), cols[1], y, { width: cols[2] - cols[1] - 12, align: 'right' });
    doc.text(formatCurrencyPdf(item.unitPrice ?? 0, fonts.fontRegular), cols[2], y, { width: cols[3] - cols[2] - 12, align: 'right' });
    doc.text(formatCurrencyPdf(amount, fonts.fontRegular), cols[3], y, { width: cols[4] - cols[3] - 12, align: 'right' });

  y += 20;
  }

  const taxRate = invoice.taxRate ?? 0;
  const tax = subtotal * taxRate;
  const total = subtotal + tax;

  const cardW = 240; const cardH = 90; const cardX = contentX + tableW - cardW; const cardY = y + 12;
  doc.save();
  doc.roundedRect(cardX, cardY, cardW, cardH, 10).fill('#ffffff');
  doc.lineWidth(1).strokeColor('#f3d5e6').roundedRect(cardX, cardY, cardW, cardH, 10).stroke();
  doc.fillColor('#6b7280').font(fonts.fontRegular).fontSize(9).text('Subtotal', cardX + 12, cardY + 12);
  doc.fillColor('#111827').font(fonts.fontBold).fontSize(11).text(formatCurrencyPdf(subtotal, fonts.fontRegular), cardX + 12, cardY + 12, { width: cardW - 24, align: 'right' });
  doc.fillColor('#6b7280').font(fonts.fontRegular).fontSize(9).text('Tax', cardX + 12, cardY + 36);
  doc.fillColor('#111827').font(fonts.fontBold).fontSize(11).text(formatCurrencyPdf(tax, fonts.fontRegular), cardX + 12, cardY + 36, { width: cardW - 24, align: 'right' });
  doc.fillColor('#6b7280').font(fonts.fontRegular).fontSize(9).text('Total', cardX + 12, cardY + 60);
  doc.fillColor('#111827').font(fonts.fontBold).fontSize(12).text(formatCurrencyPdf(total, fonts.fontRegular), cardX + 12, cardY + 60, { width: cardW - 24, align: 'right' });
  doc.restore();

  footer(doc, invoice);
  doc.end();
}
