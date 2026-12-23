import type { Response } from 'express';
import { Invoice } from '@m-decorator/shared';
import {
  startDoc,
  resolveFonts,
  border,
  header,
  getHeading,
  buildPdfFilename,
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
};

export function renderQuote(res: Response, invoice: Invoice) {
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
  const cardW = Math.floor((tableW - gap) / 2);
  const cardY = 24 + getHeaderHeight(invoice.docType) + 18;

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
    let h = doc.heightOfString(lines[0], { width: cardW - 28 });
    doc.font(fonts.fontRegular).fontSize(9.5);
    for (let i = 1; i < lines.length; i++) {
      h += 3 + doc.heightOfString(lines[i], { width: cardW - 28 });
    }
    return h;
  };
  const cardH = Math.max(88, 30 + Math.max(measureCard(billToLines), measureCard(fromLines)) + 16);

  function drawInfoCard(x: number, y: number, title: string, lines: string[]) {
    doc.save();
    doc.roundedRect(x, y, cardW, cardH, 8).fill(PALETTE.white);
    doc.lineWidth(0.9).strokeColor(PALETTE.border).roundedRect(x, y, cardW, cardH, 8).stroke();
    doc.fillColor(PALETTE.accent).font(fonts.fontBold).fontSize(8.5).text(title.toUpperCase(), x + 14, y + 12, { characterSpacing: 1 });
    doc.fillColor(PALETTE.ink).font(fonts.fontBold).fontSize(11).text(lines[0] || '-', x + 14, y + 28, { width: cardW - 28 });
    doc.fillColor(PALETTE.muted).font(fonts.fontRegular).fontSize(9.5);
    for (let i = 1; i < lines.length; i++) {
      doc.text(lines[i], x + 14, (doc as any).y + 3, { width: cardW - 28 });
    }
    doc.restore();
  }

  if (billToLines.length > 0) {
    drawInfoCard(contentX, cardY, 'Prepared For', billToLines);
    drawInfoCard(contentX + cardW + gap, cardY, 'From', fromLines);
  } else {
    drawInfoCard(contentX, cardY, 'From', fromLines);
  }

  const groups = new Map<string, any[]>();
  for (const it of invoice.items || []) {
    const desc = (it.description || (it.showHyphen ? '-' : '')).trim();
    const splitIdx = desc.indexOf(' - ');
    const cat = splitIdx > -1 ? desc.slice(0, splitIdx).trim() : 'Items';
    const itemText = splitIdx > -1 ? desc.slice(splitIdx + 3).trim() : desc;
    const list = groups.get(cat) ?? [];
    list.push({ text: itemText, showHyphen: it.showHyphen });
    groups.set(cat, list);
  }

  function parseParts(txt: string): { name: string; type: string; qty: number } {
    let name = txt;
    let type = '';
    let qty = 1;
    const typeMatch = /\[([^\]]+)\]/.exec(name);
    if (typeMatch?.[0]) {
      type = (typeMatch[1] || '').trim();
      name = name.replace(typeMatch[0], '').trim();
    }
    const qtyMatch = /\(\*(\d+)\)/.exec(name);
    if (qtyMatch?.[1]) {
      const n = parseInt(qtyMatch[1], 10);
      if (!Number.isNaN(n) && n > 0) qty = n;
      name = name.replace(qtyMatch[0], '').trim();
    }
    name = name
      .replace(/\s{2,}/g, ' ')
      .replace(/\s+\)/g, ')')
      .replace(/\(\s+/g, '(')
      .trim();
    return { name, type, qty };
  }

  let y = cardY + cardH + 22;
  // Balanced proportional columns: Item 62% | Type 24% | Qty 14%
  const itemX = contentX + 12;
  const itemW = Math.floor(tableW * 0.62) - 16;
  const typeX = contentX + Math.floor(tableW * 0.62);
  const typeW = Math.floor(tableW * 0.24) - 8;
  const qtyX = contentX + Math.floor(tableW * 0.86);
  const qtyW = contentX + tableW - qtyX - 12;

  Array.from(groups.entries()).forEach(([cat, items]) => {
    const uniqueItems = items.filter(
      (item, index, self) =>
        index === self.findIndex((t) => t.text === item.text && t.showHyphen === item.showHyphen)
    );

    if (y + 56 > pageHeight - PAGE_BOTTOM_RESERVE) {
      doc.addPage();
      border(doc);
      y = 40;
    }

    // Refined editorial category header (unified Rose palette — no indigo clash!)
    doc.save();
    doc.font(fonts.fontBold).fontSize(10.5).fillColor(PALETTE.accent);
    doc.text(cat.toUpperCase(), contentX, y, { width: tableW, characterSpacing: 1.2 });
    y += 18;
    doc.lineWidth(1).strokeColor(PALETTE.accent).moveTo(contentX, y).lineTo(contentX + tableW, y).stroke();
    doc.restore();
    y += 8;

    // Column headers
    doc.save();
    doc.roundedRect(contentX, y, tableW, 22, 4).fill(PALETTE.accentSoft);
    doc.fillColor(PALETTE.accent).font(fonts.fontBold).fontSize(8.5);
    doc.text('ITEM', itemX, y + 6, { width: itemW, characterSpacing: 0.6, lineBreak: false });
    doc.text('TYPE', typeX, y + 6, { width: typeW, characterSpacing: 0.6, lineBreak: false });
    doc.text('QTY', qtyX, y + 6, { width: qtyW, align: 'right', characterSpacing: 0.6, lineBreak: false });
    doc.restore();
    y += 24;

    doc.font(fonts.fontRegular).fontSize(9.5);
    let zebra = false;
    for (const raw of uniqueItems) {
      const { name, type, qty } = parseParts(raw.text);
      const nameH = doc.heightOfString(name || '-', { width: itemW });
      const typeText = type || (raw.showHyphen ? '-' : '');
      const typeH = typeText ? doc.heightOfString(typeText, { width: typeW }) : 12;
      const rowH = Math.max(22, Math.max(nameH, typeH) + 10);

      if (y + rowH > pageHeight - PAGE_BOTTOM_RESERVE) {
        doc.addPage();
        border(doc);
        y = 40;
      }

      if (zebra) {
        doc.save();
        doc.rect(contentX, y, tableW, rowH).fill(PALETTE.rowAlt);
        doc.restore();
      }
      zebra = !zebra;

      doc.fillColor(PALETTE.ink).font(fonts.fontRegular).fontSize(9.5);
      doc.text(name || '-', itemX, y + 5, { width: itemW });
      doc.fillColor(PALETTE.muted).text(typeText, typeX, y + 5, { width: typeW });
      doc.fillColor(PALETTE.ink).font(fonts.fontBold).text(String(qty), qtyX, y + 5, { width: qtyW, align: 'right' });

      y += rowH;
      doc.save();
      doc.lineWidth(0.5).strokeColor(PALETTE.border).moveTo(contentX, y).lineTo(contentX + tableW, y).stroke();
      doc.restore();
    }

    y += 16;
  });

  // Thank-you note safely placed within page bounds
  const thankText = 'Thank you for your business!';
  doc.save();
  doc.font(fonts.fontBold).fontSize(12).fillColor(PALETTE.accent);
  const lineH = doc.currentLineHeight();
  let thankY = Math.min(pageHeight - 56, y + 20);
  if (thankY + lineH > pageHeight - 40) {
    doc.addPage();
    border(doc);
    thankY = 56;
  }
  doc.text(thankText, contentX, thankY, { width: tableW, align: 'center', lineBreak: false });
  doc.restore();

  doc.end();
}
