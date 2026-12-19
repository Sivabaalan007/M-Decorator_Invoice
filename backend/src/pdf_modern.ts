import { Invoice } from '@m-decorator/shared';
import {
  startDoc,
  resolveFonts,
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
  // Use standard Apple-like Helvetica font for the modern editorial look
  const fonts = { fontRegular: 'Helvetica', fontBold: 'Helvetica-Bold' };

  const margin = 50;
  const contentWidth = pageWidth - margin * 2;

  let y = margin;

  // 2026 Ultra-Premium Color Palette
  const bgPaper = '#FAFAFA'; // Subtle gallery off-white background
  const primaryDark = '#111827'; // Rich Zinc (Almost Black)
  const secondaryText = '#6B7280'; // Slate Gray
  const faintLine = '#E5E7EB'; // Clean minimal borders
  const darkCard = '#111827'; // Premium dark contrast block
  const darkCardText = '#F9FAFB'; // Off-white text for dark card
  const darkCardLabel = '#9CA3AF'; // Muted labels inside dark card

  // Helper: Format Date to DD-MM-YYYY
  function formatDateModern(dateStr?: string | null) {
    if (!dateStr) return '-';
    const parts = dateStr.split('-');
    if (parts.length === 3) return `${parts[2]}-${parts[1]}-${parts[0]}`;
    return dateStr;
  }

  // Helper: Force 'Helvetica' to trigger the safe INR text fallback instead of missing glyphs
  const formatCur = (n: number) => formatCurrencyPdf(n, 'Helvetica');

  // Fill background for all pages
  doc.on('pageAdded', () => {
    doc.save();
    doc.rect(0, 0, pageWidth, pageHeight).fill(bgPaper);
    doc.rect(0, 0, pageWidth, 8).fill(primaryDark); // Premium top accent bar
    doc.restore();
  });
  // Fill first page
  doc.rect(0, 0, pageWidth, pageHeight).fill(bgPaper);
  doc.rect(0, 0, pageWidth, 8).fill(primaryDark);

  // Modern architectural background shape
  doc.save();
  doc.fillColor('#F3F4F6');
  doc
    .moveTo(pageWidth * 0.45, 0)
    .lineTo(pageWidth, 0)
    .lineTo(pageWidth, pageHeight * 0.45)
    .closePath()
    .fill();
  doc.restore();

  // --- Header ---
  const logoBoxSize = 76;
  const logoSize = 48;
  doc.roundedRect(margin, y, logoBoxSize, logoBoxSize, 12).fill('#FFFFFF');
  doc.lineWidth(1).strokeColor(faintLine).roundedRect(margin, y, logoBoxSize, logoBoxSize, 12).stroke();
  drawIcon(doc, 'mlogo', margin + (logoBoxSize - logoSize) / 2, y + (logoBoxSize - logoSize) / 2, logoSize);

  // Huge Editorial Title Top Right
  doc.font(fonts.fontBold).fontSize(38).fillColor(primaryDark);
  doc.text(getHeading(invoice.docType).toUpperCase(), margin, y + 15, {
    align: 'right',
    width: contentWidth,
    characterSpacing: 4,
  });

  y += logoBoxSize + 45;

  // --- Premium Two-Column Info Grid (NO OVERLAPS) ---
  const colW = (contentWidth - 40) / 2;
  let leftY = y;
  let rightY = y;

  // FROM
  doc.font(fonts.fontBold).fontSize(8).fillColor(secondaryText);
  doc.text('FROM', margin, leftY, { characterSpacing: 1.5 });
  leftY += 16;

  doc.font(fonts.fontBold).fontSize(12).fillColor(primaryDark);
  doc.text(invoice.company?.name || 'Company', margin, leftY);
  leftY += 18;

  doc.font(fonts.fontRegular).fontSize(9).fillColor(secondaryText);
  if (invoice.company?.address) {
    const addrStr = invoice.company.address.replace(/Chennai\s*-?\s*82/i, 'Chennai - 600082');
    const addrParts = addrStr
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean);
    addrParts.forEach((part) => {
      doc.text(part, margin, leftY);
      leftY += 14;
    });
  }
  if (invoice.company?.phone) {
    let ph = invoice.company.phone.trim();
    if (!ph.startsWith('+')) {
      ph = `+91 ${ph}`;
    }
    // Phone Icon
    doc.save().lineWidth(1).strokeColor(secondaryText).lineCap('round').lineJoin('round');
    doc.roundedRect(margin + 2.5, leftY + 1, 7, 10, 1.5).stroke();
    doc
      .moveTo(margin + 4.5, leftY + 9)
      .lineTo(margin + 7.5, leftY + 9)
      .stroke();
    doc.restore();

    doc.text(ph, margin + 18, leftY);
    leftY += 14;
  }
  if (invoice.company?.email) {
    // Mail Icon
    doc.save().lineWidth(1).strokeColor(secondaryText).lineCap('round').lineJoin('round');
    doc.roundedRect(margin + 1, leftY + 2.5, 10, 7, 1).stroke();
    doc
      .moveTo(margin + 1, leftY + 2.5)
      .lineTo(margin + 6, leftY + 6)
      .lineTo(margin + 11, leftY + 2.5)
      .stroke();
    doc.restore();

    doc.text(invoice.company.email, margin + 18, leftY);
    leftY += 14;
  }

  // BILLED TO
  const rightColX = margin + colW + 40;
  if (invoice.client && (invoice.client.name || invoice.client.address)) {
    doc.font(fonts.fontBold).fontSize(8).fillColor(secondaryText);
    doc.text('BILLED TO', rightColX, rightY, { characterSpacing: 1.5 });
    rightY += 16;

    const titleText = invoice.client?.title ? `${invoice.client.title}. ` : '';
    const displayName = `${titleText}${invoice.client?.name || ''}`.trim();
    doc.font(fonts.fontBold).fontSize(12).fillColor(primaryDark);
    if (displayName) {
      doc.text(displayName, rightColX, rightY);
      rightY += 18;
    }

    doc.font(fonts.fontRegular).fontSize(9).fillColor(secondaryText);
    if (invoice.client?.address) {
      const addrParts = invoice.client.address
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean);
      addrParts.forEach((part) => {
        doc.text(part, rightColX, rightY);
        rightY += 14;
      });
    }
    if (invoice.client?.phone) {
      doc.text(invoice.client.phone, rightColX, rightY);
      rightY += 14;
    }
    if (invoice.client?.email) {
      doc.text(invoice.client.email, rightColX, rightY);
      rightY += 14;
    }
  }

  y = Math.max(leftY, rightY) + 36;

  // --- Striking Dark Meta Card ---
  doc.roundedRect(margin, y, contentWidth, 60, 6).fill(darkCard);

  const metaY = y + 16;

  // Left: Quote No
  doc
    .font(fonts.fontBold)
    .fontSize(7)
    .fillColor(darkCardLabel)
    .text(getNumberLabel(invoice.docType).toUpperCase(), margin + 24, metaY, { characterSpacing: 1.5 });
  doc
    .font(fonts.fontBold)
    .fontSize(11)
    .fillColor(darkCardText)
    .text(invoice.invoiceNumber || '-', margin + 24, metaY + 14);

  // Center: Due Date (Optional)
  if (invoice.dueDate && invoice.docType !== 'receipt') {
    const midX = margin + contentWidth / 2 - 50;
    doc
      .font(fonts.fontBold)
      .fontSize(7)
      .fillColor(darkCardLabel)
      .text('DUE DATE', midX, metaY, { characterSpacing: 1.5, align: 'center', width: 100 });
    doc
      .font(fonts.fontBold)
      .fontSize(11)
      .fillColor(darkCardText)
      .text(formatDateModern(invoice.dueDate), midX, metaY + 14, { align: 'center', width: 100 });
  }

  // Right: Quote Date
  doc
    .font(fonts.fontBold)
    .fontSize(7)
    .fillColor(darkCardLabel)
    .text(getDateLabel(invoice.docType).toUpperCase(), margin + contentWidth - 124, metaY, {
      characterSpacing: 1.5,
      align: 'right',
      width: 100,
    });
  doc
    .font(fonts.fontBold)
    .fontSize(11)
    .fillColor(darkCardText)
    .text(formatDateModern(invoice.invoiceDate), margin + contentWidth - 124, metaY + 14, {
      align: 'right',
      width: 100,
    });

  y += 60 + 40; // Card height + padding

  // --- Line Items ---
  if (invoice.docType !== 'receipt') {
    const isQuote = invoice.docType === 'quote';

    // Ultra Minimalist Bold Table Header
    doc
      .lineWidth(2)
      .strokeColor(primaryDark)
      .moveTo(margin, y)
      .lineTo(margin + contentWidth, y)
      .stroke();
    y += 12;

    doc.font(fonts.fontBold).fontSize(9).fillColor(primaryDark);
    const colDesc = margin;
    const colType = margin + contentWidth * 0.45; // Only for quote
    const colQty = isQuote ? margin + contentWidth * 0.8 : margin + contentWidth * 0.55;
    const colPrice = margin + contentWidth * 0.7;
    const colTotal = margin + contentWidth * 0.85;

    doc.text('DESCRIPTION', colDesc, y, { characterSpacing: 1.5 });
    if (isQuote) {
      doc.text('TYPE', colType, y, { characterSpacing: 1.5 });
      doc.text('QTY', colQty, y, { width: margin + contentWidth - colQty, align: 'right', characterSpacing: 1.5 });
    } else {
      doc.text('QTY', colQty, y, { width: colPrice - colQty - 10, align: 'right', characterSpacing: 1.5 });
      doc.text('UNIT PRICE', colPrice, y, { width: colTotal - colPrice - 10, align: 'right', characterSpacing: 1.5 });
      doc.text('AMOUNT', colTotal, y, {
        width: margin + contentWidth - colTotal,
        align: 'right',
        characterSpacing: 1.5,
      });
    }

    y += 18;
    doc
      .lineWidth(1)
      .strokeColor(primaryDark)
      .moveTo(margin, y)
      .lineTo(margin + contentWidth, y)
      .stroke();
    y += 20;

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
    if (hidA !== 0) hiddenAmountText = formatCur(hidA);

    let currentHiddenStartY: number | null = null;
    let currentHiddenEndY: number | null = null;
    let hiddenAmountPrinted = false;

    const flushHiddenBlock = () => {
      if (currentHiddenStartY !== null && currentHiddenEndY !== null) {
        const bracketX = colTotal + 8;
        const rightMargin = margin + contentWidth;
        const startY = currentHiddenStartY;
        const endY = currentHiddenEndY;

        doc.lineWidth(1.5).strokeColor(primaryDark);
        doc.moveTo(bracketX - 4, startY).lineTo(bracketX, startY).stroke();
        doc.moveTo(bracketX, startY).lineTo(bracketX, endY).stroke();
        doc.moveTo(bracketX - 4, endY).lineTo(bracketX, endY).stroke();

        if (!hiddenAmountPrinted && hiddenAmountText) {
          const midY = (startY + endY) / 2;
          doc.fillColor(primaryDark).font(fonts.fontRegular).fontSize(10);
          doc.text(hiddenAmountText, bracketX + 4, midY - 5, { width: rightMargin - bracketX - 4, align: 'right' });
          hiddenAmountPrinted = true;
        }
        currentHiddenStartY = null;
        currentHiddenEndY = null;
      }
    };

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
      name = name
        .replace(/\s{2,}/g, ' ')
        .replace(/\s+\)/g, ')')
        .replace(/\(\s+/g, '(')
        .trim();
      return { name, type, qty };
    }

    const groups: Record<string, any[]> = {};
    for (const it of invoice.items || []) {
      const desc = (it.description || (it.showHyphen ? '-' : '')).trim();
      const splitIdx = desc.indexOf(' - ');
      const cat = splitIdx > -1 ? desc.slice(0, splitIdx).trim() : 'Items';
      const itemText = splitIdx > -1 ? desc.slice(splitIdx + 3).trim() : desc;
      if (!groups[cat]) groups[cat] = [];
      groups[cat].push({ ...it, text: itemText });
    }

    for (const [cat, items] of Object.entries(groups)) {
      if (y > pageHeight - PAGE_BOTTOM_RESERVE - 60) {
        doc.addPage();
        y = margin;
      } else {
        y += 12; // Extra breathing room before category
      }

      // Highly Visible Modern Category Highlight
      doc.rect(margin, y, 4, 18).fill(primaryDark);
      doc.font(fonts.fontBold).fontSize(14).fillColor(primaryDark);
      doc.text(cat.toUpperCase(), margin + 14, y + 2, { characterSpacing: 3 });
      y += 30;

      doc.font(fonts.fontRegular).fontSize(10).fillColor(primaryDark);

      for (const item of items) {
        if (y > pageHeight - PAGE_BOTTOM_RESERVE - 40) {
          flushHiddenBlock();
          doc.addPage();
          y = margin;
        }

        const { name, type, qty } = parseParts(item.text);
        const descH = doc.heightOfString(name, { width: (isQuote ? colType : colQty) - colDesc - 20 });
        const rowH = Math.max(descH, 14) + 16;

        const isHidden = item.hideAmount && !isQuote;
        if (isHidden) {
          if (currentHiddenStartY === null) currentHiddenStartY = y + 4;
          currentHiddenEndY = y + rowH - 12;
        } else {
          flushHiddenBlock();
        }

        doc.text(name, colDesc, y + 4, { width: (isQuote ? colType : colQty) - colDesc - 20 });

        if (isQuote) {
          doc.fillColor(secondaryText).text(type || (item.showHyphen ? '-' : ''), colType, y + 4, { width: colQty - colType - 20 });
          const qtyText = (item.quantity === null || item.quantity === '' || item.quantity === undefined) ? (item.showHyphen ? '-' : '') : String(qty);
          doc
            .fillColor(primaryDark)
            .text(qtyText, colQty, y + 4, { width: margin + contentWidth - colQty, align: 'right' });
        } else {
          const qtyText = (item.quantity === null || item.quantity === '' || item.quantity === undefined) ? (item.showHyphen ? '-' : '') : String(item.quantity);
          doc
            .fillColor(secondaryText)
            .text(qtyText, colQty, y + 4, { width: colPrice - colQty - 15, align: 'right' });
          if (!isHidden) {
            const priceText = (item.unitPrice === null || item.unitPrice === '' || item.unitPrice === undefined) ? (item.showHyphen ? '-' : '') : formatCur(Number(item.unitPrice));
            doc.fillColor(secondaryText).text(priceText, colPrice, y + 4, {
              width: colTotal - colPrice - 15,
              align: 'right',
            });
            const amtVal = (item.quantity !== null && item.quantity !== '' && item.unitPrice !== null && item.unitPrice !== '') ? (Number(item.quantity) * Number(item.unitPrice)) : null;
            const amountText = amtVal === null ? (item.showHyphen ? '-' : '') : formatCur(amtVal);
            doc
              .fillColor(primaryDark)
              .text(amountText, colTotal, y + 4, { width: margin + contentWidth - colTotal, align: 'right' });
          }
        }

        y += rowH;

        doc
          .lineWidth(0.5)
          .strokeColor(faintLine)
          .moveTo(margin, y - 8)
          .lineTo(margin + contentWidth, y - 8)
          .stroke();
      }
      y += 8;
    }

    flushHiddenBlock();
    y += 10;

    // Check space before Totals
    const spaceNeededForTotals = (!isQuote ? 90 : 0) + 80;
    if (y + spaceNeededForTotals > pageHeight - margin) {
      doc.addPage();
      y = margin;
    }

    // Totals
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

      const totalBoxW = 280;
      const totalBoxX = margin + contentWidth - totalBoxW;

      let boxH = 44;
      if (taxRate > 0) boxH += 40;

      // Soft, luxurious white-on-white card with a clean faint stroke
      doc.roundedRect(totalBoxX, y, totalBoxW, boxH, 8).fill('#FFFFFF');
      doc
        .lineWidth(1)
        .strokeColor(faintLine)
        .roundedRect(totalBoxX, y, totalBoxW, boxH, 8)
        .stroke();

      let ty = y + 16;

      if (taxRate > 0) {
        doc.font(fonts.fontRegular).fontSize(10).fillColor(secondaryText);
        doc.text(`TAX (${(taxRate * 100).toFixed(2)}%)`, totalBoxX + 24, ty, { width: 100, characterSpacing: 1 });
        doc
          .fillColor(primaryDark)
          .text(formatCur(taxAmount), totalBoxX + 120, ty, { width: totalBoxW - 144, align: 'right' });
        ty += 22;

        doc
          .lineWidth(1)
          .strokeColor(faintLine)
          .moveTo(totalBoxX + 24, ty - 6)
          .lineTo(totalBoxX + totalBoxW - 24, ty - 6)
          .stroke();
        ty += 10;
      }

      doc.font(fonts.fontBold).fontSize(15).fillColor(primaryDark);
      doc.text('TOTAL', totalBoxX + 24, ty, { width: 100, characterSpacing: 1.5 });
      doc.text(formatCur(total), totalBoxX + 120, ty, { width: totalBoxW - 144, align: 'right' });

      y += taxRate > 0 ? 114 : 68;
    }
  }

  // Payment Details for receipt
  if (invoice.docType === 'receipt' && invoice.payment) {
    if (y + 150 > pageHeight - margin) {
      doc.addPage();
      y = margin;
    }
    y += 14;
    doc.font(fonts.fontBold).fontSize(8).fillColor(primaryDark);
    doc.text('PAYMENT DETAILS', margin, y, { characterSpacing: 2 });
    y += 18;

    doc.roundedRect(margin, y, contentWidth, 54, 6).fill('#FFFFFF');
    doc.lineWidth(1).strokeColor(faintLine).roundedRect(margin, y, contentWidth, 54, 6).stroke();
    doc.font(fonts.fontRegular).fontSize(9).fillColor(secondaryText);

    let payX = margin + 20;

    doc.text('AMOUNT RECEIVED', payX, y + 12, { characterSpacing: 0.5 });
    doc
      .font(fonts.fontBold)
      .fontSize(11)
      .fillColor(primaryDark)
      .text(formatCur(Number(invoice.payment.amount) || 0), payX, y + 28);
    payX += 140;

    doc
      .font(fonts.fontRegular)
      .fontSize(9)
      .fillColor(secondaryText)
      .text('DATE', payX, y + 12, { characterSpacing: 0.5 });
    doc
      .font(fonts.fontBold)
      .fontSize(11)
      .fillColor(primaryDark)
      .text(formatDateModern(invoice.payment.date), payX, y + 28);
    payX += 110;

    doc
      .font(fonts.fontRegular)
      .fontSize(9)
      .fillColor(secondaryText)
      .text('METHOD', payX, y + 12, { characterSpacing: 0.5 });
    doc
      .font(fonts.fontBold)
      .fontSize(11)
      .fillColor(primaryDark)
      .text(invoice.payment.method || '-', payX, y + 28);
    payX += 110;

    doc
      .font(fonts.fontRegular)
      .fontSize(9)
      .fillColor(secondaryText)
      .text('TYPE', payX, y + 12, { characterSpacing: 0.5 });
    doc
      .font(fonts.fontBold)
      .fontSize(11)
      .fillColor(primaryDark)
      .text(invoice.payment.type || '-', payX, y + 28);

    y += 80;
  }

  // --- Dynamic Footer / Thank You Note ---
  y += 50;
  doc.font(fonts.fontBold).fontSize(10).fillColor(secondaryText);
  doc.text('Thank you for the business!', margin, y, { align: 'center', width: contentWidth, characterSpacing: 1 });

  doc.end();
}
