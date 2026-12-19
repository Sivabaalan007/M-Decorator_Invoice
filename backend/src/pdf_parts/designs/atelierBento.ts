import type { Response } from 'express';
import { EVENT_META, type Invoice } from '@m-decorator/shared';
import {
  buildPdfFilename,
  drawIcon,
  getDateLabel,
  getNumberLabel,
  resolveInterFonts,
  startDoc,
  PAGE_BOTTOM_RESERVE,
} from '../utils.js';
import type { PdfTheme } from '../premium/theme.js';
import { buildWhatsAppQrBuffer } from '../premium/qr.js';
import {
  computeDocTotals,
  formatDateDMY,
  formatMoney,
  getClientDisplayLines,
  getCompanyDisplayLines,
  getDocShortHeading,
  getQtyText,
  groupInvoiceItems,
  type Doc,
} from './shared.js';

// LAYOUT 3: ATELIER BENTO (2026 modular bento card dashboard + Page-1 Total Hero Tile)
export async function renderAtelierBento(res: Response, invoice: Invoice, theme: PdfTheme): Promise<void> {
  const filename = buildPdfFilename(invoice);
  const doc = startDoc(res, filename, invoice) as Doc;
  const fonts = resolveInterFonts(doc);
  const c = theme.colors;
  const { width: pageW, height: pageH } = doc.page;
  const margin = 34;
  const contentW = pageW - margin * 2;
  const gap = 12;
  const isQuote = invoice.docType === 'quote';
  const isReceipt = invoice.docType === 'receipt';
  const qr = await buildWhatsAppQrBuffer(invoice);
  const totals = computeDocTotals(invoice);

  const eventMeta =
    invoice.eventType && Object.prototype.hasOwnProperty.call(EVENT_META, invoice.eventType)
      ? EVENT_META[invoice.eventType]
      : undefined;

  const paintCanvas = () => {
    doc.save();
    doc.rect(0, 0, pageW, pageH).fill(c.bg);
    doc.restore();
  };
  doc.on('pageAdded', paintCanvas);
  paintCanvas();

  const drawTile = (x: number, y: number, w: number, h: number, fill = c.paper, stroke = c.border) => {
    doc.save();
    doc.roundedRect(x, y, w, h, 10).fill(fill);
    if (stroke) doc.lineWidth(0.8).strokeColor(stroke).roundedRect(x, y, w, h, 10).stroke();
    doc.restore();
  };

  let y = 32;

  // ── BENTO ROW 1: Wide Brand/Title Tile + Dark Executive Total Hero Tile ──
  const row1H = 88;
  const heroW = 190;
  const brandW = contentW - heroW - gap;

  drawTile(margin, y, brandW, row1H);
  drawIcon(doc, 'mlogo', margin + 16, y + 18, 50);
  doc.font(fonts.fontBold).fontSize(10).fillColor(c.accentText ?? c.accent).text((invoice.company?.name || 'M DECORATOR').toUpperCase(), margin + 78, y + 18, {
    width: brandW - 94,
    characterSpacing: 1.2,
    lineBreak: false,
  });
  const docTitle = getDocShortHeading(invoice.docType);
  doc.font(fonts.fontBold).fontSize(docTitle.length > 10 ? 18 : 24).fillColor(c.ink).text(docTitle, margin + 78, y + 34, {
    width: brandW - 94,
    lineBreak: false,
  });
  if (eventMeta) {
    doc.font(fonts.fontRegular).fontSize(8.5).fillColor(c.muted).text(eventMeta.label, margin + 78, y + 62, {
      width: brandW - 94,
      lineBreak: false,
    });
  }

  // Dark Total / Count Hero Tile right at the top of Page 1
  const heroX = margin + brandW + gap;
  drawTile(heroX, y, heroW, row1H, c.cardBg, '');
  if (isQuote) {
    const totalQty = (invoice.items || []).length;
    doc.font(fonts.fontBold).fontSize(7.5).fillColor(c.accent2).text('ESTIMATE SCOPE', heroX + 16, y + 20, { characterSpacing: 1.2 });
    doc.font(fonts.fontBold).fontSize(22).fillColor(c.cardText).text(`${totalQty} Item${totalQty === 1 ? '' : 's'}`, heroX + 16, y + 36);
    doc.font(fonts.fontRegular).fontSize(8).fillColor(c.cardText).fillOpacity(0.75).text(formatDateDMY(invoice.invoiceDate), heroX + 16, y + 64);
    doc.fillOpacity(1);
  } else {
    const heroAmt = isReceipt ? Number(invoice.payment?.amount) || 0 : totals.total;
    doc.font(fonts.fontBold).fontSize(7.5).fillColor(c.accent2).text(isReceipt ? 'AMOUNT RECEIVED' : 'TOTAL DUE', heroX + 16, y + 20, {
      characterSpacing: 1.2,
    });
    doc.font(fonts.fontBold).fontSize(20).fillColor(c.cardText).text(formatMoney(heroAmt, fonts), heroX + 16, y + 38, {
      width: heroW - 32,
      lineBreak: false,
    });
    doc.font(fonts.fontRegular).fontSize(8).fillColor(c.cardText).fillOpacity(0.75).text(
      invoice.dueDate && !isReceipt ? `Due ${formatDateDMY(invoice.dueDate)}` : formatDateDMY(invoice.invoiceDate),
      heroX + 16,
      y + 64
    );
    doc.fillOpacity(1);
  }
  y += row1H + gap;

  // ── BENTO ROW 2: 3-column Compact Meta + Client + Studio Cards ──
  const clientLines = getClientDisplayLines(invoice);
  const compLines = getCompanyDisplayLines(invoice);
  const c1W = Math.floor(contentW * 0.42);
  const c2W = Math.floor(contentW * 0.34);
  const c3W = contentW - c1W - c2W - gap * 2;
  const row2H = 74;

  // Client tile
  drawTile(margin, y, c1W, row2H);
  doc.font(fonts.fontBold).fontSize(7).fillColor(c.accentText ?? c.accent).text('PREPARED FOR', margin + 14, y + 12, { characterSpacing: 1 });
  doc.font(fonts.fontBold).fontSize(10.5).fillColor(c.ink).text(clientLines[0] || 'Client', margin + 14, y + 25, { width: c1W - 28, lineBreak: false, ellipsis: true });
  doc.font(fonts.fontRegular).fontSize(8).fillColor(c.muted).text(clientLines.slice(1).join('\n') || '—', margin + 14, y + 40, { width: c1W - 28, height: 28, ellipsis: true });

  // From tile
  const c2X = margin + c1W + gap;
  drawTile(c2X, y, c2W, row2H);
  doc.font(fonts.fontBold).fontSize(7).fillColor(c.accentText ?? c.accent).text('ISSUED BY', c2X + 14, y + 12, { characterSpacing: 1 });
  doc.font(fonts.fontBold).fontSize(9.5).fillColor(c.ink).text(compLines[0], c2X + 14, y + 25, { width: c2W - 28, lineBreak: false, ellipsis: true });
  doc.font(fonts.fontRegular).fontSize(7.5).fillColor(c.muted).text([invoice.company?.phone, invoice.company?.email].filter(Boolean).join('\n'), c2X + 14, y + 40, { width: c2W - 28, lineGap: 2 });

  // Reference tile
  const c3X = c2X + c2W + gap;
  drawTile(c3X, y, c3W, row2H, c.accentSoft, c.border);
  doc.font(fonts.fontBold).fontSize(7).fillColor(c.accentText ?? c.accent).text(getNumberLabel(invoice.docType).toUpperCase(), c3X + 12, y + 12, { characterSpacing: 0.8 });
  doc.font(fonts.fontBold).fontSize(9).fillColor(c.ink).text(invoice.invoiceNumber || '-', c3X + 12, y + 24, { width: c3W - 24, lineBreak: false, ellipsis: true });
  doc.font(fonts.fontBold).fontSize(7).fillColor(c.muted).text(getDateLabel(invoice.docType).toUpperCase(), c3X + 12, y + 42, { characterSpacing: 0.8 });
  doc.font(fonts.fontBold).fontSize(8.5).fillColor(c.ink).text(formatDateDMY(invoice.invoiceDate), c3X + 12, y + 53, { width: c3W - 24 });

  y += row2H + gap + 4;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageH - PAGE_BOTTOM_RESERVE) {
      doc.addPage();
      y = 34;
    }
  };

  if (isReceipt) {
    const pay = invoice.payment;
    const gridW = (contentW - gap) / 2;
    const cells = [
      { label: 'PAYMENT TYPE', value: pay?.type || '-' },
      { label: 'PAYMENT METHOD', value: pay?.method || '-' },
      { label: 'RECEIVED DATE', value: formatDateDMY(pay?.date) },
      { label: 'REFERENCE', value: invoice.invoiceNumber || '-' },
    ];
    for (let i = 0; i < cells.length; i += 2) {
      const lx = margin;
      const rx = margin + gridW + gap;
      drawTile(lx, y, gridW, 56);
      doc.font(fonts.fontBold).fontSize(7).fillColor(c.muted).text(cells[i].label, lx + 16, y + 14, { characterSpacing: 1 });
      doc.font(fonts.fontBold).fontSize(12).fillColor(c.ink).text(cells[i].value, lx + 16, y + 28);
      drawTile(rx, y, gridW, 56);
      doc.font(fonts.fontBold).fontSize(7).fillColor(c.muted).text(cells[i + 1].label, rx + 16, y + 14, { characterSpacing: 1 });
      doc.font(fonts.fontBold).fontSize(12).fillColor(c.ink).text(cells[i + 1].value, rx + 16, y + 28);
      y += 56 + gap;
    }
  } else {
    // ── MODULAR CATEGORY BENTO CARDS ──
    const groups = groupInvoiceItems(invoice);
    const quoteQtyW = 38;
    const quoteTypeW = 132;
    const quoteQtyX = margin + contentW - 14 - quoteQtyW;
    const quoteTypeX = quoteQtyX - quoteTypeW - 10;
    const quoteDescW = quoteTypeX - (margin + 14) - 10;
    const invDescW = contentW - 246;

    for (const group of groups) {
      // Measure full row heights (including wrapped quote notes/types) so lines never clip or overlap dividers
      const rowHeights = group.items.map((item) => {
        const descW = isQuote ? quoteDescW : invDescW;
        const typeTxt = item.type || (item.raw.showHyphen ? '-' : '');
        const qtyTxt = getQtyText(item, isQuote);
        const nameH = doc.font(fonts.fontRegular).fontSize(9).heightOfString(item.name, { width: descW });
        const typeH = isQuote && typeTxt ? doc.font(fonts.fontRegular).fontSize(8).heightOfString(typeTxt, { width: quoteTypeW }) : 0;
        const qtyH = doc.font(isQuote ? fonts.fontBold : fonts.fontRegular).fontSize(9).heightOfString(qtyTxt || '0', { width: isQuote ? quoteQtyW : 38 });
        return Math.max(24, Math.max(nameH, typeH, qtyH) + 12);
      });
      const cardH = 34 + rowHeights.reduce((a, b) => a + b, 0) + 6;
      if (cardH <= pageH - 100) {
        ensureSpace(cardH);
      } else {
        ensureSpace(64);
      }

      const cardStartY = y;
      // Draw card header + background shell per chunk that fits on current page
      if (cardH <= pageH - 100) {
        drawTile(margin, cardStartY, contentW, cardH);
        doc.save();
        doc.roundedRect(margin, cardStartY, contentW, 28, 10).fill(c.accentSoft);
        doc.rect(margin, cardStartY + 18, contentW, 10).fill(c.accentSoft);
        doc.lineWidth(0.75).strokeColor(c.border).moveTo(margin, cardStartY + 28).lineTo(margin + contentW, cardStartY + 28).stroke();
        doc.restore();
      } else {
        drawTile(margin, cardStartY, contentW, 28, c.accentSoft, c.border);
      }

      doc.font(fonts.fontBold).fontSize(8.5).fillColor(c.accentText ?? c.accent).text(group.category.toUpperCase(), margin + 14, cardStartY + 10, {
        width: contentW - 100,
        characterSpacing: 1.1,
        ellipsis: true,
        lineBreak: false,
      });
      const countTxt = `${group.items.length} ${group.items.length === 1 ? 'ITEM' : 'ITEMS'}`;
      doc.font(fonts.fontBold).fontSize(7).fillColor(c.muted).text(countTxt, margin, cardStartY + 11, {
        width: contentW - 14,
        align: 'right',
        characterSpacing: 0.8,
        lineBreak: false,
      });

      y = cardStartY + 32;
      group.items.forEach((item, idx) => {
        const rh = rowHeights[idx];
        if (cardH > pageH - 100 && y + rh > pageH - PAGE_BOTTOM_RESERVE) {
          doc.addPage();
          y = 34;
        }
        const descW = isQuote ? quoteDescW : invDescW;
        const typeTxt = item.type || (item.raw.showHyphen ? '-' : '');
        const qtyTxt = getQtyText(item, isQuote);
        doc.font(fonts.fontRegular).fontSize(9).fillColor(c.ink).text(item.name, margin + 14, y + 5, { width: descW });
        if (isQuote) {
          doc.font(fonts.fontRegular).fontSize(8).fillColor(c.muted).text(typeTxt, quoteTypeX, y + 5, { width: quoteTypeW });
          doc.font(fonts.fontBold).fontSize(9).fillColor(c.ink).text(qtyTxt, quoteQtyX, y + 5, { width: quoteQtyW, align: 'right' });
        } else {
          doc.font(fonts.fontRegular).fontSize(9).fillColor(c.muted).text(qtyTxt, margin + contentW - 216, y + 5, { width: 38, align: 'right' });
          if (!item.raw.hideAmount) {
            const pTxt =
              item.raw.unitPrice === null || item.raw.unitPrice === '' || item.raw.unitPrice === undefined
                ? ''
                : formatMoney(Number(item.raw.unitPrice), fonts);
            const amtVal =
              item.raw.quantity !== null && item.raw.quantity !== '' && item.raw.unitPrice !== null && item.raw.unitPrice !== ''
                ? Number(item.raw.quantity) * Number(item.raw.unitPrice)
                : null;
            doc.font(fonts.fontRegular).fontSize(8).fillColor(c.muted).text(pTxt, margin + contentW - 170, y + 5, { width: 68, align: 'right' });
            doc.font(fonts.fontBold).fontSize(9).fillColor(c.ink).text(amtVal === null ? '' : formatMoney(amtVal, fonts), margin + contentW - 94, y + 5, {
              width: 80,
              align: 'right',
            });
          }
        }
        y += rh;
        if (idx < group.items.length - 1) {
          doc.save().lineWidth(0.45).strokeColor(c.border).moveTo(margin + 14, y).lineTo(margin + contentW - 14, y).stroke().restore();
        }
      });
      y += gap + 4;
    }

    // ── OPTIONAL TIMELINE BENTO TILE (always shown when present) ──
    const validTimeline = Array.isArray(invoice.timeline)
      ? invoice.timeline.filter((t) => Boolean(t?.time?.trim() || t?.label?.trim()))
      : [];
    if (validTimeline.length > 0) {
      const tlH = 34 + validTimeline.length * 16 + 8;
      ensureSpace(tlH + gap);
      drawTile(margin, y, contentW, tlH);
      doc.font(fonts.fontBold).fontSize(7.5).fillColor(c.accentText ?? c.accent).text('EVENT TIMELINE', margin + 14, y + 12, {
        characterSpacing: 1.1,
      });
      let ty = y + 28;
      validTimeline.forEach((t) => {
        doc.font(fonts.fontBold).fontSize(8.5).fillColor(c.ink).text(t.time || '-', margin + 14, ty, { width: 72 });
        doc.font(fonts.fontRegular).fontSize(8.5).fillColor(c.muted).text(t.label || '', margin + 92, ty, { width: contentW - 108, lineBreak: false, ellipsis: true });
        ty += 16;
      });
      y += tlH + gap;
    }

    // ── BOTTOM BENTO CLOSING GRID ──
    const hasLeftCard = Boolean(invoice.terms?.trim()) || Boolean(qr);
    const botH = 104;
    ensureSpace(botH + 12);
    const leftW = !isQuote ? Math.floor(contentW * 0.56) : contentW;
    const rightW = contentW - leftW - gap;

    if (hasLeftCard) {
      drawTile(margin, y, leftW, botH);
      const ly = y + 14;
      if (qr) {
        doc.image(qr, margin + 12, y + 16, { width: 70, height: 70 });
        doc.font(fonts.fontBold).fontSize(8.5).fillColor(c.ink).text('WhatsApp Chat', margin + 92, y + 20);
        doc.font(fonts.fontRegular).fontSize(7.5).fillColor(c.muted).text('Scan to discuss this document.', margin + 92, y + 34, { width: leftW - 106 });
        if (invoice.terms?.trim()) {
          doc.font(fonts.fontRegular).fontSize(7.5).fillColor(c.muted).text(invoice.terms, margin + 92, y + 52, { width: leftW - 106, height: 40, ellipsis: true });
        }
      } else if (invoice.terms?.trim()) {
        doc.font(fonts.fontBold).fontSize(7.5).fillColor(c.accentText ?? c.accent).text('TERMS & CONDITIONS', margin + 14, ly, { characterSpacing: 1 });
        doc.font(fonts.fontRegular).fontSize(8).fillColor(c.muted).text(invoice.terms, margin + 14, ly + 14, { width: leftW - 28, height: 64, ellipsis: true });
      }
    }

    if (!isQuote) {
      const rx = hasLeftCard ? margin + leftW + gap : margin;
      const rw = hasLeftCard ? rightW : contentW;
      drawTile(rx, y, rw, botH, c.cardBg, '');
      let ry = y + 18;
      if (totals.taxRate > 0) {
        doc.font(fonts.fontRegular).fontSize(8).fillColor(c.cardText).fillOpacity(0.75).text('Subtotal', rx + 16, ry);
        doc.fillOpacity(1).font(fonts.fontBold).text(formatMoney(totals.subtotal, fonts), rx + 16, ry, { width: rw - 32, align: 'right' });
        ry += 15;
        doc.font(fonts.fontRegular).fillOpacity(0.75).text(`Tax (${(totals.taxRate * 100).toFixed(2)}%)`, rx + 16, ry);
        doc.fillOpacity(1).font(fonts.fontBold).text(formatMoney(totals.taxAmount, fonts), rx + 16, ry, { width: rw - 32, align: 'right' });
        ry += 22;
      } else {
        ry = y + 36;
      }
      doc.font(fonts.fontBold).fontSize(7.5).fillColor(c.accent2).text('GRAND TOTAL', rx + 16, ry, { characterSpacing: 1.2 });
      doc.font(fonts.fontBold).fontSize(17).fillColor(c.cardText).text(formatMoney(totals.total, fonts), rx + 16, ry + 14, { width: rw - 32 });
    }
  }

  doc.end();
}
