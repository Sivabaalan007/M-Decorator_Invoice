import { EVENT_META, type Invoice } from '@m-decorator/shared';
import {
  startDoc,
  resolveInterFonts,
  buildPdfFilename,
  getHeading,
  getNumberLabel,
  getDateLabel,
  formatCurrencyPdf,
  PAGE_BOTTOM_RESERVE,
  drawIcon,
} from './pdf_parts/utils.js';

export function generateInvoicePdfModern(res: any, invoice: Invoice) {
  const filename = buildPdfFilename(invoice);
  const doc = startDoc(res, filename, invoice);
  const pageWidth = (doc as any).page.width as number;
  const pageHeight = (doc as any).page.height as number;
  // Use bundled Inter TTF for crisp modern typography & native INR ₹ symbol support
  const fonts = resolveInterFonts(doc);

  const margin = 44;
  const contentWidth = pageWidth - margin * 2;
  let y = margin;

  // Modern Swiss-editorial neutral palette
  const bgPaper = '#FBFBF9';
  const white = '#FFFFFF';
  const ink = '#121316';
  const muted = '#5C626E';
  const border = '#E2E5E9';
  const softBg = '#F3F4F6';

  const formatDateModern = (dateStr?: string | null) => {
    if (!dateStr) return '-';
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr);
    if (match) return `${match[3]}-${match[2]}-${match[1]}`;
    return dateStr;
  };

  const formatCur = (n: number) => formatCurrencyPdf(n, fonts.fontRegular);

  const paintModernPage = () => {
    doc.save();
    doc.rect(0, 0, pageWidth, pageHeight).fill(bgPaper);
    doc.rect(0, 0, pageWidth, 6).fill(ink);
    doc.restore();
  };

  doc.on('pageAdded', paintModernPage);
  paintModernPage();

  // --- Header (balanced editorial grid, zero diagonal gimmick) ---
  const logoBoxSize = 56;
  const logoSize = 38;
  doc.save();
  doc.roundedRect(margin, y, logoBoxSize, logoBoxSize, 10).fill(white);
  doc.lineWidth(0.9).strokeColor(border).roundedRect(margin, y, logoBoxSize, logoBoxSize, 10).stroke();
  drawIcon(doc, 'mlogo', margin + (logoBoxSize - logoSize) / 2, y + (logoBoxSize - logoSize) / 2, logoSize);
  doc.restore();

  doc.font(fonts.fontBold).fontSize(15).fillColor(ink);
  doc.text(invoice.company?.name || 'Company', margin + logoBoxSize + 14, y + 10, {
    width: contentWidth * 0.45,
    lineBreak: false,
    ellipsis: true,
  });
  const eventMeta =
    invoice.eventType && Object.prototype.hasOwnProperty.call(EVENT_META, invoice.eventType)
      ? EVENT_META[invoice.eventType]
      : undefined;
  doc.font(fonts.fontRegular).fontSize(9).fillColor(muted);
  doc.text(eventMeta ? eventMeta.label : 'Event Decoration & Styling', margin + logoBoxSize + 14, y + 30, {
    width: contentWidth * 0.45,
    lineBreak: false,
  });

  doc.font(fonts.fontBold).fontSize(26).fillColor(ink);
  doc.text(getHeading(invoice.docType).toUpperCase(), margin, y + 12, {
    align: 'right',
    width: contentWidth,
    characterSpacing: 2.5,
    lineBreak: false,
  });

  y += logoBoxSize + 24;
  doc.save().lineWidth(1).strokeColor(ink).moveTo(margin, y).lineTo(margin + contentWidth, y).stroke().restore();
  y += 22;

  // --- Dynamic Meta Strip (no empty center gap when dueDate is absent) ---
  const metaItems: Array<{ label: string; value: string }> = [
    { label: getNumberLabel(invoice.docType).toUpperCase(), value: invoice.invoiceNumber || '-' },
    { label: getDateLabel(invoice.docType).toUpperCase(), value: formatDateModern(invoice.invoiceDate) },
  ];
  if (invoice.dueDate && invoice.docType !== 'receipt') {
    metaItems.push({
      label: invoice.docType === 'quote' ? 'VALID UNTIL' : 'DUE DATE',
      value: formatDateModern(invoice.dueDate),
    });
  }
  const metaColW = contentWidth / metaItems.length;
  doc.save();
  doc.roundedRect(margin, y, contentWidth, 54, 8).fill(ink);
  metaItems.forEach((m, i) => {
    const mx = margin + metaColW * i + 20;
    const align = i === metaItems.length - 1 && metaItems.length > 1 ? 'right' : 'left';
    const mw = metaColW - 40;
    doc.font(fonts.fontBold).fontSize(7.5).fillColor('#9CA3AF').text(m.label, mx, y + 14, {
      width: mw,
      align,
      characterSpacing: 1.2,
    });
    doc.font(fonts.fontBold).fontSize(11).fillColor('#F9FAFB').text(m.value, mx, y + 28, {
      width: mw,
      align,
    });
  });
  doc.restore();
  y += 74;

  // --- Two-Column Address Grid ---
  const colW = (contentWidth - 36) / 2;
  let leftY = y;
  let rightY = y;

  doc.font(fonts.fontBold).fontSize(8).fillColor(muted).text('FROM', margin, leftY, { characterSpacing: 1.2 });
  leftY += 14;
  doc.font(fonts.fontBold).fontSize(11).fillColor(ink).text(invoice.company?.name || 'Company', margin, leftY, { width: colW });
  leftY = doc.y + 4;
  doc.font(fonts.fontRegular).fontSize(9).fillColor(muted);
  if (invoice.company?.address) {
    doc.text(invoice.company.address, margin, leftY, { width: colW, lineGap: 2 });
    leftY = doc.y + 3;
  }
  if (invoice.company?.phone) {
    doc.text(invoice.company.phone, margin, leftY, { width: colW });
    leftY = doc.y + 2;
  }
  if (invoice.company?.email) {
    doc.text(invoice.company.email, margin, leftY, { width: colW });
    leftY = doc.y + 2;
  }

  const rightColX = margin + colW + 36;
  const hasClient = Boolean(invoice.client && (invoice.client.name || invoice.client.address || invoice.client.phone));
  if (hasClient) {
    doc.font(fonts.fontBold).fontSize(8).fillColor(muted).text('PREPARED FOR', rightColX, rightY, { characterSpacing: 1.2 });
    rightY += 14;
    const titleText = invoice.client?.title ? `${invoice.client.title}. ` : '';
    const displayName = `${titleText}${invoice.client?.name || ''}`.trim();
    if (displayName) {
      doc.font(fonts.fontBold).fontSize(11).fillColor(ink).text(displayName, rightColX, rightY, { width: colW });
      rightY = doc.y + 4;
    }
    doc.font(fonts.fontRegular).fontSize(9).fillColor(muted);
    if (invoice.client?.address) {
      doc.text(invoice.client.address, rightColX, rightY, { width: colW, lineGap: 2 });
      rightY = doc.y + 3;
    }
    if (invoice.client?.phone) {
      doc.text(invoice.client.phone, rightColX, rightY, { width: colW });
      rightY = doc.y + 2;
    }
    if (invoice.client?.email) {
      doc.text(invoice.client.email, rightColX, rightY, { width: colW });
      rightY = doc.y + 2;
    }
  }

  y = Math.max(leftY, rightY) + 28;

  // --- Line Items ---
  if (invoice.docType !== 'receipt') {
    const isQuote = invoice.docType === 'quote';
    const colDesc = margin;
    const colType = margin + contentWidth * 0.6;
    const colQty = isQuote ? margin + contentWidth * 0.85 : margin + contentWidth * 0.52;
    const colPrice = margin + contentWidth * 0.64;
    const colTotal = margin + contentWidth * 0.82;

    doc.save();
    doc.rect(margin, y, contentWidth, 24).fill(softBg);
    doc.lineWidth(1).strokeColor(ink).moveTo(margin, y).lineTo(margin + contentWidth, y).stroke();
    doc.font(fonts.fontBold).fontSize(8).fillColor(ink);
    doc.text('DESCRIPTION', colDesc + 8, y + 8, { characterSpacing: 1 });
    if (isQuote) {
      doc.text('TYPE', colType, y + 8, { characterSpacing: 1 });
      doc.text('QTY', colQty, y + 8, { width: margin + contentWidth - colQty - 8, align: 'right', characterSpacing: 1 });
    } else {
      doc.text('QTY', colQty, y + 8, { width: colPrice - colQty - 8, align: 'right', characterSpacing: 1 });
      doc.text('RATE', colPrice, y + 8, { width: colTotal - colPrice - 8, align: 'right', characterSpacing: 1 });
      doc.text('AMOUNT', colTotal, y + 8, {
        width: margin + contentWidth - colTotal - 8,
        align: 'right',
        characterSpacing: 1,
      });
    }
    doc.restore();
    y += 32;

    let visibleSubtotal = 0;
    let fullSubtotal = 0;
    for (const item of invoice.items || []) {
      const amt = (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0);
      fullSubtotal += amt;
      if (!item.hideAmount) visibleSubtotal += amt;
    }
    const totalForHidden = invoice.useCustomTotal ? Number(invoice.customTotal) || 0 : fullSubtotal;
    const hidA = totalForHidden - visibleSubtotal;
    const hiddenAmountText = hidA !== 0 ? formatCur(hidA) : '';

    let currentHiddenStartY: number | null = null;
    let currentHiddenEndY: number | null = null;
    let hiddenAmountPrinted = false;

    const flushHiddenBlock = () => {
      if (currentHiddenStartY !== null && currentHiddenEndY !== null) {
        const bracketX = colTotal + 8;
        const rightMargin = margin + contentWidth - 8;
        doc.save().lineWidth(1.25).strokeColor(ink);
        doc.moveTo(bracketX - 4, currentHiddenStartY).lineTo(bracketX, currentHiddenStartY).stroke();
        doc.moveTo(bracketX, currentHiddenStartY).lineTo(bracketX, currentHiddenEndY).stroke();
        doc.moveTo(bracketX - 4, currentHiddenEndY).lineTo(bracketX, currentHiddenEndY).stroke();
        if (!hiddenAmountPrinted && hiddenAmountText) {
          const midY = (currentHiddenStartY + currentHiddenEndY) / 2;
          doc.fillColor(ink).font(fonts.fontBold).fontSize(9.5).text(hiddenAmountText, bracketX + 4, midY - 5, {
            width: rightMargin - bracketX - 4,
            align: 'right',
          });
          hiddenAmountPrinted = true;
        }
        doc.restore();
        currentHiddenStartY = null;
        currentHiddenEndY = null;
      }
    };

    const parseParts = (txt: string): { name: string; type: string; qty: number } => {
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
    };

    const groups = new Map<string, any[]>();
    for (const it of invoice.items || []) {
      const desc = (it.description || (it.showHyphen ? '-' : '')).trim();
      const splitIdx = desc.indexOf(' - ');
      const cat = splitIdx > -1 ? desc.slice(0, splitIdx).trim() : 'Items';
      const itemText = splitIdx > -1 ? desc.slice(splitIdx + 3).trim() : desc;
      const list = groups.get(cat) ?? [];
      list.push({ ...it, text: itemText });
      groups.set(cat, list);
    }

    for (const [cat, items] of groups.entries()) {
      if (y > pageHeight - PAGE_BOTTOM_RESERVE - 60) {
        flushHiddenBlock();
        doc.addPage();
        y = margin;
      }

      // Clean minimalist typographic category header (no thick side stripe)
      doc.font(fonts.fontBold).fontSize(9.5).fillColor(ink).text(cat.toUpperCase(), margin + 8, y, { characterSpacing: 1.5 });
      y += 16;
      doc.save().lineWidth(0.75).strokeColor(ink).moveTo(margin, y).lineTo(margin + contentWidth, y).stroke().restore();
      y += 8;

      for (const item of items) {
        if (y > pageHeight - PAGE_BOTTOM_RESERVE - 40) {
          flushHiddenBlock();
          doc.addPage();
          y = margin;
        }

        const { name, type, qty } = parseParts(item.text);
        const descW = (isQuote ? colType : colQty) - colDesc - 18;
        doc.font(fonts.fontRegular).fontSize(9.5);
        const descH = doc.heightOfString(name || '-', { width: descW });
        const rowH = Math.max(20, descH + 12);

        const isHidden = Boolean(item.hideAmount && !isQuote);
        if (isHidden) {
          if (currentHiddenStartY === null) currentHiddenStartY = y + 3;
          currentHiddenEndY = y + rowH - 6;
        } else {
          flushHiddenBlock();
        }

        doc.fillColor(ink).text(name || '-', colDesc + 8, y + 3, { width: descW });

        if (isQuote) {
          doc.fillColor(muted).text(type || (item.showHyphen ? '-' : ''), colType, y + 3, { width: colQty - colType - 12 });
          const qtyText =
            item.quantity === null || item.quantity === '' || item.quantity === undefined
              ? item.showHyphen
                ? '-'
                : ''
              : String(qty);
          doc.fillColor(ink).font(fonts.fontBold).text(qtyText, colQty, y + 3, {
            width: margin + contentWidth - colQty - 8,
            align: 'right',
          });
        } else {
          const qtyText =
            item.quantity === null || item.quantity === '' || item.quantity === undefined
              ? item.showHyphen
                ? '-'
                : ''
              : String(item.quantity);
          doc.fillColor(muted).text(qtyText, colQty, y + 3, { width: colPrice - colQty - 8, align: 'right' });
          if (!isHidden) {
            const priceText =
              item.unitPrice === null || item.unitPrice === '' || item.unitPrice === undefined
                ? item.showHyphen
                  ? '-'
                  : ''
                : formatCur(Number(item.unitPrice));
            doc.fillColor(muted).text(priceText, colPrice, y + 3, {
              width: colTotal - colPrice - 8,
              align: 'right',
            });
            const amtVal =
              item.quantity !== null && item.quantity !== '' && item.unitPrice !== null && item.unitPrice !== ''
                ? Number(item.quantity) * Number(item.unitPrice)
                : null;
            const amountText = amtVal === null ? (item.showHyphen ? '-' : '') : formatCur(amtVal);
            doc.fillColor(ink).font(fonts.fontBold).text(amountText, colTotal, y + 3, {
              width: margin + contentWidth - colTotal - 8,
              align: 'right',
            });
          }
        }

        y += rowH;
        doc.save().lineWidth(0.5).strokeColor(border).moveTo(margin, y - 4).lineTo(margin + contentWidth, y - 4).stroke().restore();
      }
      y += 12;
    }

    flushHiddenBlock();

    // Totals block with Subtotal + Tax + Total hierarchy
    if (!isQuote) {
      const subtotal = (invoice.items || []).reduce(
        (sum, it) => sum + (Number(it.quantity) || 0) * (Number(it.unitPrice) || 0),
        0
      );
      let taxRate = Number(invoice.taxRate) || 0;
      let taxAmount = subtotal * taxRate;
      let total = subtotal + taxAmount;
      if (invoice.useCustomTotal) {
        taxRate = 0;
        taxAmount = 0;
        total = Number(invoice.customTotal) || 0;
      }

      const boxW = 260;
      const boxH = taxRate > 0 ? 92 : 48;
      if (y + boxH + 30 > pageHeight - PAGE_BOTTOM_RESERVE) {
        doc.addPage();
        y = margin;
      }
      const boxX = margin + contentWidth - boxW;
      doc.save();
      doc.roundedRect(boxX, y, boxW, boxH, 8).fill(white);
      doc.lineWidth(0.9).strokeColor(border).roundedRect(boxX, y, boxW, boxH, 8).stroke();
      let ty = y;
      if (taxRate > 0) {
        doc.font(fonts.fontRegular).fontSize(9).fillColor(muted).text('Subtotal', boxX + 16, ty + 11);
        doc.font(fonts.fontBold).fontSize(9.5).fillColor(ink).text(formatCur(subtotal), boxX + 16, ty + 11, {
          width: boxW - 32,
          align: 'right',
        });
        doc.font(fonts.fontRegular).fontSize(9).fillColor(muted).text(`Tax (${(taxRate * 100).toFixed(2)}%)`, boxX + 16, ty + 28);
        doc.font(fonts.fontBold).fontSize(9.5).fillColor(ink).text(formatCur(taxAmount), boxX + 16, ty + 28, {
          width: boxW - 32,
          align: 'right',
        });
        ty += 44;
      }
      doc.roundedRect(boxX, ty, boxW, 48, 8).fill(ink);
      doc.font(fonts.fontBold).fontSize(9.5).fillColor('#D1D5DB').text('TOTAL', boxX + 16, ty + 18, { characterSpacing: 1.2 });
      doc.font(fonts.fontBold).fontSize(15).fillColor('#FFFFFF').text(formatCur(total), boxX + 16, ty + 15, {
        width: boxW - 32,
        align: 'right',
      });
      doc.restore();
      y += boxH + 24;
    }

    // Optional Timeline & Terms support (previously ignored in Modern PDF!)
    if (Array.isArray(invoice.timeline) && invoice.timeline.length > 0) {
      if (y + 50 > pageHeight - PAGE_BOTTOM_RESERVE) {
        doc.addPage();
        y = margin;
      }
      doc.font(fonts.fontBold).fontSize(8.5).fillColor(muted).text('EVENT TIMELINE', margin, y, { characterSpacing: 1.2 });
      y += 16;
      for (const entry of invoice.timeline) {
        if (!entry.time && !entry.label) continue;
        if (y + 20 > pageHeight - PAGE_BOTTOM_RESERVE) {
          doc.addPage();
          y = margin;
        }
        doc.font(fonts.fontBold).fontSize(9).fillColor(ink).text(entry.time || '-', margin, y, { width: 76 });
        doc.font(fonts.fontRegular).fontSize(9).fillColor(muted).text(entry.label || '', margin + 84, y, {
          width: contentWidth - 84,
        });
        y = Math.max(doc.y + 6, y + 16);
      }
      y += 10;
    }

    if (invoice.terms && invoice.terms.trim()) {
      const th = doc.font(fonts.fontRegular).fontSize(8.5).heightOfString(invoice.terms, { width: contentWidth });
      if (y + th + 32 > pageHeight - PAGE_BOTTOM_RESERVE) {
        doc.addPage();
        y = margin;
      }
      doc.font(fonts.fontBold).fontSize(8.5).fillColor(muted).text('TERMS & CONDITIONS', margin, y, { characterSpacing: 1.2 });
      y += 14;
      doc.font(fonts.fontRegular).fontSize(8.5).fillColor(muted).text(invoice.terms, margin, y, { width: contentWidth, lineGap: 2 });
      y = doc.y + 16;
    }
  }

  // --- Modern Receipt Layout ---
  if (invoice.docType === 'receipt' && invoice.payment) {
    if (y + 140 > pageHeight - PAGE_BOTTOM_RESERVE) {
      doc.addPage();
      y = margin;
    }
    doc.font(fonts.fontBold).fontSize(8).fillColor(muted).text('PAYMENT DETAILS', margin, y, { characterSpacing: 1.4 });
    y += 14;
    const payCardH = 72;
    doc.save();
    doc.roundedRect(margin, y, contentWidth, payCardH, 8).fill(white);
    doc.lineWidth(0.9).strokeColor(border).roundedRect(margin, y, contentWidth, payCardH, 8).stroke();
    const cells = [
      { label: 'AMOUNT RECEIVED', value: formatCur(Number(invoice.payment.amount) || 0) },
      { label: 'DATE', value: formatDateModern(invoice.payment.date) },
      { label: 'METHOD', value: invoice.payment.method || '-' },
      { label: 'TYPE', value: invoice.payment.type || '-' },
    ];
    const cw = contentWidth / cells.length;
    cells.forEach((c, i) => {
      const cx = margin + i * cw + 16;
      doc.font(fonts.fontBold).fontSize(7.5).fillColor(muted).text(c.label, cx, y + 20, { width: cw - 24, characterSpacing: 0.8 });
      doc.font(fonts.fontBold).fontSize(11).fillColor(ink).text(c.value, cx, y + 36, { width: cw - 24 });
    });
    doc.restore();
    y += payCardH + 28;
  }

  // --- Bounds-checked Footer ---
  const thankText = 'Thank you for your business!';
  doc.font(fonts.fontBold).fontSize(10).fillColor(muted);
  const lineH = doc.currentLineHeight();
  let thankY = Math.min(pageHeight - 54, Math.max(y + 24, pageHeight - 62));
  if (thankY + lineH > pageHeight - 36) {
    doc.addPage();
    thankY = 56;
  }
  doc.text(thankText, margin, thankY, { align: 'center', width: contentWidth, characterSpacing: 0.6, lineBreak: false });

  doc.end();
}
