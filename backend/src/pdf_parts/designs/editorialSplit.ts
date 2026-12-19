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

// LAYOUT 1: EDITORIAL SPLIT (Full-height dark vertical sidebar + open warm-ivory ledger)
export async function renderEditorialSplit(res: Response, invoice: Invoice, theme: PdfTheme): Promise<void> {
  const filename = buildPdfFilename(invoice);
  const doc = startDoc(res, filename, invoice) as Doc;
  const fonts = resolveInterFonts(doc);
  const c = theme.colors;
  const { width: pageW, height: pageH } = doc.page;
  const sidebarW = 168;
  const railBg = c.cardBg;
  const railInk = c.cardText;
  const railAccent = c.accent2;
  const bodyX = sidebarW + 30;
  const bodyW = pageW - sidebarW - 58;
  const isQuote = invoice.docType === 'quote';
  const isReceipt = invoice.docType === 'receipt';
  const qr = await buildWhatsAppQrBuffer(invoice);

  const eventMeta =
    invoice.eventType && Object.prototype.hasOwnProperty.call(EVENT_META, invoice.eventType)
      ? EVENT_META[invoice.eventType]
      : undefined;

  const paintShell = (isFirstPage: boolean) => {
    const prevBottom = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;
    doc.save();
    // Main right ivory canvas
    doc.rect(0, 0, pageW, pageH).fill(c.bg);
    // Full-height architectural dark left rail
    doc.rect(0, 0, sidebarW, pageH).fill(railBg);
    // Thin vertical gold/accent seam between rail and canvas
    doc.rect(sidebarW, 0, 2, pageH).fill(railAccent);

    // Logo badge at top of rail
    const chipSize = isFirstPage ? 58 : 38;
    const chipX = 24;
    const chipY = 30;
    doc.roundedRect(chipX, chipY, chipSize, chipSize, 8).fill('#FFFFFF');
    drawIcon(doc, 'mlogo', chipX + 6, chipY + 6, chipSize - 12);

    if (isFirstPage) {
      doc.font(fonts.fontBold).fontSize(12).fillColor(railInk).text(invoice.company?.name || 'M DECORATOR', 24, chipY + chipSize + 14, {
        width: sidebarW - 44,
      });
      if (eventMeta) {
        doc.font(fonts.fontRegular).fontSize(8).fillColor(railAccent).text(eventMeta.label.toUpperCase(), 24, doc.y + 4, {
          width: sidebarW - 44,
          characterSpacing: 1,
        });
      }

      // Meta stack inside left rail
      let my = 186;
      const addRailMeta = (label: string, value: string) => {
        doc.font(fonts.fontBold).fontSize(7).fillColor(railAccent).text(label.toUpperCase(), 24, my, {
          width: sidebarW - 44,
          characterSpacing: 1.2,
        });
        doc.font(fonts.fontBold).fontSize(10).fillColor(railInk).text(value, 24, my + 11, {
          width: sidebarW - 44,
        });
        my = doc.y + 18;
      };

      addRailMeta(getNumberLabel(invoice.docType), invoice.invoiceNumber || '-');
      addRailMeta(getDateLabel(invoice.docType), formatDateDMY(invoice.invoiceDate));
      if (invoice.dueDate && !isReceipt) {
        addRailMeta(isQuote ? 'Valid Until' : 'Due Date', formatDateDMY(invoice.dueDate));
      }
      if (invoice.payment?.method && isReceipt) {
        addRailMeta('Method', invoice.payment.method);
      }

      // Subtle divider above contact block
      const footBaseY = pageH - (qr ? 210 : 120);
      doc.lineWidth(0.6).strokeColor(railAccent).strokeOpacity(0.45).moveTo(24, footBaseY).lineTo(sidebarW - 24, footBaseY).stroke();
      doc.strokeOpacity(1);

      if (qr) {
        const qrSize = 72;
        doc.roundedRect(24, footBaseY + 14, qrSize + 8, qrSize + 8, 6).fill('#FFFFFF');
        doc.image(qr, 28, footBaseY + 18, { width: qrSize, height: qrSize });
        doc.font(fonts.fontBold).fontSize(7).fillColor(railAccent).text('WHATSAPP', 24, footBaseY + qrSize + 28, {
          characterSpacing: 1,
        });
        doc.font(fonts.fontRegular).fontSize(7.5).fillColor(railInk).fillOpacity(0.8).text('Scan to chat', 24, footBaseY + qrSize + 38);
        doc.fillOpacity(1);
      }

      const compLines = getCompanyDisplayLines(invoice).slice(1);
      if (compLines.length > 0) {
        doc.font(fonts.fontRegular).fontSize(7.5).fillColor(railInk).fillOpacity(0.75);
        doc.text(compLines.join('\n'), 24, pageH - 76, { width: sidebarW - 40, height: 54, ellipsis: true, lineGap: 2 });
        doc.fillOpacity(1);
      }
    } else {
      doc.font(fonts.fontBold).fontSize(8.5).fillColor(railInk).text(invoice.company?.name || '', 24, chipY + chipSize + 10, {
        width: sidebarW - 44,
      });
      doc.font(fonts.fontRegular).fontSize(7.5).fillColor(railAccent).text(invoice.invoiceNumber || '', 24, doc.y + 4, {
        width: sidebarW - 44,
      });
    }
    doc.restore();
    doc.page.margins.bottom = prevBottom;
  };

  let pageNum = 1;
  doc.on('pageAdded', () => {
    pageNum += 1;
    paintShell(false);
  });
  paintShell(true);

  // --- Right Content Canvas Header ---
  let y = 38;
  const heading = getDocShortHeading(invoice.docType);
  const titleFont = theme.fonts.headingBold.startsWith('Times') ? 'Times-Bold' : fonts.fontBold;
  doc.font(fonts.fontBold).fontSize(8).fillColor(c.accentText ?? c.accent).text('STUDIO PROPOSAL', bodyX, y, {
    characterSpacing: 2,
  });
  y += 14;
  doc.font(titleFont).fontSize(heading.length > 10 ? 24 : 32).fillColor(c.ink).text(heading, bodyX, y, {
    width: bodyW,
    characterSpacing: 1.5,
  });
  y = doc.y + 10;
  // Asymmetric accent bar + hairline rule
  doc.save();
  doc.rect(bodyX, y, 48, 2.5).fill(c.accent2);
  doc.lineWidth(0.75).strokeColor(c.border).moveTo(bodyX + 48, y + 1.25).lineTo(bodyX + bodyW, y + 1.25).stroke();
  doc.restore();
  y += 22;

  // Client Block
  const clientLines = getClientDisplayLines(invoice);
  if (clientLines.length > 0) {
    doc.font(fonts.fontBold).fontSize(7.5).fillColor(c.muted).text('PREPARED FOR', bodyX, y, { characterSpacing: 1.4 });
    y += 13;
    doc.font(fonts.fontBold).fontSize(13).fillColor(c.ink).text(clientLines[0], bodyX, y, { width: bodyW });
    y = doc.y + 3;
    if (clientLines.length > 1) {
      doc.font(fonts.fontRegular).fontSize(9).fillColor(c.muted).text(clientLines.slice(1).join('  ·  '), bodyX, y, {
        width: bodyW,
        lineGap: 2,
      });
      y = doc.y;
    }
    y += 22;
  }

  // Receipt Body
  if (isReceipt) {
    const pay = invoice.payment;
    const amt = Number(pay?.amount) || 0;
    doc.save();
    doc.rect(bodyX, y, bodyW, 92).fill(c.accentSoft);
    doc.rect(bodyX, y, bodyW, 3).fill(c.accent2);
    doc.font(fonts.fontBold).fontSize(8).fillColor(c.accentText ?? c.accent).text('AMOUNT RECEIVED', bodyX + 20, y + 20, {
      characterSpacing: 1.4,
    });
    doc.font(fonts.fontBold).fontSize(28).fillColor(c.ink).text(formatMoney(amt, fonts), bodyX + 20, y + 36, {
      width: bodyW - 40,
    });
    doc.restore();
    y += 116;

    const pairs = [
      ['Payment Type', pay?.type || '-'],
      ['Payment Method', pay?.method || '-'],
      ['Received Date', formatDateDMY(pay?.date)],
      ['Document Ref', invoice.invoiceNumber || '-'],
    ];
    for (const [k, v] of pairs) {
      const kH = doc.font(fonts.fontRegular).fontSize(9).heightOfString(k, { width: bodyW * 0.45 });
      const vH = doc.font(fonts.fontBold).fontSize(10).heightOfString(v, { width: bodyW * 0.55, align: 'right' });
      const pairH = Math.max(20, Math.max(kH, vH) + 8);
      doc.font(fonts.fontRegular).fontSize(9).fillColor(c.muted).text(k, bodyX, y, { width: bodyW * 0.45 });
      doc.font(fonts.fontBold).fontSize(10).fillColor(c.ink).text(v, bodyX + bodyW * 0.45, y, { width: bodyW * 0.55, align: 'right' });
      y += pairH;
      doc.save().lineWidth(0.5).strokeColor(c.border).moveTo(bodyX, y).lineTo(bodyX + bodyW, y).stroke().restore();
      y += 10;
    }
  } else {
    // Open editorial ledger
    const groups = groupInvoiceItems(invoice);
    const quoteQtyW = 42;
    const quoteTypeW = 122;
    const colQty = isQuote ? bodyX + bodyW - quoteQtyW : bodyX + bodyW - 196;
    const quoteTypeX = colQty - quoteTypeW - 8;
    const colRate = bodyX + bodyW - 146;
    const colAmt = bodyX + bodyW - 76;

    const ensureSpace = (needed: number) => {
      if (y + needed > pageH - PAGE_BOTTOM_RESERVE) {
        doc.addPage();
        y = 42;
      }
    };

    for (const group of groups) {
      const catText = group.category.toUpperCase();
      const catH = doc.font(fonts.fontBold).fontSize(8.5).heightOfString(catText, { width: bodyW, characterSpacing: 1.5 });
      ensureSpace(catH + 40);
      doc.font(fonts.fontBold).fontSize(8.5).fillColor(c.accentText ?? c.accent).text(catText, bodyX, y, {
        width: bodyW,
        characterSpacing: 1.5,
      });
      y += catH + 6;
      doc.save().lineWidth(1).strokeColor(c.ink).moveTo(bodyX, y).lineTo(bodyX + bodyW, y).stroke().restore();
      y += 7;

      // Sub column labels
      doc.font(fonts.fontBold).fontSize(7).fillColor(c.muted);
      doc.text('SERVICE', bodyX, y, { characterSpacing: 0.8 });
      if (isQuote) {
        doc.text('NOTE / TYPE', quoteTypeX, y, { width: quoteTypeW, characterSpacing: 0.8 });
        doc.text('QTY', colQty, y, { width: quoteQtyW, align: 'right', characterSpacing: 0.8 });
      } else {
        doc.text('QTY', colQty, y, { width: 42, align: 'right', characterSpacing: 0.8 });
        doc.text('RATE', colRate, y, { width: 64, align: 'right', characterSpacing: 0.8 });
        doc.text('AMOUNT', colAmt, y, { width: 76, align: 'right', characterSpacing: 0.8 });
      }
      y += 16;

      for (const item of group.items) {
        const descW = isQuote ? quoteTypeX - bodyX - 8 : colQty - bodyX - 8;
        const typeTxt = item.type || (item.raw.showHyphen ? '-' : '');
        const qtyTxt = getQtyText(item, isQuote);
        const nameH = doc.font(fonts.fontRegular).fontSize(9.5).heightOfString(item.name, { width: descW });
        const typeH = isQuote && typeTxt ? doc.font(fonts.fontRegular).fontSize(8.5).heightOfString(typeTxt, { width: quoteTypeW }) : 0;
        const qtyH = doc.font(isQuote ? fonts.fontBold : fonts.fontRegular).fontSize(isQuote ? 9.5 : 9).heightOfString(qtyTxt || '0', { width: isQuote ? quoteQtyW : 42 });
        const rowH = Math.max(22, Math.max(nameH, typeH, qtyH) + 12);
        ensureSpace(rowH);

        doc.font(fonts.fontRegular).fontSize(9.5).fillColor(c.ink).text(item.name, bodyX, y + 5, { width: descW });
        if (isQuote) {
          doc.font(fonts.fontRegular).fontSize(8.5).fillColor(c.muted).text(typeTxt, quoteTypeX, y + 5, { width: quoteTypeW });
          doc.font(fonts.fontBold).fontSize(9.5).fillColor(c.ink).text(qtyTxt, colQty, y + 5, {
            width: quoteQtyW,
            align: 'right',
          });
        } else {
          doc.font(fonts.fontRegular).fontSize(9).fillColor(c.muted).text(qtyTxt, colQty, y + 5, { width: 42, align: 'right' });
          if (!item.raw.hideAmount) {
            const pTxt =
              item.raw.unitPrice === null || item.raw.unitPrice === '' || item.raw.unitPrice === undefined
                ? item.raw.showHyphen
                  ? '-'
                  : ''
                : formatMoney(Number(item.raw.unitPrice), fonts);
            const amtVal =
              item.raw.quantity !== null && item.raw.quantity !== '' && item.raw.unitPrice !== null && item.raw.unitPrice !== ''
                ? Number(item.raw.quantity) * Number(item.raw.unitPrice)
                : null;
            doc.font(fonts.fontRegular).fontSize(8.5).fillColor(c.muted).text(pTxt, colRate, y + 5, { width: 64, align: 'right' });
            doc
              .font(fonts.fontBold)
              .fontSize(9)
              .fillColor(c.ink)
              .text(amtVal === null ? (item.raw.showHyphen ? '-' : '') : formatMoney(amtVal, fonts), colAmt, y + 5, {
                width: 76,
                align: 'right',
              });
          } else {
            doc.font(fonts.fontRegular).fontSize(9).fillColor(c.muted).text('-', colAmt, y + 5, { width: 76, align: 'right' });
          }
        }
        y += rowH;
        doc.save().lineWidth(0.4).strokeColor(c.border).moveTo(bodyX, y).lineTo(bodyX + bodyW, y).stroke().restore();
      }
      y += 18;
    }

    if (!isQuote) {
      const { subtotal, taxRate, taxAmount, total } = computeDocTotals(invoice);
      ensureSpace(taxRate > 0 ? 84 : 52);
      const totW = 210;
      const totX = bodyX + bodyW - totW;
      if (taxRate > 0) {
        doc.font(fonts.fontRegular).fontSize(9).fillColor(c.muted).text('Subtotal', totX, y);
        doc.font(fonts.fontBold).fontSize(9.5).fillColor(c.ink).text(formatMoney(subtotal, fonts), totX, y, {
          width: totW,
          align: 'right',
        });
        y += 16;
        doc.font(fonts.fontRegular).fontSize(9).fillColor(c.muted).text(`Tax (${(taxRate * 100).toFixed(2)}%)`, totX, y);
        doc.font(fonts.fontBold).fontSize(9.5).fillColor(c.ink).text(formatMoney(taxAmount, fonts), totX, y, {
          width: totW,
          align: 'right',
        });
        y += 18;
      }
      doc.save().lineWidth(1.5).strokeColor(c.ink).moveTo(totX, y).lineTo(bodyX + bodyW, y).stroke().restore();
      y += 8;
      doc.font(fonts.fontBold).fontSize(9).fillColor(c.muted).text('TOTAL', totX, y + 3, { characterSpacing: 1.5 });
      doc.font(fonts.fontBold).fontSize(18).fillColor(c.ink).text(formatMoney(total, fonts), totX, y - 2, {
        width: totW,
        align: 'right',
      });
      y += 30;
      doc.save().lineWidth(0.75).strokeColor(c.accent2).moveTo(totX, y).lineTo(bodyX + bodyW, y).stroke().restore();
      y += 22;
    }

    if (Array.isArray(invoice.timeline) && invoice.timeline.length > 0) {
      ensureSpace(44);
      doc.font(fonts.fontBold).fontSize(8).fillColor(c.accentText ?? c.accent).text('EVENT TIMELINE', bodyX, y, {
        characterSpacing: 1.4,
      });
      y += 16;
      for (const t of invoice.timeline) {
        if (!t.time && !t.label) continue;
        const timeH = doc.font(fonts.fontBold).fontSize(8.5).heightOfString(t.time || '-', { width: 68 });
        const labelH = doc.font(fonts.fontRegular).fontSize(9).heightOfString(t.label || '', { width: bodyW - 74 });
        const entryH = Math.max(15, Math.max(timeH, labelH) + 5);
        ensureSpace(entryH);
        doc.font(fonts.fontBold).fontSize(8.5).fillColor(c.ink).text(t.time || '-', bodyX, y, { width: 68 });
        doc.font(fonts.fontRegular).fontSize(9).fillColor(c.muted).text(t.label || '', bodyX + 74, y, { width: bodyW - 74 });
        y += entryH;
      }
      y += 10;
    }

    if (invoice.terms && invoice.terms.trim()) {
      const th = doc.font(fonts.fontRegular).fontSize(8.5).heightOfString(invoice.terms, { width: bodyW, lineGap: 2 });
      ensureSpace(th + 28);
      doc.font(fonts.fontBold).fontSize(8).fillColor(c.accentText ?? c.accent).text('TERMS & CONDITIONS', bodyX, y, {
        characterSpacing: 1.4,
      });
      y += 14;
      doc.font(fonts.fontRegular).fontSize(8.5).fillColor(c.muted).text(invoice.terms, bodyX, y, { width: bodyW, lineGap: 2 });
    }
  }

  // Subtle closing line anchored at bottom of right canvas (temporarily zero bottom margin so PDFKit never spawns a ghost page)
  const prevBottom = doc.page.margins.bottom;
  doc.page.margins.bottom = 0;
  const footY = pageH - 38;
  doc.font(fonts.fontRegular).fontSize(8).fillColor(c.muted);
  doc.text(`Thank you for choosing ${invoice.company?.name || 'M Decorator'}  ·  Page ${pageNum}`, bodyX, footY, {
    width: bodyW,
    align: 'right',
    lineBreak: false,
  });
  doc.page.margins.bottom = prevBottom;

  doc.end();
}
