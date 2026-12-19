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

// LAYOUT 2: ROYAL DOSSIER (Full-bleed dark regal cover page + numbered 01/02/03 pearl proposal)
export async function renderRoyalDossier(res: Response, invoice: Invoice, theme: PdfTheme): Promise<void> {
  const filename = buildPdfFilename(invoice);
  const doc = startDoc(res, filename, invoice) as Doc;
  const fonts = resolveInterFonts(doc);
  const c = theme.colors;
  const { width: pageW, height: pageH } = doc.page;
  const margin = 44;
  const contentW = pageW - margin * 2;
  const isQuote = invoice.docType === 'quote';
  const isReceipt = invoice.docType === 'receipt';
  const qr = await buildWhatsAppQrBuffer(invoice);
  const titleFont = theme.fonts.headingBold.startsWith('Times') ? 'Times-Bold' : fonts.fontBold;

  const eventMeta =
    invoice.eventType && Object.prototype.hasOwnProperty.call(EVENT_META, invoice.eventType)
      ? EVENT_META[invoice.eventType]
      : undefined;

  // ── PAGE 1: FULL-BLEED DARK REGAL COVER ──
  const drawCover = () => {
    doc.save();
    doc.rect(0, 0, pageW, pageH).fill(c.cardBg);
    // Double architectural gold border frame
    doc.lineWidth(1.5).strokeColor(c.accent2).roundedRect(26, 26, pageW - 52, pageH - 52, 4).stroke();
    doc.lineWidth(0.6).strokeColor(c.accent2).strokeOpacity(0.55).roundedRect(34, 34, pageW - 68, pageH - 68, 2).stroke();
    doc.strokeOpacity(1);

    // Corner diamonds
    const corners: Array<[number, number]> = [
      [26, 26],
      [pageW - 26, 26],
      [26, pageH - 26],
      [pageW - 26, pageH - 26],
    ];
    for (const [cx, cy] of corners) {
      doc.fillColor(c.accent2);
      doc.moveTo(cx, cy - 5).lineTo(cx + 5, cy).lineTo(cx, cy + 5).lineTo(cx - 5, cy).closePath().fill();
    }

    // Centered logo crest medallion
    const crestSize = 86;
    const crestY = 128;
    doc.roundedRect(pageW / 2 - crestSize / 2, crestY, crestSize, crestSize, 14).fill('#FFFFFF');
    doc.lineWidth(1.5).strokeColor(c.accent2).roundedRect(pageW / 2 - crestSize / 2 - 4, crestY - 4, crestSize + 8, crestSize + 8, 16).stroke();
    drawIcon(doc, 'mlogo', pageW / 2 - crestSize / 2 + 10, crestY + 10, crestSize - 20);

    // Brand wordmark
    doc.font(fonts.fontBold).fontSize(10).fillColor(c.accent2).text((invoice.company?.name || 'M DECORATOR').toUpperCase(), 60, crestY + crestSize + 36, {
      width: pageW - 120,
      align: 'center',
      characterSpacing: 4,
    });

    // Hairline diamond divider
    const ruleY = crestY + crestSize + 64;
    doc.lineWidth(0.7).strokeColor(c.accent2).moveTo(pageW / 2 - 90, ruleY).lineTo(pageW / 2 - 10, ruleY).stroke();
    doc.moveTo(pageW / 2 + 10, ruleY).lineTo(pageW / 2 + 90, ruleY).stroke();
    doc.fillColor(c.accent2).moveTo(pageW / 2, ruleY - 4).lineTo(pageW / 2 + 4, ruleY).lineTo(pageW / 2, ruleY + 4).lineTo(pageW / 2 - 4, ruleY).closePath().fill();

    // Oversized Document Heading
    const docTitle = getDocShortHeading(invoice.docType);
    doc.font(titleFont).fontSize(docTitle.length > 10 ? 32 : 44).fillColor(c.cardText).text(docTitle, 50, ruleY + 34, {
      width: pageW - 100,
      align: 'center',
      characterSpacing: 3,
    });

    if (eventMeta) {
      doc.font(fonts.fontRegular).fontSize(12).fillColor(c.accent2).text(eventMeta.label.toUpperCase(), 60, doc.y + 10, {
        width: pageW - 120,
        align: 'center',
        characterSpacing: 2.5,
      });
    }

    // Framed client nameplate plaque
    const clientLines = getClientDisplayLines(invoice);
    if (clientLines.length > 0) {
      const plaqueW = Math.min(360, pageW - 120);
      const plaqueX = pageW / 2 - plaqueW / 2;
      const plaqueY = Math.max(doc.y + 44, 440);
      doc.lineWidth(0.9).strokeColor(c.accent2).roundedRect(plaqueX, plaqueY, plaqueW, 74, 4).stroke();
      doc.font(fonts.fontBold).fontSize(7.5).fillColor(c.accent2).text('PREPARED EXCLUSIVELY FOR', plaqueX + 16, plaqueY + 16, {
        width: plaqueW - 32,
        align: 'center',
        characterSpacing: 2,
      });
      doc.font(titleFont).fontSize(20).fillColor(c.cardText).text(clientLines[0], plaqueX + 16, plaqueY + 34, {
        width: plaqueW - 32,
        align: 'center',
        ellipsis: true,
        lineBreak: false,
      });
    }

    // Bottom 3-column metadata band inside dark cover
    const footY = pageH - 122;
    doc.lineWidth(0.6).strokeColor(c.accent2).strokeOpacity(0.5).moveTo(56, footY).lineTo(pageW - 56, footY).stroke();
    doc.strokeOpacity(1);

    const cols = [
      { label: getNumberLabel(invoice.docType).toUpperCase(), value: invoice.invoiceNumber || '-' },
      { label: getDateLabel(invoice.docType).toUpperCase(), value: formatDateDMY(invoice.invoiceDate) },
      invoice.dueDate && !isReceipt
        ? { label: isQuote ? 'VALID UNTIL' : 'DUE DATE', value: formatDateDMY(invoice.dueDate) }
        : { label: 'CONTACT', value: invoice.company?.phone || '-' },
    ];
    const cw = (pageW - 112) / cols.length;
    cols.forEach((col, i) => {
      const cx = 56 + i * cw;
      doc.font(fonts.fontBold).fontSize(7).fillColor(c.accent2).text(col.label, cx, footY + 18, {
        width: cw,
        align: 'center',
        characterSpacing: 1.5,
      });
      doc.font(fonts.fontBold).fontSize(11).fillColor(c.cardText).text(col.value, cx, footY + 32, {
        width: cw,
        align: 'center',
      });
    });
    doc.restore();
  };

  // Running top bar for inside pages
  const paintInsidePage = () => {
    doc.save();
    doc.rect(0, 0, pageW, pageH).fill(c.bg);
    doc.rect(0, 0, pageW, 44).fill(c.cardBg);
    doc.rect(0, 44, pageW, 2).fill(c.accent2);
    doc.roundedRect(margin, 8, 28, 28, 5).fill('#FFFFFF');
    drawIcon(doc, 'mlogo', margin + 2, 10, 24);
    doc.font(fonts.fontBold).fontSize(9.5).fillColor(c.cardText).text(invoice.company?.name || 'M DECORATOR', margin + 36, 17, {
      lineBreak: false,
    });
    doc.font(fonts.fontRegular).fontSize(8.5).fillColor(c.accent2).text(`${getDocShortHeading(invoice.docType)}  ·  ${invoice.invoiceNumber || ''}`, margin, 17, {
      width: contentW,
      align: 'right',
      lineBreak: false,
    });
    doc.restore();
  };

  if (!isReceipt) {
    drawCover();
    doc.addPage();
  }
  doc.on('pageAdded', paintInsidePage);
  paintInsidePage();

  let y = 70;
  const ensureSpace = (needed: number) => {
    if (y + needed > pageH - PAGE_BOTTOM_RESERVE) {
      doc.addPage();
      y = 70;
    }
  };

  const drawSectionHead = (num: string, title: string) => {
    ensureSpace(38);
    doc.font(fonts.fontBold).fontSize(8.5).fillColor(c.accent2).text(num, margin, y + 2, { characterSpacing: 1.2, lineBreak: false });
    doc.font(titleFont).fontSize(13).fillColor(c.ink).text(title, margin + 26, y - 2, { width: contentW - 26, characterSpacing: 0.8 });
    y += 20;
    doc.save().lineWidth(0.75).strokeColor(c.accent2).moveTo(margin, y).lineTo(margin + 54, y).stroke();
    doc.strokeColor(c.border).moveTo(margin + 54, y).lineTo(margin + contentW, y).stroke().restore();
    y += 14;
  };

  // Section 01: Client & Company
  drawSectionHead('01', isReceipt ? 'Receipt Summary' : 'Client & Studio Details');
  const halfW = (contentW - 24) / 2;
  const clientLines = getClientDisplayLines(invoice);
  const compLines = getCompanyDisplayLines(invoice);
  doc.font(fonts.fontBold).fontSize(7.5).fillColor(c.muted).text('PREPARED FOR', margin, y, { characterSpacing: 1 });
  doc.text('ISSUED BY', margin + halfW + 24, y, { characterSpacing: 1 });
  y += 13;
  doc.font(fonts.fontBold).fontSize(11).fillColor(c.ink).text(clientLines[0] || 'Client', margin, y, { width: halfW });
  const ly1 = doc.y;
  doc.font(fonts.fontBold).fontSize(11).fillColor(c.ink).text(compLines[0], margin + halfW + 24, y, { width: halfW });
  const ry1 = doc.y;
  doc.font(fonts.fontRegular).fontSize(9).fillColor(c.muted);
  if (clientLines.length > 1) doc.text(clientLines.slice(1).join('\n'), margin, ly1 + 3, { width: halfW, lineGap: 2 });
  const ly2 = doc.y;
  if (compLines.length > 1) doc.text(compLines.slice(1).join('\n'), margin + halfW + 24, ry1 + 3, { width: halfW, lineGap: 2 });
  y = Math.max(ly2, doc.y) + 26;

  if (isReceipt) {
    const pay = invoice.payment;
    doc.save();
    doc.roundedRect(margin, y, contentW, 86, 6).fill(c.cardBg);
    doc.font(fonts.fontBold).fontSize(8).fillColor(c.accent2).text('PAYMENT RECEIVED', margin + 22, y + 18, { characterSpacing: 1.5 });
    doc.font(fonts.fontBold).fontSize(26).fillColor(c.cardText).text(formatMoney(Number(pay?.amount) || 0, fonts), margin + 22, y + 34, {
      width: 220,
      lineBreak: false,
    });
    doc.font(fonts.fontRegular).fontSize(9).fillColor(c.accent2).text(`${pay?.type || '-'}  ·  ${pay?.method || '-'}  ·  ${formatDateDMY(pay?.date)}`, margin + 248, y + 40, {
      width: contentW - 270,
      align: 'right',
    });
    doc.restore();
    y += 110;
  } else {
    // Section 02: Numbered Scope of Work
    drawSectionHead('02', 'Scope of Work');
    const groups = groupInvoiceItems(invoice);
    let rowCounter = 1;
    const colNumW = 28;
    const quoteQtyW = 42;
    const quoteTypeW = 138;
    const colQty = isQuote ? margin + contentW - quoteQtyW : margin + contentW - 196;
    const quoteTypeX = colQty - quoteTypeW - 10;
    const colRate = margin + contentW - 146;
    const colAmt = margin + contentW - 76;

    for (const group of groups) {
      ensureSpace(44);
      doc.save().roundedRect(margin, y, contentW, 22, 3).fill(c.accentSoft).restore();
      doc.font(fonts.fontBold).fontSize(8.5).fillColor(c.accentText ?? c.accent).text(group.category.toUpperCase(), margin + 10, y + 7, {
        width: contentW - 20,
        characterSpacing: 1.2,
        ellipsis: true,
        lineBreak: false,
      });
      y += 28;

      for (const item of group.items) {
        const descW = (isQuote ? quoteTypeX : colQty) - (margin + colNumW) - 10;
        const typeTxt = item.type || (item.raw.showHyphen ? '-' : '');
        const qtyTxt = getQtyText(item, isQuote);
        const nameH = doc.font(fonts.fontRegular).fontSize(9.5).heightOfString(item.name, { width: descW });
        const typeH = isQuote && typeTxt ? doc.font(fonts.fontRegular).fontSize(8.5).heightOfString(typeTxt, { width: quoteTypeW }) : 0;
        const qtyH = doc.font(isQuote ? fonts.fontBold : fonts.fontRegular).fontSize(isQuote ? 9.5 : 9).heightOfString(qtyTxt || '0', { width: isQuote ? quoteQtyW : 42 });
        const rowH = Math.max(24, Math.max(nameH, typeH, qtyH) + 12);
        ensureSpace(rowH);

        doc.font(fonts.fontBold).fontSize(8).fillColor(c.accent2).text(String(rowCounter).padStart(2, '0'), margin + 6, y + 6, { lineBreak: false });
        rowCounter += 1;

        doc.font(fonts.fontRegular).fontSize(9.5).fillColor(c.ink).text(item.name, margin + colNumW, y + 5, { width: descW });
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
            doc.font(fonts.fontBold).fontSize(9).fillColor(c.ink).text(amtVal === null ? (item.raw.showHyphen ? '-' : '') : formatMoney(amtVal, fonts), colAmt, y + 5, {
              width: 76,
              align: 'right',
            });
          } else {
            doc.font(fonts.fontRegular).fontSize(9).fillColor(c.muted).text('-', colAmt, y + 5, { width: 76, align: 'right' });
          }
        }

        y += rowH;
        doc.save().lineWidth(0.45).strokeColor(c.border).moveTo(margin, y).lineTo(margin + contentW, y).stroke().restore();
      }
      y += 20;
    }

    // Section 03: Split Closing Bar (QR Left + Investment Summary Plaque Right)
    if (!isQuote || qr) {
      drawSectionHead('03', isQuote ? 'Connect With Us' : 'Investment Summary');
      const blockH = Math.max(qr ? 94 : 62, !isQuote ? 92 : 62);
      ensureSpace(blockH + 16);

      if (qr) {
        const qSize = 72;
        doc.save();
        doc.roundedRect(margin, y, 224, blockH, 6).fill(c.paper);
        doc.lineWidth(0.8).strokeColor(c.border).roundedRect(margin, y, 224, blockH, 6).stroke();
        doc.image(qr, margin + 12, y + (blockH - qSize) / 2, { width: qSize, height: qSize });
        doc.font(fonts.fontBold).fontSize(9.5).fillColor(c.ink).text('WhatsApp Direct', margin + qSize + 24, y + 26, { width: 120 });
        doc.font(fonts.fontRegular).fontSize(8).fillColor(c.muted).text('Scan to discuss this proposal with us.', margin + qSize + 24, y + 42, { width: 118 });
        doc.restore();
      }

      if (!isQuote) {
        const { subtotal, taxRate, taxAmount, total } = computeDocTotals(invoice);
        const pw = qr ? contentW - 240 : Math.min(280, contentW);
        const px = margin + contentW - pw;
        doc.save();
        doc.roundedRect(px, y, pw, blockH, 6).fill(c.cardBg);
        let py = y + 18;
        if (taxRate > 0) {
          doc.font(fonts.fontRegular).fontSize(8.5).fillColor(c.cardText).fillOpacity(0.78).text('Subtotal', px + 18, py);
          doc.fillOpacity(1).font(fonts.fontBold).text(formatMoney(subtotal, fonts), px + 18, py, { width: pw - 36, align: 'right' });
          py += 16;
          doc.font(fonts.fontRegular).fillOpacity(0.78).text(`Tax (${(taxRate * 100).toFixed(2)}%)`, px + 18, py);
          doc.fillOpacity(1).font(fonts.fontBold).text(formatMoney(taxAmount, fonts), px + 18, py, { width: pw - 36, align: 'right' });
          py += 20;
        } else {
          py = y + 28;
        }
        doc.font(fonts.fontBold).fontSize(8.5).fillColor(c.accent2).text('GRAND TOTAL', px + 18, py, { characterSpacing: 1.2 });
        doc.font(fonts.fontBold).fontSize(19).fillColor(c.cardText).text(formatMoney(total, fonts), px + 18, py - 5, {
          width: pw - 36,
          align: 'right',
        });
        doc.restore();
      }
      y += blockH + 22;
    }

    const hasSchedule = (Array.isArray(invoice.timeline) && invoice.timeline.length > 0) || Boolean(invoice.terms?.trim());
    if (hasSchedule) {
      drawSectionHead(isQuote && !qr ? '03' : '04', 'Schedule & Terms');
      if (Array.isArray(invoice.timeline) && invoice.timeline.length > 0) {
        for (const t of invoice.timeline) {
          if (!t.time && !t.label) continue;
          const timeH = doc.font(fonts.fontBold).fontSize(9).heightOfString(t.time || '-', { width: 72 });
          const labelH = doc.font(fonts.fontRegular).fontSize(9.5).heightOfString(t.label || '', { width: contentW - 78 });
          const entryH = Math.max(16, Math.max(timeH, labelH) + 6);
          ensureSpace(entryH);
          doc.font(fonts.fontBold).fontSize(9).fillColor(c.accentText ?? c.accent).text(t.time || '-', margin, y, { width: 72 });
          doc.font(fonts.fontRegular).fontSize(9.5).fillColor(c.ink).text(t.label || '', margin + 78, y, { width: contentW - 78 });
          y += entryH;
        }
        y += 8;
      }
      if (invoice.terms && invoice.terms.trim()) {
        const termsH = doc.font(fonts.fontRegular).fontSize(8.5).heightOfString(invoice.terms, { width: contentW, lineGap: 2 });
        ensureSpace(termsH + 20);
        doc.font(fonts.fontRegular).fontSize(8.5).fillColor(c.muted).text(invoice.terms, margin, y, { width: contentW, lineGap: 2 });
      }
    }
  }

  doc.end();
}
