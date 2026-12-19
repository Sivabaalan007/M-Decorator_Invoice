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

const PALETTE = {
  ink: '#18131A',
  muted: '#5C525A',
  accent: '#9E1C49',
  accentSoft: '#FBF2F5',
  rowAlt: '#FDF9FA',
  border: '#E8D8DF',
  white: '#FFFFFF',
  totalBg: '#23131A',
  totalText: '#FDF7F9',
  totalGold: '#F4D58D',
};

export function renderInvoice(res: Response, invoice: Invoice) {
  const filename = buildPdfFilename(invoice);
  const doc = startDoc(res, filename, invoice);
  const pageWidth = (doc as any).page.width as number;
  const pageHeight = (doc as any).page.height as number;
  const fonts = resolveFonts(doc);

  border(doc);
  header(doc, fonts, getHeading(invoice.docType), invoice);

  const contentX = 32;
  const tableW = pageWidth - 64;
  const gap = 16;
  const infoCardW = Math.floor((tableW - gap) / 2);
  const infoCardY = 24 + getHeaderHeight(invoice.docType) + 18;

  const billToLines: string[] = [];
  {
    const titleText = invoice.client?.title ? `${invoice.client.title}. ` : '';
    const displayName = `${titleText}${invoice.client?.name || ''}`.trim();
    if (displayName) billToLines.push(displayName);
    if (invoice.client?.address) billToLines.push(invoice.client.address);
    if (invoice.client?.phone) billToLines.push(`Phone: ${invoice.client.phone}`);
    if (invoice.client?.email) billToLines.push(`Email: ${invoice.client.email}`);
  }

  const fromLines: string[] = [invoice.company?.name || '-'];
  if (invoice.company?.address) fromLines.push(invoice.company.address);
  if (invoice.company?.phone) fromLines.push(`Phone: ${invoice.company.phone}`);
  if (invoice.company?.email) fromLines.push(`Email: ${invoice.company.email}`);

  const measureCard = (lines: string[]) => {
    if (!lines.length) return 0;
    doc.font(fonts.fontBold).fontSize(11);
    let h = doc.heightOfString(lines[0], { width: infoCardW - 28 });
    doc.font(fonts.fontRegular).fontSize(9.5);
    for (let i = 1; i < lines.length; i++) {
      h += 3 + doc.heightOfString(lines[i], { width: infoCardW - 28 });
    }
    return h;
  };
  const infoCardH = Math.max(88, 30 + Math.max(measureCard(billToLines), measureCard(fromLines)) + 16);

  const drawCard = (x: number, title: string, lines: string[]) => {
    doc.save();
    doc.roundedRect(x, infoCardY, infoCardW, infoCardH, 8).fill(PALETTE.white);
    doc.lineWidth(0.9).strokeColor(PALETTE.border).roundedRect(x, infoCardY, infoCardW, infoCardH, 8).stroke();
    doc.fillColor(PALETTE.accent).font(fonts.fontBold).fontSize(8.5).text(title.toUpperCase(), x + 14, infoCardY + 12, { characterSpacing: 1 });
    doc.fillColor(PALETTE.ink).font(fonts.fontBold).fontSize(11).text(lines[0] || '-', x + 14, infoCardY + 28, { width: infoCardW - 28 });
    doc.fillColor(PALETTE.muted).font(fonts.fontRegular).fontSize(9.5);
    for (let i = 1; i < lines.length; i++) {
      doc.text(lines[i], x + 14, doc.y + 3, { width: infoCardW - 28 });
    }
    doc.restore();
  };

  if (billToLines.length > 0) {
    drawCard(contentX, 'Bill To', billToLines);
    drawCard(contentX + infoCardW + gap, 'From', fromLines);
  } else {
    drawCard(contentX, 'From', fromLines);
  }

  const headerY = infoCardY + infoCardH + 20;
  // Balanced widths so INR amounts never crowd
  const cols = [
    contentX,
    contentX + Math.floor(tableW * 0.54),
    contentX + Math.floor(tableW * 0.65),
    contentX + Math.floor(tableW * 0.82),
    contentX + tableW,
  ];

  doc.save();
  doc.roundedRect(contentX, headerY, tableW, 24, 5).fill(PALETTE.accentSoft);
  doc.fillColor(PALETTE.accent).font(fonts.fontBold).fontSize(8.5);
  doc.text('DESCRIPTION', cols[0] + 10, headerY + 7, { width: cols[1] - cols[0] - 14, characterSpacing: 0.6 });
  doc.text('QTY', cols[1], headerY + 7, { width: cols[2] - cols[1] - 10, align: 'right', characterSpacing: 0.6 });
  doc.text('UNIT PRICE', cols[2], headerY + 7, { width: cols[3] - cols[2] - 10, align: 'right', characterSpacing: 0.6 });
  doc.text('AMOUNT', cols[3], headerY + 7, { width: cols[4] - cols[3] - 10, align: 'right', characterSpacing: 0.6 });
  doc.restore();

  let y = headerY + 26;
  let zebra = false;
  let subtotal = 0;

  let visibleSubtotal = 0;
  let fullSubtotal = 0;
  for (const item of invoice.items || []) {
    const amt = (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0);
    fullSubtotal += amt;
    if (!item.hideAmount) visibleSubtotal += amt;
  }
  let hiddenAmountText = '';
  const totalForHidden = invoice.useCustomTotal ? (Number(invoice.customTotal) || 0) : fullSubtotal;
  const hidA = totalForHidden - visibleSubtotal;
  if (hidA !== 0) hiddenAmountText = formatCurrencyPdf(hidA, fonts.fontRegular);

  let currentHiddenStartY: number | null = null;
  let currentHiddenEndY: number | null = null;
  let hiddenAmountPrinted = false;

  const flushHiddenBlock = () => {
    if (currentHiddenStartY !== null && currentHiddenEndY !== null) {
      const bracketX = cols[3] + 8;
      const rightMargin = cols[4] - 10;
      const startY = currentHiddenStartY;
      const endY = currentHiddenEndY;

      doc.lineWidth(1.25).strokeColor(PALETTE.accent);
      doc.moveTo(bracketX - 4, startY).lineTo(bracketX, startY).stroke();
      doc.moveTo(bracketX, startY).lineTo(bracketX, endY).stroke();
      doc.moveTo(bracketX - 4, endY).lineTo(bracketX, endY).stroke();

      if (!hiddenAmountPrinted && hiddenAmountText) {
        const midY = (startY + endY) / 2;
        doc.fillColor(PALETTE.accent).font(fonts.fontBold).fontSize(9.5);
        doc.text(hiddenAmountText, bracketX + 4, midY - 5, { width: rightMargin - bracketX - 4, align: 'right' });
        hiddenAmountPrinted = true;
      }
      currentHiddenStartY = null;
      currentHiddenEndY = null;
    }
  };

  for (const item of invoice.items || []) {
    const desc = (item.description || (item.showHyphen ? '-' : '')).trim();
    const descWidth = cols[1] - cols[0] - 16;
    doc.font(fonts.fontRegular).fontSize(9.5);
    const descH = desc ? doc.heightOfString(desc, { width: descWidth }) : 12;
    const rowH = Math.max(24, Math.ceil(descH) + 12);

    if (y + rowH > pageHeight - PAGE_BOTTOM_RESERVE) {
      flushHiddenBlock();
      doc.addPage();
      border(doc);
      y = 40;
    }
    const amount = (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0);
    subtotal += amount;

    if (zebra) {
      doc.save();
      doc.rect(contentX, y, tableW, rowH).fill(PALETTE.rowAlt);
      doc.restore();
    }
    zebra = !zebra;

    const isHidden = !!item.hideAmount;
    if (isHidden) {
      if (currentHiddenStartY === null) currentHiddenStartY = y + 4;
      currentHiddenEndY = y + rowH - 4;
    } else {
      flushHiddenBlock();
    }

    doc.fillColor(PALETTE.ink).font(fonts.fontRegular).fontSize(9.5);
    doc.text(desc, cols[0] + 10, y + 6, { width: descWidth });

    const qtyText =
      item.quantity === null || item.quantity === '' || item.quantity === undefined
        ? item.showHyphen
          ? '-'
          : ''
        : String(item.quantity);
    doc.fillColor(PALETTE.muted).text(qtyText, cols[1], y + 6, { width: cols[2] - cols[1] - 10, align: 'right' });

    if (!isHidden) {
      const priceText =
        item.unitPrice === null || item.unitPrice === '' || item.unitPrice === undefined
          ? item.showHyphen
            ? '-'
            : ''
          : formatCurrencyPdf(Number(item.unitPrice), fonts.fontRegular);
      doc.fillColor(PALETTE.muted).text(priceText, cols[2], y + 6, { width: cols[3] - cols[2] - 10, align: 'right' });

      const amtVal =
        item.quantity !== null && item.quantity !== '' && item.unitPrice !== null && item.unitPrice !== ''
          ? Number(item.quantity) * Number(item.unitPrice)
          : null;
      const amountText = amtVal === null ? (item.showHyphen ? '-' : '') : formatCurrencyPdf(amtVal, fonts.fontRegular);
      doc.fillColor(PALETTE.ink).font(fonts.fontBold).text(amountText, cols[3], y + 6, {
        width: cols[4] - cols[3] - 10,
        align: 'right',
      });
    }

    y += rowH;
    doc.save();
    doc.lineWidth(0.5).strokeColor(PALETTE.border).moveTo(contentX, y).lineTo(contentX + tableW, y).stroke();
    doc.restore();
  }

  flushHiddenBlock();

  let taxRate = Number(invoice.taxRate) || 0;
  let tax = subtotal * taxRate;
  let total = subtotal + tax;

  if (invoice.useCustomTotal) {
    taxRate = 0;
    tax = 0;
    total = Number(invoice.customTotal) || 0;
  }

  const cardW = 250;
  const subRowsH = taxRate > 0 ? 48 : 0;
  const grandH = 44;
  const totalCardH = subRowsH + grandH;

  if (y + 18 + totalCardH > pageHeight - PAGE_BOTTOM_RESERVE) {
    doc.addPage();
    border(doc);
    y = 40;
  }

  const cardX = contentX + tableW - cardW;
  const cardY = y + 18;
  doc.save();
  doc.roundedRect(cardX, cardY, cardW, totalCardH, 8).fill(PALETTE.white);
  doc.lineWidth(0.9).strokeColor(PALETTE.border).roundedRect(cardX, cardY, cardW, totalCardH, 8).stroke();

  let cy = cardY;
  if (taxRate > 0) {
    doc.fillColor(PALETTE.muted).font(fonts.fontRegular).fontSize(9).text('Subtotal', cardX + 14, cy + 10);
    doc.fillColor(PALETTE.ink).font(fonts.fontBold).fontSize(9.5).text(formatCurrencyPdf(subtotal, fonts.fontRegular), cardX + 14, cy + 10, {
      width: cardW - 28,
      align: 'right',
    });
    doc.fillColor(PALETTE.muted).font(fonts.fontRegular).fontSize(9).text(`Tax (${(taxRate * 100).toFixed(2)}%)`, cardX + 14, cy + 28);
    doc.fillColor(PALETTE.ink).font(fonts.fontBold).fontSize(9.5).text(formatCurrencyPdf(tax, fonts.fontRegular), cardX + 14, cy + 28, {
      width: cardW - 28,
      align: 'right',
    });
    cy += subRowsH;
  }

  doc.roundedRect(cardX, cy, cardW, grandH, 8).fill(PALETTE.totalBg);
  doc.fillColor(PALETTE.totalText).font(fonts.fontBold).fontSize(10).text('TOTAL', cardX + 16, cy + 16, { characterSpacing: 1 });
  doc.fillColor(PALETTE.totalGold).font(fonts.fontBold).fontSize(14).text(formatCurrencyPdf(total, fonts.fontRegular), cardX + 16, cy + 14, {
    width: cardW - 32,
    align: 'right',
  });
  doc.restore();

  footer(doc, invoice);
  doc.end();
}
