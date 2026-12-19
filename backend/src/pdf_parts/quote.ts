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

export function renderQuote(res: Response, invoice: Invoice) {
  const filename = buildPdfFilename(invoice);
  const doc = startDoc(res, filename, invoice);
  const pageWidth = (doc as any).page.width as number;
  const pageHeight = (doc as any).page.height as number;
  const fonts = resolveFonts(doc);

  border(doc);
  header(doc, fonts, getHeading(invoice.docType), invoice);

  const contentX = 30;
  const tableW = pageWidth - 60;
  // Info cards row (Bill to + From) below header
  const cardY = 20 + getHeaderHeight(invoice.docType) + 16;
  const gap = 16;
  const cardW = Math.floor((tableW - gap) / 2);
  const cardH = 120;

  // Local helper for consistent info card drawing (mirrors receipt.ts)
  function drawInfoCard(x: number, y: number, width: number, height: number, title: string, lines: string[]) {
    doc.save();
    doc.roundedRect(x, y, width, height, 10).fill('#ffffff');
    doc.lineWidth(1).strokeColor('#f3d5e6').roundedRect(x, y, width, height, 10).stroke();
    doc
      .fillColor('#7a234b')
      .font(fonts.fontRegular)
      .fontSize(11)
      .text(title, x + 12, y + 10);
    doc
      .fillColor('#111827')
      .font(fonts.fontBold)
      .fontSize(12)
      .text(lines[0] || '-', x + 12, y + 28, { width: width - 24 });
    doc.fillColor('#374151').font(fonts.fontRegular).fontSize(10);
    for (let i = 1; i < lines.length; i++) {
      doc.text(lines[i], x + 12, (doc as any).y + 2, { width: width - 24 });
    }
    doc.restore();
  }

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
    drawInfoCard(contentX, cardY, cardW, cardH, 'Bill to', billToLines);
  }

  // Build "From" (company) lines
  const fromLines: string[] = [];
  fromLines.push(invoice.company?.name || '-');
  if (invoice.company?.address) fromLines.push(invoice.company.address);
  if (invoice.company?.phone) fromLines.push(`Phone: ${invoice.company.phone}`);
  if (invoice.company?.email) fromLines.push(`Email: ${invoice.company.email}`);

  // Position From card based on whether Bill to card exists
  const fromCardX = billToLines.length > 0 ? contentX + cardW + gap : contentX;
  drawInfoCard(fromCardX, cardY, cardW, cardH, 'From', fromLines);

  const headerY = cardY + cardH + 16; // start items below cards

  const groups: Record<string, any[]> = {};
  for (const it of invoice.items || []) {
    const desc = (it.description || (it.showHyphen ? '-' : '')).trim();
    const splitIdx = desc.indexOf(' - ');
    const cat = splitIdx > -1 ? desc.slice(0, splitIdx).trim() : 'Items';
    const itemText = splitIdx > -1 ? desc.slice(splitIdx + 3).trim() : desc;
    if (!groups[cat]) groups[cat] = [];
    groups[cat].push({ text: itemText, showHyphen: it.showHyphen });
  }

  let y = headerY;
  const rowH = 20;
  const itemX = contentX + 12;
  // Balance columns: shrink Item a bit, widen Type, and give Qty enough width to avoid wrapping
  const typeX = contentX + Math.floor(tableW * 0.7);
  const qtyX = contentX + Math.floor(tableW * 0.95);

  // Helper: parse text into {name, type, qty}
  function parseParts(txt: string): { name: string; type: string; qty: number } {
    let name = txt;
    let type = '';
    let qty = 1;
    const typeRe = /\[([^\]]+)\]/g;
    const typeMatch = typeRe.exec(name);
    if (typeMatch?.[0]) {
      type = (typeMatch[1] || '').trim();
      name = name.replace(typeMatch[0], '').trim();
    }
    const qtyRe = /\(\*(\d+)\)/g;
    const qtyMatch = qtyRe.exec(name);
    if (qtyMatch?.[1]) {
      const n = parseInt(qtyMatch[1], 10);
      if (!Number.isNaN(n) && n > 0) qty = n;
      name = name.replace(qtyMatch[0], '').trim();
    }
    // Normalize extra spaces before/after punctuation
    name = name
      .replace(/\s{2,}/g, ' ')
      .replace(/\s+\)/g, ')')
      .replace(/\(\s+/g, '(')
      .trim();
    return { name, type, qty };
  }

  // Render grouped table with columns: Item | Type | Qty (no prices)
  Object.entries(groups).forEach(([cat, items]) => {
    // Deduplicate exact items to prevent UI double-clicks from duplicating rows
    const uniqueItems = items.filter(
      (item, index, self) =>
        index === self.findIndex((t) => t.text === item.text && t.showHyphen === item.showHyphen)
    );

    // Category header bar
    if (y + 40 > pageHeight - PAGE_BOTTOM_RESERVE) {
      doc.addPage();
      border(doc);
      y = 50;
    }
    doc.save();
    doc.roundedRect(contentX, y, tableW, 26, 8).fill('#eef2ff');
    doc.fillColor('#4338ca').font(fonts.fontBold).fontSize(11);
    // Keep category header on one line to avoid implicit page flow
    doc.text(cat, contentX + 10, y + 6, { width: tableW - 20, lineBreak: false, ellipsis: true });
    doc.restore();
    y += 32;

    // Table header
    if (y + rowH > pageHeight - PAGE_BOTTOM_RESERVE) {
      doc.addPage();
      border(doc);
      y = 50;
    }
    doc.save();
    doc.roundedRect(contentX, y, tableW, rowH, 6).fill('#f5f3ff');
    doc.fillColor('#4c1d95').font(fonts.fontBold).fontSize(10);
    doc.text('Item', itemX, y + 6, { width: typeX - itemX - 8, lineBreak: false });
    doc.text('Type', typeX, y + 6, { width: qtyX - typeX - 8, lineBreak: false });
    doc.text('Qty', qtyX, y + 6, { width: contentX + tableW - qtyX - 8, align: 'right', lineBreak: false });
    doc.restore();
    y += rowH + 2;

    // Rows
    doc.font(fonts.fontRegular).fontSize(10);
    let zebra = false;
    for (const raw of uniqueItems) {
      const { name, type, qty } = parseParts(raw.text);
      if (y + rowH > pageHeight - PAGE_BOTTOM_RESERVE) {
        doc.addPage();
        border(doc);
        y = 50;
      }
      if (zebra) {
        doc.save();
        doc.rect(contentX, y, tableW, rowH).fill('#f9f9ff');
        doc.restore();
      }
      zebra = !zebra;

      doc.fillColor('#111827').font(fonts.fontRegular).fontSize(10);
      // Prevent wrapping so PDFKit doesn't auto-advance page; truncate long text with ellipsis
      doc.text(name, itemX, y + 6, { width: typeX - itemX - 8, lineBreak: false, ellipsis: true });
      doc.text(type || (raw.showHyphen ? '-' : ''), typeX, y + 6, { width: qtyX - typeX - 8, lineBreak: false, ellipsis: true });
      doc.text(String(qty), qtyX, y + 6, { width: contentX + tableW - qtyX - 8, align: 'right', lineBreak: false });
      y += rowH;
    }

    y += 10; // space between groups
  });

  // Thank you message (use same method as receipt.ts)
  const thankText = 'Thank you for the business!';
  doc.save();
  doc.fontSize(16).fillColor('#7a234b');
  const tW = doc.widthOfString(thankText);
  const lineH = (doc as any).currentLineHeight ? (doc as any).currentLineHeight() : 18;
  // Place a bit below the last content block
  let thankY = y + 24;
  // Ensure it fits on the current page; otherwise, add a page and keep inside border
  if (thankY + lineH > pageHeight - 40) {
    doc.addPage();
    border(doc);
    thankY = 50; // top inside border on new page
  }
  const thankX = pageWidth / 2 - tW / 2;
  doc.text(thankText, thankX, thankY, { width: tW + 2, lineBreak: false });
  doc.restore();

  doc.end();
}
