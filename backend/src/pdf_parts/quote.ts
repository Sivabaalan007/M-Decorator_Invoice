import type { Response } from 'express';
import { Invoice } from '../types.js';
import { startDoc, resolveFonts, border, header, getHeading, buildPdfFilename, footer, PAGE_BOTTOM_RESERVE } from './utils.js';

export function renderQuote(res: Response, invoice: Invoice) {
  const filename = buildPdfFilename(invoice);
  const doc = startDoc(res, filename);
  const pageWidth = (doc as any).page.width as number;
  const pageHeight = (doc as any).page.height as number;
  const fonts = resolveFonts(doc);

  border(doc);
  header(doc, fonts, getHeading(invoice.docType), invoice);

  const contentX = 30; const tableW = pageWidth - 60;
  const headerY = 20 + 72 + 16 + 120 + 16; // roughly below cards

  // Group items by category parsed from "Category - Item" description
  const groups: Record<string, string[]> = {};
  for (const it of invoice.items || []) {
    const desc = (it.description || '-').trim();
    const splitIdx = desc.indexOf(' - ');
    const cat = splitIdx > -1 ? desc.slice(0, splitIdx).trim() : 'Items';
    const itemText = splitIdx > -1 ? desc.slice(splitIdx + 3).trim() : desc;
    if (!groups[cat]) groups[cat] = [];
    groups[cat].push(itemText);
  }

  let y = headerY;
  const rowH = 20;
  const itemX = contentX + 12;
  // Balance columns: shrink Item a bit, widen Type, and give Qty enough width to avoid wrapping
  const typeX = contentX + Math.floor(tableW * 0.70);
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
    name = name.replace(/\s{2,}/g, ' ').replace(/\s+\)/g, ')').replace(/\(\s+/g, '(').trim();
    return { name, type, qty };
  }

  // Render grouped table with columns: Item | Type | Qty (no prices)
  Object.entries(groups).forEach(([cat, items]) => {
    // Category header bar
    if (y + 40 > pageHeight - PAGE_BOTTOM_RESERVE) { doc.addPage(); border(doc); y = 50; }
    doc.save();
    doc.roundedRect(contentX, y, tableW, 26, 8).fill('#eef2ff');
    doc.fillColor('#4338ca').font(fonts.fontBold).fontSize(11);
    doc.text(cat, contentX + 10, y + 6, { width: tableW - 20 });
    doc.restore();
    y += 32;

    // Table header
    if (y + rowH > pageHeight - PAGE_BOTTOM_RESERVE) { doc.addPage(); border(doc); y = 50; }
    doc.save();
    doc.roundedRect(contentX, y, tableW, rowH, 6).fill('#f5f3ff');
    doc.fillColor('#4c1d95').font(fonts.fontBold).fontSize(10);
  doc.text('Item', itemX, y + 6, { width: typeX - itemX - 8, lineBreak: false });
  doc.text('Type', typeX, y + 6, { width: qtyX - typeX - 8, lineBreak: false });
  doc.text('Qty', qtyX, y + 6, { width: contentX + tableW - qtyX - 8, align: 'right', lineBreak: false });
    doc.restore();
    y += rowH + 2;

    // Rows
    let zebra = false;
    for (const raw of items) {
      const { name, type, qty } = parseParts(raw);
      if (y + rowH > pageHeight - PAGE_BOTTOM_RESERVE) { doc.addPage(); border(doc); y = 50; }
      if (zebra) { doc.save(); doc.rect(contentX, y, tableW, rowH).fill('#f9f9ff'); doc.restore(); }
      zebra = !zebra;

      doc.fillColor('#111827').font(fonts.fontRegular).fontSize(10);
      doc.text(name, itemX, y + 6, { width: typeX - itemX - 8 });
      doc.text(type || '-', typeX, y + 6, { width: qtyX - typeX - 8 });
      doc.text(String(qty), qtyX, y + 6, { width: contentX + tableW - qtyX - 8, align: 'right' });
      y += rowH;
    }

    y += 10; // space between groups
  });

  // Quotes do not show totals; keep minimal.
  footer(doc, invoice);
  doc.end();
}
