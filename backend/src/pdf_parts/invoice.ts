import type { Response } from 'express';
import { Invoice } from '@m-decorator/shared';
import {
  startDoc,
  resolveFonts,
  border,
  header,
  getHeading,
  formatCurrencyPdf,
  buildPdfFilename,
  footer,
  PAGE_BOTTOM_RESERVE,
  getHeaderHeight,
} from './utils.js';

export function renderInvoice(res: Response, invoice: Invoice) {
  const filename = buildPdfFilename(invoice);
  const doc = startDoc(res, filename, invoice);
  const pageWidth = (doc as any).page.width as number;
  const pageHeight = (doc as any).page.height as number;
  const fonts = resolveFonts(doc);

  border(doc);
  header(doc, fonts, getHeading(invoice.docType), invoice);

  const contentX = 30;
  const tableW = pageWidth - 60;
  const gap = 16;
  const infoCardW = Math.floor((tableW - gap) / 2);
  const infoCardH = 120;
  const infoCardY = 20 + getHeaderHeight(invoice.docType) + 16;

  // Build "Bill to" (client) lines
  const billToLines: string[] = [];
  {
    const titleText = invoice.client?.title ? `${invoice.client.title}. ` : '';
    const displayName = `${titleText}${invoice.client?.name || ''}`;
    if (displayName.trim()) {
      billToLines.push(displayName.trim());
    }
    if (invoice.client?.address) billToLines.push(invoice.client.address);
    if (invoice.client?.phone) billToLines.push(`Phone: ${invoice.client.phone}`);
    if (invoice.client?.email) billToLines.push(`Email: ${invoice.client.email}`);
  }

  // Only draw Bill to card if there is client information
  if (billToLines.length > 0) {
    // Draw Bill to card
    doc.save();
    doc.roundedRect(contentX, infoCardY, infoCardW, infoCardH, 10).fill('#ffffff');
    doc.lineWidth(1).strokeColor('#f3d5e6').roundedRect(contentX, infoCardY, infoCardW, infoCardH, 10).stroke();
    doc
      .fillColor('#7a234b')
      .font(fonts.fontRegular)
      .fontSize(11)
      .text('Bill to', contentX + 12, infoCardY + 10);
    doc
      .fillColor('#111827')
      .font(fonts.fontBold)
      .fontSize(12)
      .text(billToLines[0] || '-', contentX + 12, infoCardY + 28, { width: infoCardW - 24 });
    doc.fillColor('#374151').font(fonts.fontRegular).fontSize(10);
    for (let i = 1; i < billToLines.length; i++) {
      doc.text(billToLines[i], contentX + 12, doc.y + 2, { width: infoCardW - 24 });
    }
    doc.restore();
  }

  // Build "From" (company) lines
  const fromLines: string[] = [];
  fromLines.push(invoice.company?.name || '-');
  if (invoice.company?.address) fromLines.push(invoice.company.address);
  if (invoice.company?.phone) fromLines.push(`Phone: ${invoice.company.phone}`);
  if (invoice.company?.email) fromLines.push(`Email: ${invoice.company.email}`);

  // Draw From card - position it based on whether Bill to card exists
  const fromCardX = billToLines.length > 0 ? contentX + infoCardW + gap : contentX;
  doc.save();
  doc.roundedRect(fromCardX, infoCardY, infoCardW, infoCardH, 10).fill('#ffffff');
  doc.lineWidth(1).strokeColor('#f3d5e6').roundedRect(fromCardX, infoCardY, infoCardW, infoCardH, 10).stroke();
  doc
    .fillColor('#7a234b')
    .font(fonts.fontRegular)
    .fontSize(11)
    .text('From', fromCardX + 12, infoCardY + 10);
  doc
    .fillColor('#111827')
    .font(fonts.fontBold)
    .fontSize(12)
    .text(fromLines[0] || '-', fromCardX + 12, infoCardY + 28, { width: infoCardW - 24 });
  doc.fillColor('#374151').font(fonts.fontRegular).fontSize(10);
  for (let i = 1; i < fromLines.length; i++) {
    doc.text(fromLines[i], fromCardX + 12, doc.y + 2, { width: infoCardW - 24 });
  }
  doc.restore();

  const headerY = infoCardY + infoCardH + 16;
  const cols = [
    contentX,
    contentX + Math.floor(tableW * 0.58),
    contentX + Math.floor(tableW * 0.75),
    contentX + Math.floor(tableW * 0.88),
    contentX + tableW,
  ];
  doc.save();
  doc.roundedRect(contentX, headerY, tableW, 24, 6).fill('#fff6fb');
  doc.fillColor('#7a234b').font(fonts.fontBold).fontSize(11);
  doc.text('Description', cols[0] + 8, headerY + 6, { width: cols[1] - cols[0] - 12 });
  doc.text('Qty', cols[1], headerY + 6, { width: cols[2] - cols[1] - 12, align: 'right' });
  doc.text('Unit Price', cols[2], headerY + 6, { width: cols[3] - cols[2] - 12, align: 'right' });
  doc.text('Amount', cols[3], headerY + 6, { width: cols[4] - cols[3] - 12, align: 'right' });
  doc.restore();

  let y = headerY + 30;
  let zebra = false;
  let subtotal = 0;

  let visibleSubtotal = 0;
  let fullSubtotal = 0;
  for (const item of invoice.items || []) {
    const amt = (item.quantity || 0) * (item.unitPrice || 0);
    fullSubtotal += amt;
    if (!item.hideAmount) visibleSubtotal += amt;
  }
  let hiddenAmountText = '';
  const totalForHidden = invoice.useCustomTotal ? (invoice.customTotal ?? 0) : fullSubtotal;
  const hidA = totalForHidden - visibleSubtotal;
  if (hidA !== 0) hiddenAmountText = formatCurrencyPdf(hidA, fonts.fontRegular);

  let currentHiddenStartY: number | null = null;
  let currentHiddenEndY: number | null = null;
  let hiddenAmountPrinted = false;

  const flushHiddenBlock = () => {
    if (currentHiddenStartY !== null && currentHiddenEndY !== null) {
      const bracketX = cols[3] + 8;
      const rightMargin = cols[4];
      const startY = currentHiddenStartY;
      const endY = currentHiddenEndY;

      doc.lineWidth(1.5).strokeColor('#7a234b');
      doc.moveTo(bracketX - 4, startY).lineTo(bracketX, startY).stroke();
      doc.moveTo(bracketX, startY).lineTo(bracketX, endY).stroke();
      doc.moveTo(bracketX - 4, endY).lineTo(bracketX, endY).stroke();

      if (!hiddenAmountPrinted && hiddenAmountText) {
        const midY = (startY + endY) / 2;
        doc.fillColor('#7a234b').font(fonts.fontRegular).fontSize(10);
        doc.text(hiddenAmountText, bracketX + 4, midY - 5, { width: rightMargin - bracketX - 4, align: 'right' });
        hiddenAmountPrinted = true;
      }
      currentHiddenStartY = null;
      currentHiddenEndY = null;
    }
  };
  for (const item of invoice.items || []) {
    const desc = (item.description || (item.showHyphen ? '-' : '')).trim();
    const descWidth = cols[1] - cols[0] - 12;
    doc.font(fonts.fontRegular).fontSize(10);
    const descH = desc ? doc.heightOfString(desc, { width: descWidth }) : 12;
    const rowH = Math.max(20, Math.ceil(descH) + 6);

    if (y + rowH > pageHeight - PAGE_BOTTOM_RESERVE) {
      flushHiddenBlock();
      doc.addPage();
      border(doc);
      y = 50;
    }
    const amount = (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0);
    subtotal += amount;

    if (zebra) {
      doc.save();
      doc.rect(contentX, y - 4, tableW, rowH).fill('#fffaff');
      doc.restore();
    }
    zebra = !zebra;

    const isHidden = !!item.hideAmount;
    if (isHidden) {
      if (currentHiddenStartY === null) currentHiddenStartY = y;
      currentHiddenEndY = y + rowH - 4;
    } else {
      flushHiddenBlock();
    }

    doc.fillColor('#111827').font(fonts.fontRegular).fontSize(10);
    doc.text(desc, cols[0] + 8, y, { width: descWidth });
    
    const qtyText = (item.quantity === null || item.quantity === '' || item.quantity === undefined) ? (item.showHyphen ? '-' : '') : String(item.quantity);
    doc.text(qtyText, cols[1], y, { width: cols[2] - cols[1] - 12, align: 'right' });
    
    if (!isHidden) {
      const priceText = (item.unitPrice === null || item.unitPrice === '' || item.unitPrice === undefined) ? (item.showHyphen ? '-' : '') : formatCurrencyPdf(Number(item.unitPrice), fonts.fontRegular);
      doc.text(priceText, cols[2], y, {
        width: cols[3] - cols[2] - 12,
        align: 'right',
      });
      const amtVal = (item.quantity !== null && item.quantity !== '' && item.unitPrice !== null && item.unitPrice !== '') ? (Number(item.quantity) * Number(item.unitPrice)) : null;
      const amountText = amtVal === null ? (item.showHyphen ? '-' : '') : formatCurrencyPdf(amtVal, fonts.fontRegular);
      doc.text(amountText, cols[3], y, {
        width: cols[4] - cols[3] - 12,
        align: 'right',
      });
    }

    y += rowH;
  }

  flushHiddenBlock();

  let taxRate = invoice.taxRate ?? 0;
  let tax = subtotal * taxRate;
  let total = subtotal + tax;

  if (invoice.useCustomTotal) {
    taxRate = 0;
    tax = 0;
    total = invoice.customTotal ?? 0;
  }

  const cardW = 240;
  let cardH = 40;
  if (taxRate > 0) cardH += 26;

  if (y + 12 + cardH > pageHeight - PAGE_BOTTOM_RESERVE) {
    doc.addPage();
    border(doc);
    y = 50;
  }

  const cardX = contentX + tableW - cardW;
  const cardY = y + 12;
  doc.save();
  doc.roundedRect(cardX, cardY, cardW, cardH, 10).fill('#ffffff');
  doc.lineWidth(1).strokeColor('#f3d5e6').roundedRect(cardX, cardY, cardW, cardH, 10).stroke();
  let cy = cardY + 12;

  if (taxRate > 0) {
    doc
      .fillColor('#6b7280')
      .font(fonts.fontRegular)
      .fontSize(9)
      .text('Tax', cardX + 12, cy);
    doc
      .fillColor('#111827')
      .font(fonts.fontBold)
      .fontSize(11)
      .text(formatCurrencyPdf(tax, fonts.fontRegular), cardX + 12, cy, { width: cardW - 24, align: 'right' });
    cy += 24;
  }
  doc
    .fillColor('#6b7280')
    .font(fonts.fontRegular)
    .fontSize(9)
    .text('Total', cardX + 12, cy);
  doc
    .fillColor('#111827')
    .font(fonts.fontBold)
    .fontSize(12)
    .text(formatCurrencyPdf(total, fonts.fontRegular), cardX + 12, cy, { width: cardW - 24, align: 'right' });
  doc.restore();

  footer(doc, invoice);
  doc.end();
}
