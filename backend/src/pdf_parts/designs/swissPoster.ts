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

// LAYOUT 4: SWISS POSTER (Zero rounded cards — strict 28% / 72% asymmetric typographic grid)
export async function renderSwissPoster(res: Response, invoice: Invoice, theme: PdfTheme): Promise<void> {
  const filename = buildPdfFilename(invoice);
  const doc = startDoc(res, filename, invoice) as Doc;
  const fonts = resolveInterFonts(doc);
  const c = theme.colors;
  const { width: pageW, height: pageH } = doc.page;
  const margin = 42;
  const contentW = pageW - margin * 2;
  const leftRailW = 132;
  const mainX = margin + leftRailW + 22;
  const mainW = contentW - leftRailW - 22;
  const isQuote = invoice.docType === 'quote';
  const isReceipt = invoice.docType === 'receipt';
  const qr = await buildWhatsAppQrBuffer(invoice);

  const paintPage = () => {
    doc.save();
    doc.rect(0, 0, pageW, pageH).fill(c.bg);
    // Single bold Swiss geometric accent block at top-left edge
    doc.rect(margin, 0, leftRailW, 12).fill(c.accent);
    doc.restore();
  };
  doc.on('pageAdded', paintPage);
  paintPage();

  // ── SWISS MASTHEAD ──
  let y = 34;
  const heading = getDocShortHeading(invoice.docType);
  doc.font(fonts.fontBold).fontSize(heading.length > 10 ? 28 : 40).fillColor(c.ink).text(heading, margin, y, {
    width: contentW - 150,
    characterSpacing: -0.5,
  });

  // Strict right-aligned micro-meta column
  const metaX = pageW - margin - 140;
  let my = y + 4;
  const putMeta = (k: string, v: string) => {
    doc.font(fonts.fontBold).fontSize(6.5).fillColor(c.muted).text(k.toUpperCase(), metaX, my, { width: 140, align: 'right', characterSpacing: 1.2 });
    doc.font(fonts.fontBold).fontSize(9.5).fillColor(c.ink).text(v, metaX, my + 8, { width: 140, align: 'right' });
    my = Math.max(my + 24, doc.y + 8);
  };
  putMeta(getNumberLabel(invoice.docType), invoice.invoiceNumber || '-');
  putMeta(getDateLabel(invoice.docType), formatDateDMY(invoice.invoiceDate));
  if (invoice.dueDate && !isReceipt) {
    putMeta(isQuote ? 'Valid Until' : 'Due Date', formatDateDMY(invoice.dueDate));
  }

  y = Math.max(doc.y, my) + 20;
  doc.save().lineWidth(2).strokeColor(c.ink).moveTo(margin, y).lineTo(pageW - margin, y).stroke().restore();
  y += 22;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageH - PAGE_BOTTOM_RESERVE) {
      doc.addPage();
      y = 42;
    }
  };

  // Helper: Draw a Swiss 28/72 asymmetric row (label left, content right)
  const drawRowLabel = (label: string, sub?: string) => {
    doc.font(fonts.fontBold).fontSize(7.5).fillColor(c.accentText ?? c.accent).text(label.toUpperCase(), margin, y + 2, {
      width: leftRailW,
      characterSpacing: 1.4,
    });
    if (sub) {
      doc.font(fonts.fontRegular).fontSize(7.5).fillColor(c.muted).text(sub, margin, doc.y + 3, { width: leftRailW });
    }
  };

  // ── IDENTITY & CLIENT ROW ──
  const clientLines = getClientDisplayLines(invoice);
  const compLines = getCompanyDisplayLines(invoice);
  const eventMeta =
    invoice.eventType && Object.prototype.hasOwnProperty.call(EVENT_META, invoice.eventType)
      ? EVENT_META[invoice.eventType]
      : undefined;

  drawRowLabel('01 / Parties', eventMeta?.label);
  const halfMainW = (mainW - 20) / 2;
  drawIcon(doc, 'mlogo', mainX, y, 28);
  doc.font(fonts.fontBold).fontSize(10.5).fillColor(c.ink).text(compLines[0], mainX + 36, y + 2, { width: halfMainW - 36 });
  doc.font(fonts.fontRegular).fontSize(8).fillColor(c.muted).text(compLines.slice(1).join('\n'), mainX + 36, doc.y + 2, { width: halfMainW - 36, lineGap: 1.5 });
  const endLeft = doc.y;

  const clientX = mainX + halfMainW + 20;
  doc.font(fonts.fontBold).fontSize(7).fillColor(c.muted).text('PREPARED FOR', clientX, y, { characterSpacing: 1 });
  doc.font(fonts.fontBold).fontSize(10.5).fillColor(c.ink).text(clientLines[0] || 'Client', clientX, y + 11, { width: halfMainW });
  if (clientLines.length > 1) {
    doc.font(fonts.fontRegular).fontSize(8).fillColor(c.muted).text(clientLines.slice(1).join('\n'), clientX, doc.y + 2, { width: halfMainW, lineGap: 1.5 });
  }
  y = Math.max(endLeft, doc.y) + 22;
  doc.save().lineWidth(0.75).strokeColor(c.border).moveTo(margin, y).lineTo(pageW - margin, y).stroke().restore();
  y += 20;

  if (isReceipt) {
    const pay = invoice.payment;
    drawRowLabel('02 / Payment');
    doc.font(fonts.fontBold).fontSize(30).fillColor(c.ink).text(formatMoney(Number(pay?.amount) || 0, fonts), mainX, y - 4);
    y = doc.y + 12;
    const rows = [
      ['Payment Type', pay?.type || '-'],
      ['Payment Method', pay?.method || '-'],
      ['Received Date', formatDateDMY(pay?.date)],
    ];
    for (const [k, v] of rows) {
      doc.font(fonts.fontRegular).fontSize(9).fillColor(c.muted).text(k, mainX, y);
      doc.font(fonts.fontBold).fontSize(9.5).fillColor(c.ink).text(v, mainX, y, { width: mainW, align: 'right' });
      y += 18;
      doc.save().lineWidth(0.5).strokeColor(c.border).moveTo(mainX, y).lineTo(mainX + mainW, y).stroke().restore();
      y += 8;
    }
  } else {
    // ── 02 / LINE ITEMS (asymmetric Swiss grid, zero boxes, zero zebra) ──
    const groups = groupInvoiceItems(invoice);
    const quoteQtyW = 36;
    const quoteTypeW = 112;
    const colQty = isQuote ? mainX + mainW - quoteQtyW : mainX + mainW - 186;
    const quoteTypeX = colQty - quoteTypeW - 8;
    const colRate = mainX + mainW - 138;
    const colAmt = mainX + mainW - 72;

    groups.forEach((group, gIdx) => {
      const catUpper = group.category.toUpperCase();
      const railLabelH =
        gIdx === 0
          ? 20
          : doc.font(fonts.fontBold).fontSize(7.5).heightOfString(catUpper, { width: leftRailW, characterSpacing: 1 });
      ensureSpace(Math.max(48, railLabelH + 24));
      const groupStartY = y;
      if (gIdx === 0) {
        drawRowLabel('02 / Scope', group.category);
      } else {
        doc.font(fonts.fontBold).fontSize(7.5).fillColor(c.muted).text(catUpper, margin, y + 2, {
          width: leftRailW,
          characterSpacing: 1,
        });
      }

      doc.font(fonts.fontBold).fontSize(7).fillColor(c.ink);
      doc.text('DESCRIPTION', mainX, y + 2, { characterSpacing: 1 });
      if (isQuote) {
        doc.text('NOTE / TYPE', quoteTypeX, y + 2, { width: quoteTypeW, characterSpacing: 1 });
        doc.text('QTY', colQty, y + 2, { width: quoteQtyW, align: 'right', characterSpacing: 1 });
      } else {
        doc.text('QTY', colQty, y + 2, { width: 40, align: 'right', characterSpacing: 1 });
        doc.text('RATE', colRate, y + 2, { width: 60, align: 'right', characterSpacing: 1 });
        doc.text('AMOUNT', colAmt, y + 2, { width: 72, align: 'right', characterSpacing: 1 });
      }
      y += 14;
      doc.save().lineWidth(1).strokeColor(c.ink).moveTo(mainX, y).lineTo(mainX + mainW, y).stroke().restore();
      y += 6;

      for (const item of group.items) {
        const descW = isQuote ? quoteTypeX - mainX - 8 : colQty - mainX - 6;
        const typeTxt = item.type || (item.raw.showHyphen ? '-' : '');
        const qtyTxt = getQtyText(item, isQuote);
        const nameH = doc.font(fonts.fontRegular).fontSize(9).heightOfString(item.name, { width: descW });
        const typeH = isQuote && typeTxt ? doc.font(fonts.fontRegular).fontSize(8).heightOfString(typeTxt, { width: quoteTypeW }) : 0;
        const qtyH = doc.font(isQuote ? fonts.fontBold : fonts.fontRegular).fontSize(9).heightOfString(qtyTxt || '0', { width: isQuote ? quoteQtyW : 40 });
        const rowH = Math.max(22, Math.max(nameH, typeH, qtyH) + 12);
        ensureSpace(rowH);

        doc.font(fonts.fontRegular).fontSize(9).fillColor(c.ink).text(item.name, mainX, y + 5, { width: descW });
        if (isQuote) {
          doc.font(fonts.fontRegular).fontSize(8).fillColor(c.muted).text(typeTxt, quoteTypeX, y + 5, { width: quoteTypeW });
          doc.font(fonts.fontBold).fontSize(9).fillColor(c.ink).text(qtyTxt, colQty, y + 5, { width: quoteQtyW, align: 'right' });
        } else {
          doc.font(fonts.fontRegular).fontSize(9).fillColor(c.muted).text(qtyTxt, colQty, y + 5, { width: 40, align: 'right' });
          if (!item.raw.hideAmount) {
            const pTxt =
              item.raw.unitPrice === null || item.raw.unitPrice === '' || item.raw.unitPrice === undefined
                ? ''
                : formatMoney(Number(item.raw.unitPrice), fonts);
            const amtVal =
              item.raw.quantity !== null && item.raw.quantity !== '' && item.raw.unitPrice !== null && item.raw.unitPrice !== ''
                ? Number(item.raw.quantity) * Number(item.raw.unitPrice)
                : null;
            doc.font(fonts.fontRegular).fontSize(8).fillColor(c.muted).text(pTxt, colRate, y + 5, { width: 60, align: 'right' });
            doc.font(fonts.fontBold).fontSize(8.5).fillColor(c.ink).text(amtVal === null ? '' : formatMoney(amtVal, fonts), colAmt, y + 5, {
              width: 72,
              align: 'right',
            });
          }
        }
        y += rowH;
        doc.save().lineWidth(0.4).strokeColor(c.border).moveTo(mainX, y).lineTo(mainX + mainW, y).stroke().restore();
      }
      y = Math.max(y, groupStartY + railLabelH + 8) + 18;
    });

    // ── OVERSIZED FULL-WIDTH SWISS TOTAL BAND ──
    if (!isQuote) {
      const { subtotal, taxRate, taxAmount, total } = computeDocTotals(invoice);
      ensureSpace(92);
      if (taxRate > 0) {
        doc.font(fonts.fontRegular).fontSize(8.5).fillColor(c.muted).text('Subtotal', mainX, y);
        doc.font(fonts.fontBold).fontSize(9).fillColor(c.ink).text(formatMoney(subtotal, fonts), mainX, y, { width: mainW, align: 'right' });
        y += 15;
        doc.font(fonts.fontRegular).fontSize(8.5).fillColor(c.muted).text(`Tax (${(taxRate * 100).toFixed(2)}%)`, mainX, y);
        doc.font(fonts.fontBold).fontSize(9).fillColor(c.ink).text(formatMoney(taxAmount, fonts), mainX, y, { width: mainW, align: 'right' });
        y += 18;
      }
      doc.save().lineWidth(2).strokeColor(c.ink).moveTo(margin, y).lineTo(pageW - margin, y).stroke().restore();
      y += 12;
      doc.font(fonts.fontBold).fontSize(8).fillColor(c.accentText ?? c.accent).text('TOTAL DUE', margin, y + 8, { characterSpacing: 1.5 });
      doc.font(fonts.fontBold).fontSize(26).fillColor(c.ink).text(formatMoney(total, fonts), margin, y, {
        width: contentW,
        align: 'right',
      });
      y += 42;
      doc.save().lineWidth(1).strokeColor(c.ink).moveTo(margin, y).lineTo(pageW - margin, y).stroke().restore();
      y += 22;
    }

    if (Array.isArray(invoice.timeline) && invoice.timeline.length > 0) {
      ensureSpace(40);
      drawRowLabel('03 / Schedule');
      for (const t of invoice.timeline) {
        if (!t.time && !t.label) continue;
        const timeH = doc.font(fonts.fontBold).fontSize(8.5).heightOfString(t.time || '-', { width: 68 });
        const labelH = doc.font(fonts.fontRegular).fontSize(9).heightOfString(t.label || '', { width: mainW - 74 });
        const entryH = Math.max(15, Math.max(timeH, labelH) + 5);
        ensureSpace(entryH);
        doc.font(fonts.fontBold).fontSize(8.5).fillColor(c.ink).text(t.time || '-', mainX, y, { width: 68 });
        doc.font(fonts.fontRegular).fontSize(9).fillColor(c.muted).text(t.label || '', mainX + 74, y, { width: mainW - 74 });
        y += entryH;
      }
      y += 14;
    }

    if (invoice.terms && invoice.terms.trim()) {
      const th = doc.font(fonts.fontRegular).fontSize(8.5).heightOfString(invoice.terms, { width: mainW, lineGap: 2 });
      ensureSpace(th + 20);
      drawRowLabel('Terms');
      doc.font(fonts.fontRegular).fontSize(8.5).fillColor(c.muted).text(invoice.terms, mainX, y, { width: mainW, lineGap: 2 });
      y = doc.y + 18;
    }
  }

  if (qr) {
    ensureSpace(88);
    doc.save().lineWidth(0.5).strokeColor(c.border).moveTo(margin, y).lineTo(pageW - margin, y).stroke().restore();
    y += 14;
    drawRowLabel('WhatsApp');
    doc.image(qr, mainX, y, { width: 58, height: 58 });
    doc.font(fonts.fontRegular).fontSize(8.5).fillColor(c.muted).text('Scan to reply directly on WhatsApp.', mainX + 70, y + 22);
  }

  doc.end();
}
