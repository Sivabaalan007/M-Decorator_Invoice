import type { Response } from 'express';
import { Invoice } from '@m-decorator/shared';
import {
  startDoc,
  resolveFonts,
  border,
  header,
  getHeading,
  getHeaderHeight,
  drawPictogram,
  formatDate,
  formatCurrencyPdf,
  buildPdfFilename,
  PAGE_BOTTOM_RESERVE,
} from './utils.js';

const PALETTE = {
  ink: '#18131A',
  muted: '#5C525A',
  accent: '#9E1C49',
  accentSoft: '#FBF2F5',
  border: '#E8D8DF',
  white: '#FFFFFF',
  heroBg: '#23131A',
  heroSub: '#E8D5DC',
  heroGold: '#F4D58D',
};

function drawInfoCard(
  doc: any,
  x: number,
  y: number,
  width: number,
  height: number,
  title: string,
  lines: string[],
  fonts: any
): void {
  doc.save();
  doc.roundedRect(x, y, width, height, 8).fill(PALETTE.white);
  doc.lineWidth(0.9).strokeColor(PALETTE.border).roundedRect(x, y, width, height, 8).stroke();
  doc.fillColor(PALETTE.accent).font(fonts.fontBold).fontSize(8.5).text(title.toUpperCase(), x + 14, y + 12, { characterSpacing: 1 });
  doc.fillColor(PALETTE.ink).font(fonts.fontBold).fontSize(11).text(lines[0] || '-', x + 14, y + 28, { width: width - 28 });
  doc.fillColor(PALETTE.muted).font(fonts.fontRegular).fontSize(9.5);
  for (let i = 1; i < lines.length; i++) {
    doc.text(lines[i], x + 14, doc.y + 3, { width: width - 28 });
  }
  doc.restore();
}

export function renderReceipt(res: Response, invoice: Invoice): void {
  const filename = buildPdfFilename(invoice);
  const doc = startDoc(res, filename, invoice);
  const { page } = doc as any;
  const pageWidth = page.width;
  const pageHeight = page.height;
  const fonts = resolveFonts(doc);

  border(doc);
  header(doc, fonts, getHeading(invoice.docType), invoice);

  const contentLeft = 32;
  const contentWidth = pageWidth - 64;
  const cursorY = 24 + getHeaderHeight(invoice.docType) + 18;
  const gap = 16;
  const cardW = Math.floor((contentWidth - gap) / 2);

  const billToLines: string[] = [];
  const titleText = invoice.client?.title ? `${invoice.client.title}. ` : '';
  const displayName = `${titleText}${invoice.client?.name || ''}`.trim();
  if (displayName) billToLines.push(displayName);
  if (invoice.client?.address) billToLines.push(invoice.client.address);
  if (invoice.client?.phone) billToLines.push(`Phone: ${invoice.client.phone}`);
  if (invoice.client?.email) billToLines.push(`Email: ${invoice.client.email}`);

  const fromLines: string[] = [invoice.company?.name || '-'];
  if (invoice.company?.address) fromLines.push(invoice.company.address);
  if (invoice.company?.phone) fromLines.push(`Phone: ${invoice.company.phone}`);
  if (invoice.company?.email) fromLines.push(`Email: ${invoice.company.email}`);

  const measureCard = (lines: string[]) => {
    if (!lines.length) return 0;
    doc.font(fonts.fontBold).fontSize(11);
    let h = doc.heightOfString(lines[0], { width: cardW - 28 });
    doc.font(fonts.fontRegular).fontSize(9.5);
    for (let i = 1; i < lines.length; i++) {
      h += 3 + doc.heightOfString(lines[i], { width: cardW - 28 });
    }
    return h;
  };
  const cardH = Math.max(88, 30 + Math.max(measureCard(billToLines), measureCard(fromLines)) + 16);

  if (billToLines.length > 0) {
    drawInfoCard(doc, contentLeft, cursorY, cardW, cardH, 'Received From', billToLines, fonts);
    drawInfoCard(doc, contentLeft + cardW + gap, cursorY, cardW, cardH, 'Issued By', fromLines, fonts);
  } else {
    drawInfoCard(doc, contentLeft, cursorY, cardW, cardH, 'Issued By', fromLines, fonts);
  }

  const pay = invoice.payment;
  const amount = Number(pay?.amount) || 0;
  const sumY = cursorY + cardH + 22;
  const summaryH = 84;

  // Clean high-contrast hero receipt banner (replaces overlapping pastel box + circles)
  doc.save();
  doc.roundedRect(contentLeft, sumY, contentWidth, summaryH, 10).fill(PALETTE.heroBg);
  doc.fillColor(PALETTE.heroSub).font(fonts.fontBold).fontSize(8.5).text('AMOUNT RECEIVED', contentLeft + 22, sumY + 18, { characterSpacing: 1.2 });
  doc
    .fillColor(PALETTE.heroGold)
    .font(fonts.fontBold)
    .fontSize(26)
    .text(formatCurrencyPdf(amount, fonts.fontRegular), contentLeft + 22, sumY + 34, {
      width: contentWidth - 180,
      lineBreak: false,
    });

  if (pay?.date) {
    doc.fillColor(PALETTE.heroSub).font(fonts.fontRegular).fontSize(9).text('RECEIVED ON', contentLeft, sumY + 24, {
      width: contentWidth - 22,
      align: 'right',
    });
    doc.fillColor(PALETTE.white).font(fonts.fontBold).fontSize(12).text(formatDate(pay.date), contentLeft, sumY + 40, {
      width: contentWidth - 22,
      align: 'right',
    });
  }
  doc.restore();

  // Structured details grid (only displays timestamp when actually present in ISO string!)
  const hasExplicitTime = typeof pay?.date === 'string' && /T\d{2}:\d{2}/.test(pay.date);
  const dY = sumY + summaryH + 18;
  const detailItems: Array<{ label: string; value: string; icon: 'amount' | 'paymentType' | 'method' | 'receivedDate' | 'time' }> = [
    { label: 'Amount Received', value: formatCurrencyPdf(amount, fonts.fontRegular), icon: 'amount' },
    { label: 'Payment Type', value: pay?.type || '-', icon: 'paymentType' },
    { label: 'Payment Method', value: pay?.method || '-', icon: 'method' },
    { label: 'Received Date', value: pay?.date ? formatDate(pay.date) : '-', icon: 'receivedDate' },
  ];
  if (hasExplicitTime && pay?.date) {
    detailItems.push({
      label: 'Time',
      value: new Date(pay.date).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
      icon: 'time',
    });
  }

  const rowH = 34;
  const dH = 34 + Math.ceil(detailItems.length / 2) * rowH + 10;
  doc.save();
  doc.roundedRect(contentLeft, dY, contentWidth, dH, 8).fill(PALETTE.white);
  doc.lineWidth(0.9).strokeColor(PALETTE.border).roundedRect(contentLeft, dY, contentWidth, dH, 8).stroke();
  doc.fillColor(PALETTE.accent).font(fonts.fontBold).fontSize(8.5).text('PAYMENT DETAILS', contentLeft + 18, dY + 14, { characterSpacing: 1 });
  doc.lineWidth(0.5).strokeColor(PALETTE.border).moveTo(contentLeft + 18, dY + 30).lineTo(contentLeft + contentWidth - 18, dY + 30).stroke();

  const colW = (contentWidth - 36 - 24) / 2;
  detailItems.forEach((entry, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const ix = contentLeft + 18 + col * (colW + 24);
    const iy = dY + 42 + row * rowH;
    drawPictogram(doc, ix, iy + 2, entry.icon);
    doc.fillColor(PALETTE.muted).font(fonts.fontRegular).fontSize(8.5).text(entry.label, ix + 22, iy);
    doc.fillColor(PALETTE.ink).font(fonts.fontBold).fontSize(10.5).text(entry.value, ix + 22, iy + 11, { width: colW - 24 });
  });
  doc.restore();

  // Bounds-checked thank-you note
  const thankText = 'Thank you for your business!';
  doc.save();
  doc.font(fonts.fontBold).fontSize(12).fillColor(PALETTE.accent);
  const lineH = doc.currentLineHeight();
  let thankY = Math.min(pageHeight - 60, dY + dH + 40);
  if (thankY + lineH > pageHeight - PAGE_BOTTOM_RESERVE) {
    doc.addPage();
    border(doc);
    thankY = 56;
  }
  doc.text(thankText, contentLeft, thankY, { width: contentWidth, align: 'center', lineBreak: false });
  doc.restore();

  doc.end();
}

export { drawInfoCard };
