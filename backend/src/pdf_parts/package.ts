import type { Response } from 'express';
import { EVENT_META, type Invoice, type PackageEntry, type PackageSet, type PackageTier } from '@m-decorator/shared';
import { buildPdfFilename, drawIcon, formatDate, resolveInterFonts, startDoc } from './utils.js';
import { buildWhatsAppQrBuffer } from './premium/qr.js';

type Doc = PDFKit.PDFDocument & { page: { width: number; height: number } };

interface PackagePalette {
  tier: PackageTier;
  tierName: string;
  defaultBadge: string;
  canvasBg: string;
  cardBg: string;
  cardBorder: string;
  tableHeadBg: string;
  rowDivider: string;
  ink: string;
  muted: string;
  subtle: string;
  // Gradient & Luxury Accent Stops
  gradStart: string;
  gradEnd: string;
  accent: string;
  accentDark: string;
  accentSoft: string;
  accentSoftEnd: string;
  accentBorder: string;
  heroAmount: string;
  heroSubtext: string;
}

const ELITE_PALETTE: PackagePalette = {
  tier: 'elite',
  tierName: 'Elite',
  defaultBadge: 'ELITE PACKAGE',
  canvasBg: '#F4F1EC',
  cardBg: '#FFFFFF',
  cardBorder: '#E6DFD3',
  tableHeadBg: '#FAF8F4',
  rowDivider: '#F1EDE6',
  ink: '#181316',
  muted: '#574F52',
  subtle: '#6F6569',
  gradStart: '#230912',
  gradEnd: '#63132B',
  accent: '#D4A843',
  accentDark: '#7A1230',
  accentSoft: '#FCF8EC',
  accentSoftEnd: '#F6EBC9',
  accentBorder: '#E7D49E',
  heroAmount: '#F7DB88',
  heroSubtext: '#E6DADF',
};

const PREMIUM_PALETTE: PackagePalette = {
  tier: 'premium',
  tierName: 'Premium',
  defaultBadge: 'PREMIUM PACKAGE',
  canvasBg: '#F9F3F6',
  cardBg: '#FFFFFF',
  cardBorder: '#EEDCE5',
  tableHeadBg: '#FCF7FA',
  rowDivider: '#F7ECF1',
  ink: '#1A1217',
  muted: '#5A4A53',
  subtle: '#7A6670',
  gradStart: '#380A20',
  gradEnd: '#92184E',
  accent: '#E2558F',
  accentDark: '#831843',
  accentSoft: '#FDF2F7',
  accentSoftEnd: '#FADCEB',
  accentBorder: '#F2BFD6',
  heroAmount: '#FFC4DF',
  heroSubtext: '#F2DCE7',
};

function resolvePalette(invoice: Invoice): PackagePalette {
  const tier: PackageTier =
    invoice.packageTier === 'premium' || invoice.designStyle === 'premiumPackage' ? 'premium' : 'elite';
  return tier === 'premium' ? PREMIUM_PALETTE : ELITE_PALETTE;
}

function formatAmount(value: number, useRupeeGlyph: boolean, includeSymbol = true): string {
  const num = Number.isFinite(value) ? value : 0;
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(num);
  if (!includeSymbol) return formatted;
  return `${useRupeeGlyph ? '₹' : 'INR '}${formatted}`;
}

/**
 * Simulates modern UI elevation / soft shadow in PDFKit by layering two subtle
 * translucent shapes beneath an opaque white rounded card.
 */
function drawElevatedCard(
  doc: Doc,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  fill: string,
  border: string
) {
  doc.save();
  // Ambient soft shadow layer 1
  doc.fillOpacity(0.035).fillColor('#0F172A').roundedRect(x + 1, y + 3, w, h, radius + 1).fill();
  // Ambient soft shadow layer 2
  doc.fillOpacity(0.05).fillColor('#0F172A').roundedRect(x, y + 1.5, w, h, radius).fill();
  // Main crisp card surface
  doc.fillOpacity(1).lineWidth(0.7).roundedRect(x, y, w, h, radius).fillAndStroke(fill, border);
  doc.restore();
}

function paintLayeredCanvas(doc: Doc, p: PackagePalette) {
  const { width, height } = doc.page;
  if ((doc.page as any).margins) {
    (doc.page as any).margins.bottom = 0;
  }
  doc.save();
  // Soft warm/tinted architectural base canvas (replaces flat stark white)
  doc.rect(0, 0, width, height).fill(p.canvasBg);
  // Subtle diagonal ambient light shape for spatial depth
  doc.fillOpacity(0.35).fillColor('#FFFFFF');
  doc.moveTo(0, height * 0.28).lineTo(width, height * 0.14).lineTo(width, height * 0.58).lineTo(0, height * 0.72).closePath().fill();
  doc.restore();
}

function getDocTitleUpper(docType?: string): string {
  switch (docType) {
    case 'invoice':
      return 'INVOICE';
    case 'receipt':
      return 'RECEIPT';
    default:
      return 'QUOTATION';
  }
}

function getDocTitleLabel(docType?: string): string {
  switch (docType) {
    case 'invoice':
      return 'Invoice';
    case 'receipt':
      return 'Receipt';
    default:
      return 'Quotation';
  }
}

function getNumberLabel(docType?: string): string {
  switch (docType) {
    case 'invoice':
      return 'Invoice No';
    case 'receipt':
      return 'Receipt No';
    default:
      return 'Quote No';
  }
}

function getDateLabel(docType?: string): string {
  switch (docType) {
    case 'invoice':
      return 'Invoice Date';
    case 'receipt':
      return 'Receipt Date';
    default:
      return 'Quote Date';
  }
}

function normalizeSetEntries(set: PackageSet): PackageEntry[] {
  if (Array.isArray(set.entries) && set.entries.length > 0) {
    return set.entries;
  }
  const legacyItems = set.items || [];
  if (set.pricingMode === 'combined') {
    return [
      {
        id: `${set.id}-combined`,
        kind: 'combined',
        label: set.packageLabel?.trim() || `${set.title || 'Set'} Package`,
        amount: Number(set.packageAmount) || 0,
        items: legacyItems.map((it) => ({
          name: it.name,
          subtitle: it.subtitle,
          quantityText: it.quantityText,
        })),
      },
    ];
  }
  return legacyItems.map((it, idx) => ({
    id: `${set.id}-item-${idx}`,
    kind: 'single' as const,
    name: it.name,
    subtitle: it.subtitle,
    quantityText: it.quantityText,
    amount: it.amount,
  }));
}

function deriveSetsFromInvoice(invoice: Invoice): PackageSet[] {
  if (Array.isArray(invoice.packageSets) && invoice.packageSets.length > 0) {
    return invoice.packageSets;
  }
  const groups = new Map<string, PackageSet>();
  for (const item of invoice.items || []) {
    const desc = (item.description || '').trim();
    const splitIdx = desc.indexOf(' - ');
    const cat = splitIdx > -1 ? desc.slice(0, splitIdx).trim() : 'Items';
    const name = splitIdx > -1 ? desc.slice(splitIdx + 3).trim() : desc || 'Service';
    if (!groups.has(cat)) {
      groups.set(cat, {
        id: cat,
        title: cat,
        entries: [],
      });
    }
    const qty = item.quantity === null || item.quantity === '' || item.quantity === undefined ? '' : String(item.quantity);
    const amt =
      item.amount !== undefined && item.amount !== null && item.amount !== ''
        ? Number(item.amount)
        : (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0);
    groups.get(cat)!.entries!.push({
      id: `${cat}-${groups.get(cat)!.entries!.length}`,
      kind: 'single',
      name,
      quantityText: qty,
      amount: amt,
    });
  }
  return Array.from(groups.values());
}

function computeSetSubtotal(set: PackageSet): number {
  const entries = normalizeSetEntries(set);
  return entries.reduce((sum, entry) => sum + (Number(entry.amount) || 0), 0);
}

function countServicesInSet(set: PackageSet): number {
  return normalizeSetEntries(set).reduce(
    (sum, entry) => sum + (entry.kind === 'single' ? 1 : Math.max(1, entry.items?.length || 0)),
    0
  );
}

export async function generatePackagePdf(res: Response, invoice: Invoice): Promise<void> {
  const filename = buildPdfFilename(invoice);
  const doc = startDoc(res, filename, invoice, { bufferPages: true }) as Doc;
  const palette = resolvePalette(invoice);
  const inter = resolveInterFonts(doc);
  const useRupeeGlyph = inter.fontRegular !== 'Helvetica';
  const qrBuffer = await buildWhatsAppQrBuffer(invoice);

  const pageWidth = doc.page.width;
  const pageHeight = doc.page.height;
  const marginX = 32;
  const contentW = pageWidth - marginX * 2;
  const bottomLimit = pageHeight - 40;

  doc.on('pageAdded', () => {
    paintLayeredCanvas(doc, palette);
    doc.save();
    doc.rect(0, 0, pageWidth, 5).fill(palette.gradEnd);
    doc.restore();
  });
  paintLayeredCanvas(doc, palette);

  const sets = deriveSetsFromInvoice(invoice);
  const subtotal = sets.reduce((sum, s) => sum + computeSetSubtotal(s), 0);
  const taxRate = invoice.docType === 'invoice' && !invoice.useCustomTotal ? Number(invoice.taxRate) || 0 : 0;
  const taxAmt = subtotal * taxRate;
  const grandTotal = invoice.useCustomTotal ? Number(invoice.customTotal) || 0 : subtotal + taxAmt;
  const totalServiceCount = sets.reduce((sum, s) => sum + countServicesInSet(s), 0);

  // --- Layer 1: Full-Bleed Rich Gradient Hero Header Banner ---
  const heroH = 92;
  doc.save();
  const hdrGrad = doc.linearGradient(0, 0, pageWidth, heroH);
  hdrGrad.stop(0, palette.gradStart).stop(1, palette.gradEnd);
  doc.rect(0, 0, pageWidth, heroH).fill(hdrGrad);
  // Subtle geometric accent arc in top-right of banner for depth
  doc.fillOpacity(0.08).fillColor('#FFFFFF').circle(pageWidth - 40, -10, 95).fill();
  doc.fillOpacity(0.05).circle(pageWidth - 110, 20, 60).fill();
  // Bottom metallic/rose trim line
  doc.fillOpacity(1).rect(0, heroH - 2.5, pageWidth, 2.5).fill(palette.accent);
  doc.restore();

  // Brand block inside Hero Banner
  const headerY = 16;
  const logoSize = 40;
  doc.save();
  doc.roundedRect(marginX, headerY, logoSize, logoSize, 10).fill('#FFFFFF');
  doc.roundedRect(marginX + 1, headerY + 1, logoSize - 2, logoSize - 2, 9).clip();
  drawIcon(doc, 'mlogo', marginX + 3, headerY + 3, logoSize - 6);
  doc.restore();

  const brandX = marginX + logoSize + 12;
  const rightColW = 175;
  const leftColW = marginX + contentW - rightColW - brandX - 10;

  doc
    .font(inter.fontBold)
    .fontSize(16.5)
    .fillColor('#FFFFFF')
    .text(invoice.company?.name || 'M DECORATER', brandX, headerY - 1, {
      width: leftColW,
      characterSpacing: 0.5,
    });
  const tagline =
    invoice.eventType && Object.prototype.hasOwnProperty.call(EVENT_META, invoice.eventType)
      ? EVENT_META[invoice.eventType].tagline
      : 'Bespoke event styling & floral design';
  doc.font(inter.fontRegular).fontSize(8.2).fillColor(palette.heroAmount).text(tagline, brandX, headerY + 18, {
    width: leftColW,
  });
  const contactAddr = invoice.company?.address || 'No:11A Loganathan Street, Vetri Nagar, Peravallur, Chennai-82';
  const contactLine2 = [
    invoice.company?.phone ? `+91 ${invoice.company.phone.replace(/^\+?91\s*/, '')}` : '',
    invoice.company?.email || '',
  ]
    .filter(Boolean)
    .join('  ·  ');
  doc.font(inter.fontRegular).fontSize(7.4).fillColor(palette.heroSubtext).text(contactAddr, brandX, headerY + 31, {
    width: leftColW,
  });
  if (contactLine2) {
    doc.text(contactLine2, brandX, headerY + 41, { width: leftColW });
  }

  // Right side inside Hero Banner: Glowing Pill Badge + Document Title
  const rightX = marginX + contentW - rightColW;
  const badgeLabel = (invoice.packageBadge || palette.defaultBadge).trim().toUpperCase();
  doc.font(inter.fontBold).fontSize(6.8);
  const badgeTextW = doc.widthOfString(badgeLabel, { characterSpacing: 0.8 });
  const badgeW = Math.min(rightColW, badgeTextW + 16);
  const badgeX = rightX + rightColW - badgeW;

  doc.save();
  doc.roundedRect(badgeX, headerY - 1, badgeW, 15, 7.5).fill(palette.accent);
  doc
    .fillColor(palette.gradStart)
    .text(badgeLabel, badgeX, headerY + 2.5, { width: badgeW, align: 'center', characterSpacing: 0.8, lineBreak: false });
  doc.restore();

  doc
    .font(inter.fontBold)
    .fontSize(16)
    .fillColor('#FFFFFF')
    .text(getDocTitleUpper(invoice.docType), rightX, headerY + 17, {
      width: rightColW,
      align: 'right',
      characterSpacing: 1.2,
    });
  doc.font(inter.fontRegular).fontSize(7.6).fillColor(palette.heroSubtext);
  doc.text(`${getNumberLabel(invoice.docType)}: ${invoice.invoiceNumber || '-'}`, rightX, headerY + 37, {
    width: rightColW,
    align: 'right',
  });

  // --- Layer 2: Floating Overlapping Split Cards (overlaps bottom of hero banner by 14pt for real Z-depth!) ---
  let y = heroH - 14;
  const splitGap = 10;
  const leftSplitW = Math.floor(contentW * 0.56);
  const rightSplitW = contentW - leftSplitW - splitGap;
  const splitCardH = 44;

  const clientTitle = invoice.client?.title ? `${invoice.client.title}. ` : '';
  const clientName = `${clientTitle}${invoice.client?.name || ''}`.trim();
  const clientSub = [invoice.client?.phone, invoice.client?.address, invoice.client?.email].filter(Boolean).join(' · ');

  // Left Floating Card: Client / Document Context
  drawElevatedCard(doc, marginX, y, leftSplitW, splitCardH, 8, palette.cardBg, palette.cardBorder);
  doc.save();
  if (clientName || clientSub) {
    doc.font(inter.fontBold).fontSize(6.8).fillColor(palette.subtle).text('PREPARED FOR', marginX + 12, y + 8, {
      characterSpacing: 0.8,
    });
    doc
      .font(inter.fontBold)
      .fontSize(9.5)
      .fillColor(palette.ink)
      .text(clientName || clientSub, marginX + 12, y + 18, { width: leftSplitW - 24, lineBreak: false, ellipsis: true });
    if (clientName && clientSub) {
      doc
        .font(inter.fontRegular)
        .fontSize(7.4)
        .fillColor(palette.muted)
        .text(clientSub, marginX + 12, y + 30, { width: leftSplitW - 24, lineBreak: false, ellipsis: true });
    }
  } else {
    const evtLabel =
      invoice.eventType && Object.prototype.hasOwnProperty.call(EVENT_META, invoice.eventType)
        ? EVENT_META[invoice.eventType].label
        : 'Custom Event Proposal';
    doc.font(inter.fontBold).fontSize(6.8).fillColor(palette.subtle).text('PROPOSAL DETAILS', marginX + 12, y + 8, {
      characterSpacing: 0.8,
    });
    doc.font(inter.fontBold).fontSize(9.2).fillColor(palette.ink).text(evtLabel, marginX + 12, y + 18, {
      width: leftSplitW - 24,
    });
    doc
      .font(inter.fontRegular)
      .fontSize(7.4)
      .fillColor(palette.muted)
      .text(
        `${getDateLabel(invoice.docType)}: ${formatDate(invoice.invoiceDate)}${
          invoice.dueDate && invoice.docType !== 'receipt' ? `  ·  Valid: ${formatDate(invoice.dueDate)}` : ''
        }`,
        marginX + 12,
        y + 30,
        { width: leftSplitW - 24 }
      );
  }
  doc.restore();

  // Right Floating Card: Quick Summary KPI (Amount + Date/Count)
  const rightCardX = marginX + leftSplitW + splitGap;
  drawElevatedCard(doc, rightCardX, y, rightSplitW, splitCardH, 8, palette.cardBg, palette.cardBorder);
  doc.save();
  const kpiLabel = invoice.docType === 'receipt' ? 'AMOUNT RECEIVED' : 'TOTAL ESTIMATE';
  const kpiAmount = invoice.docType === 'receipt' ? Number(invoice.payment?.amount) || 0 : grandTotal;
  const kpiSub =
    invoice.docType === 'receipt'
      ? `${invoice.payment?.type || 'Advance'} · ${invoice.payment?.method || 'Online'}`
      : `${sets.length} Set${sets.length === 1 ? '' : 's'} · ${totalServiceCount} Service${
          totalServiceCount === 1 ? '' : 's'
        }`;
  doc.font(inter.fontBold).fontSize(6.8).fillColor(palette.subtle).text(kpiLabel, rightCardX + 12, y + 8, {
    characterSpacing: 0.8,
  });
  doc
    .font(inter.fontBold)
    .fontSize(12)
    .fillColor(palette.accentDark)
    .text(formatAmount(kpiAmount, useRupeeGlyph, true), rightCardX + 12, y + 17, {
      width: rightSplitW - 24,
    });
  doc
    .font(inter.fontRegular)
    .fontSize(7.2)
    .fillColor(palette.muted)
    .text(kpiSub, rightCardX + 12, y + 31, { width: rightSplitW - 24 });
  doc.restore();

  y += splitCardH + 10;

  const ensureSpace = (needed: number) => {
    if (y + needed > bottomLimit) {
      doc.addPage();
      y = 20;
      return true;
    }
    return false;
  };

  // --- Body Content ---
  if (invoice.docType === 'receipt') {
    const pay = invoice.payment;
    const paidAmount = Number(pay?.amount) || 0;

    ensureSpace(135);
    const recCardH = 72;
    drawElevatedCard(doc, marginX, y, contentW, recCardH, 10, palette.cardBg, palette.cardBorder);
    doc.save();
    const recGrad = doc.linearGradient(marginX, y, marginX + contentW, y + recCardH);
    recGrad.stop(0, palette.gradStart).stop(1, palette.gradEnd);
    doc.roundedRect(marginX, y, contentW, recCardH, 10).fill(recGrad);
    doc.roundedRect(marginX, y, 5, recCardH, 2).fill(palette.accent);
    doc.font(inter.fontBold).fontSize(8).fillColor(palette.heroSubtext).text('PAYMENT RECEIVED', marginX + 18, y + 14, {
      characterSpacing: 1,
    });
    doc
      .font(inter.fontBold)
      .fontSize(22)
      .fillColor(palette.heroAmount)
      .text(formatAmount(paidAmount, useRupeeGlyph), marginX + 18, y + 31);
    if (pay?.date) {
      doc
        .font(inter.fontRegular)
        .fontSize(8.8)
        .fillColor(palette.heroSubtext)
        .text(`Received on ${formatDate(pay.date)}`, marginX + 16, y + 16, { width: contentW - 34, align: 'right' });
    }
    doc.restore();
    y += recCardH + 10;

    drawElevatedCard(doc, marginX, y, contentW, 54, 10, palette.cardBg, palette.cardBorder);
    doc.save();
    const col3W = contentW / 3;
    const details = [
      { label: 'PAYMENT TYPE', value: pay?.type || 'Advance' },
      { label: 'METHOD', value: pay?.method || 'Online' },
      { label: 'REFERENCE', value: pay?.reference?.trim() || invoice.invoiceNumber || '-' },
    ];
    details.forEach((d, idx) => {
      const dx = marginX + col3W * idx + 14;
      doc.font(inter.fontBold).fontSize(7).fillColor(palette.subtle).text(d.label, dx, y + 12, { characterSpacing: 0.7 });
      doc.font(inter.fontSemiBold).fontSize(10).fillColor(palette.ink).text(d.value, dx, y + 26, { width: col3W - 22 });
    });
    doc.restore();
    y += 66;
  } else {
    // Elevated Set Cards
    const cardPadX = 12;
    const innerX = marginX + cardPadX;
    const innerW = contentW - cardPadX * 2;
    const qtyColW = 60;
    const rightColWidth = 98;
    const serviceColW = innerW - qtyColW - rightColWidth;

    const measureSingleRow = (entry: Extract<PackageEntry, { kind: 'single' }>) => {
      const titleStr = entry.name?.trim() || '-';
      const subStr = entry.subtitle?.trim() || '';
      const titleH = doc.font(inter.fontSemiBold).fontSize(8.3).heightOfString(titleStr, { width: serviceColW - 14 });
      const subH = subStr
        ? doc.font(inter.fontRegular).fontSize(7.2).heightOfString(subStr, { width: serviceColW - 14 }) + 1.5
        : 0;
      return Math.max(17, titleH + subH + 7);
    };

    const measureBundleRow = (item: { name: string; subtitle?: string }) => {
      const titleStr = item.name?.trim() || '-';
      const subStr = item.subtitle?.trim() || '';
      const titleH = doc.font(inter.fontRegular).fontSize(8).heightOfString(titleStr, { width: serviceColW - 20 });
      const subH = subStr
        ? doc.font(inter.fontRegular).fontSize(7).heightOfString(subStr, { width: serviceColW - 20 }) + 1.5
        : 0;
      return Math.max(14.2, titleH + subH + 4.5);
    };

    const drawQtyCell = (rawQty: string | undefined, fontSize: number, qy: number) => {
      const qtyStr = rawQty?.trim() || '';
      if (!qtyStr) return;
      doc.font(inter.fontRegular).fontSize(fontSize).fillColor(palette.muted).text(qtyStr, innerX + serviceColW, qy, {
        width: qtyColW,
        align: 'center',
      });
    };

    sets.forEach((set, sIdx) => {
      const rawEntries = normalizeSetEntries(set);
      const entries: PackageEntry[] =
        rawEntries.length > 0
          ? rawEntries
          : [{ id: `${set.id}-empty`, kind: 'single', name: '-', quantityText: '', amount: 0 }];
      const hasSingle = entries.some((e) => e.kind === 'single');
      const hasCombined = entries.some((e) => e.kind === 'combined');
      const headerMode: 'itemized' | 'combined' | 'mixed' =
        hasCombined && !hasSingle ? 'combined' : hasSingle && hasCombined ? 'mixed' : 'itemized';

      const setCardTopH = 26;
      const tblHeadH = 18;
      const setFootH = 22;

      // Calculate total height of this set so if it fits cleanly on 1 card, we wrap it in a single elevated white card!
      let bodyHeight = 0;
      entries.forEach((entry) => {
        if (entry.kind === 'single') {
          bodyHeight += measureSingleRow(entry);
        } else {
          const bItems = entry.items?.length ? entry.items : [{ name: entry.label || 'Package' }];
          bodyHeight += 6 + bItems.reduce((s, it) => s + measureBundleRow(it), 0);
        }
      });
      const fullSetH = setCardTopH + tblHeadH + bodyHeight + setFootH;

      // If the set doesn't fit in remaining space and fits on a fresh page, move it to next page cleanly
      if (y + fullSetH > bottomLimit && fullSetH <= bottomLimit - 20) {
        doc.addPage();
        y = 20;
      }

      const drawCardHeaderBar = (cardX: number, cardY: number, cardW: number) => {
        const badgeNum = String(sIdx + 1).padStart(2, '0');
        doc.save();
        doc.roundedRect(cardX + cardPadX, cardY + 7, 19, 14, 4).fill(palette.accentSoft);
        doc
          .font(inter.fontBold)
          .fontSize(7.5)
          .fillColor(palette.accentDark)
          .text(badgeNum, cardX + cardPadX, cardY + 10, { width: 19, align: 'center', lineBreak: false });
        doc
          .font(inter.fontBold)
          .fontSize(9.2)
          .fillColor(palette.ink)
          .text((set.title || 'SET').toUpperCase(), cardX + cardPadX + 25, cardY + 9, {
            width: innerW - 110,
            characterSpacing: 0.7,
            lineBreak: false,
          });
        doc
          .font(inter.fontBold)
          .fontSize(8.8)
          .fillColor(palette.accentDark)
          .text(formatAmount(computeSetSubtotal(set), useRupeeGlyph, true), cardX + cardPadX + innerW - 95, cardY + 9, {
            width: 95,
            align: 'right',
            lineBreak: false,
          });
        doc.restore();
      };

      const drawInnerTableHead = (hx: number, hy: number) => {
        doc.save();
        doc.roundedRect(hx, hy, innerW, tblHeadH, 4).fill(palette.tableHeadBg);
        doc.font(inter.fontBold).fontSize(6.8).fillColor(palette.subtle);
        doc.text(headerMode === 'combined' ? 'SERVICE' : 'SERVICE & DESCRIPTION', hx + 8, hy + 5.5, {
          width: serviceColW - 14,
          characterSpacing: 0.6,
        });
        doc.text('QTY', hx + serviceColW, hy + 5.5, { width: qtyColW, align: 'center', characterSpacing: 0.6 });
        doc.text(headerMode === 'combined' ? 'PACKAGE' : 'AMOUNT', hx + serviceColW + qtyColW, hy + 5.5, {
          width: rightColWidth - 8,
          align: 'right',
          characterSpacing: 0.6,
        });
        doc.restore();
      };

      if (y + fullSetH <= bottomLimit) {
        // Draw full single elevated card container first, then render crisp content inside it!
        drawElevatedCard(doc, marginX, y, contentW, fullSetH, 10, palette.cardBg, palette.cardBorder);
        drawCardHeaderBar(marginX, y, contentW);
        let cy = y + setCardTopH;
        drawInnerTableHead(innerX, cy);
        cy += tblHeadH + 2;

        entries.forEach((entry) => {
          if (entry.kind === 'single') {
            const rowH = measureSingleRow(entry);
            const titleStr = entry.name?.trim() || '-';
            const subStr = entry.subtitle?.trim() || '';
            const titleH = doc.font(inter.fontSemiBold).fontSize(8.3).heightOfString(titleStr, { width: serviceColW - 14 });

            doc.save();
            doc.lineWidth(0.5).strokeColor(palette.rowDivider).moveTo(innerX, cy + rowH).lineTo(innerX + innerW, cy + rowH).stroke();
            const textY = cy + 3.5;
            doc.font(subStr ? inter.fontSemiBold : inter.fontRegular).fontSize(8.3).fillColor(palette.ink).text(titleStr, innerX + 8, textY, {
              width: serviceColW - 14,
            });
            if (subStr) {
              doc
                .font(inter.fontRegular)
                .fontSize(7.2)
                .fillColor(palette.muted)
                .text(subStr, innerX + 8, textY + titleH + 1, { width: serviceColW - 14 });
            }
            drawQtyCell(entry.quantityText, 8.2, cy + (rowH - 9) / 2);
            doc
              .font(inter.fontSemiBold)
              .fontSize(8.4)
              .fillColor(palette.ink)
              .text(formatAmount(Number(entry.amount) || 0, useRupeeGlyph, true), innerX + serviceColW + qtyColW, cy + (rowH - 9) / 2, {
                width: rightColWidth - 8,
                align: 'right',
              });
            doc.restore();
            cy += rowH;
          } else {
            const bundleItems =
              entry.items && entry.items.length > 0 ? entry.items : [{ name: entry.label || 'Package', quantityText: '' }];
            const bundleStartY = cy + 2;
            const bundleRowsH = bundleItems.reduce((s, it) => s + measureBundleRow(it), 0);
            const pkgX = innerX + serviceColW + qtyColW;

            // Soft gradient-tinted bundle box inside card
            doc.save();
            const bGrad = doc.linearGradient(pkgX, bundleStartY, pkgX + rightColWidth, bundleStartY + bundleRowsH);
            bGrad.stop(0, palette.accentSoft).stop(1, palette.accentSoftEnd);
            doc.lineWidth(0.75).strokeColor(palette.accentBorder).roundedRect(innerX, bundleStartY, innerW, bundleRowsH, 6).stroke();
            doc.rect(pkgX, bundleStartY + 0.5, rightColWidth - 0.5, bundleRowsH - 1).fill(bGrad);
            doc.lineWidth(0.6).strokeColor(palette.accentBorder).moveTo(pkgX, bundleStartY).lineTo(pkgX, bundleStartY + bundleRowsH).stroke();

            const pkgAmtStr = formatAmount(Number(entry.amount) || 0, useRupeeGlyph, true);
            const pkgLbl = entry.label?.trim() || `${set.title || 'Package'} Package`;
            const textBlockH = bundleRowsH >= 44 ? 34 : 23;
            let ty = bundleStartY + Math.max(4, (bundleRowsH - textBlockH) / 2);
            if (bundleRowsH >= 44) {
              doc
                .font(inter.fontBold)
                .fontSize(6.2)
                .fillColor(palette.accentDark)
                .text('COMBINED', pkgX + 4, ty, { width: rightColWidth - 8, align: 'center', characterSpacing: 0.9 });
              ty += 9.5;
            }
            doc
              .font(inter.fontBold)
              .fontSize(10.5)
              .fillColor(palette.ink)
              .text(pkgAmtStr, pkgX + 4, ty, { width: rightColWidth - 8, align: 'center' });
            doc
              .font(inter.fontRegular)
              .fontSize(7.2)
              .fillColor(palette.muted)
              .text(pkgLbl, pkgX + 4, ty + 13.5, { width: rightColWidth - 8, align: 'center' });
            doc.restore();

            let rY = bundleStartY;
            bundleItems.forEach((item, bIdx) => {
              const rowH = measureBundleRow(item);
              const titleStr = item.name?.trim() || '-';
              const subStr = item.subtitle?.trim() || '';
              const titleH = doc.font(inter.fontRegular).fontSize(8).heightOfString(titleStr, { width: serviceColW - 20 });

              doc.save();
              if (bIdx > 0) {
                doc.lineWidth(0.4).strokeColor(palette.rowDivider).moveTo(innerX + 8, rY).lineTo(pkgX - 4, rY).stroke();
              }
              doc.circle(innerX + 10, rY + 7, 1.3).fill(palette.accent);
              const textY = rY + 2.5;
              doc.font(subStr ? inter.fontSemiBold : inter.fontRegular).fontSize(8).fillColor(palette.ink).text(titleStr, innerX + 16, textY, {
                width: serviceColW - 20,
              });
              if (subStr) {
                doc
                  .font(inter.fontRegular)
                  .fontSize(7)
                  .fillColor(palette.muted)
                  .text(subStr, innerX + 16, textY + titleH + 1, { width: serviceColW - 20 });
              }
              drawQtyCell(item.quantityText, 8, rY + (rowH - 8.5) / 2);
              doc.restore();
              rY += rowH;
            });

            cy = bundleStartY + bundleRowsH + 4;
          }
        });

        // Subtotal strip inside card footer
        const subY = y + fullSetH - setFootH + 2;
        doc.save();
        doc
          .font(inter.fontSemiBold)
          .fontSize(8)
          .fillColor(palette.muted)
          .text(`${set.title || 'Set'} Subtotal`, innerX + 8, subY + 2, { width: serviceColW + qtyColW - 8 });
        doc
          .font(inter.fontBold)
          .fontSize(8.8)
          .fillColor(palette.ink)
          .text(formatAmount(computeSetSubtotal(set), useRupeeGlyph, true), innerX + serviceColW + qtyColW, subY + 1.5, {
            width: rightColWidth - 8,
            align: 'right',
          });
        doc.restore();

        y += fullSetH + 8;
      } else {
        // Multi-page fallback for extra-large sets that exceed 1 full page
        drawElevatedCard(doc, marginX, y, contentW, setCardTopH + tblHeadH + 4, 8, palette.cardBg, palette.cardBorder);
        drawCardHeaderBar(marginX, y, contentW);
        y += setCardTopH;
        drawInnerTableHead(innerX, y);
        y += tblHeadH + 4;

        entries.forEach((entry) => {
          if (entry.kind === 'single') {
            const rowH = measureSingleRow(entry);
            if (y + rowH > bottomLimit) {
              doc.addPage();
              y = 20;
              drawInnerTableHead(innerX, y);
              y += tblHeadH + 2;
            }
            drawElevatedCard(doc, marginX, y, contentW, rowH, 4, palette.cardBg, palette.cardBorder);
            doc.save();
            doc.font(inter.fontSemiBold).fontSize(8.3).fillColor(palette.ink).text(entry.name || '-', innerX + 8, y + 4, {
              width: serviceColW - 14,
            });
            drawQtyCell(entry.quantityText, 8.2, y + 4);
            doc.font(inter.fontSemiBold).fontSize(8.4).fillColor(palette.ink).text(
              formatAmount(Number(entry.amount) || 0, useRupeeGlyph, true),
              innerX + serviceColW + qtyColW,
              y + 4,
              { width: rightColWidth - 8, align: 'right' }
            );
            doc.restore();
            y += rowH + 2;
          } else {
            const bundleItems = entry.items?.length ? entry.items : [{ name: entry.label || 'Package', quantityText: '' }];
            bundleItems.forEach((item, bIdx) => {
              const rowH = measureBundleRow(item) + 2;
              if (y + rowH > bottomLimit) {
                doc.addPage();
                y = 20;
                drawInnerTableHead(innerX, y);
                y += tblHeadH + 2;
              }
              drawElevatedCard(doc, marginX, y, contentW, rowH, 4, palette.cardBg, palette.cardBorder);
              doc.save();
              doc.font(inter.fontRegular).fontSize(8).fillColor(palette.ink).text(item.name || '-', innerX + 14, y + 3, {
                width: serviceColW - 18,
              });
              drawQtyCell(item.quantityText, 8, y + 3);
              if (bIdx === 0) {
                doc.font(inter.fontBold).fontSize(8.4).fillColor(palette.accentDark).text(
                  formatAmount(Number(entry.amount) || 0, useRupeeGlyph, true),
                  innerX + serviceColW + qtyColW,
                  y + 3,
                  { width: rightColWidth - 8, align: 'right' }
                );
              }
              doc.restore();
              y += rowH + 1;
            });
          }
        });
        y += 8;
      }
    });

    // Optional Invoice Tax strip
    if (taxRate > 0) {
      ensureSpace(24);
      drawElevatedCard(doc, marginX, y, contentW, 22, 6, palette.cardBg, palette.cardBorder);
      doc.save();
      doc.font(inter.fontRegular).fontSize(8.2).fillColor(palette.muted).text(`Tax (${(taxRate * 100).toFixed(2)}%)`, marginX + 14, y + 6);
      doc.font(inter.fontSemiBold).fontSize(8.6).fillColor(palette.ink).text(
        formatAmount(taxAmt, useRupeeGlyph, true),
        marginX + contentW - 120,
        y + 6,
        { width: 106, align: 'right' }
      );
      doc.restore();
      y += 28;
    }

    // --- Layer 4: Elevated Gradient Grand Total Hero Card ---
    ensureSpace(38);
    const gtH = 34;
    doc.save();
    doc.fillOpacity(0.06).fillColor('#0F172A').roundedRect(marginX + 1, y + 3, contentW, gtH, 9).fill();
    doc.fillOpacity(1);
    const gtGrad = doc.linearGradient(marginX, y, marginX + contentW, y + gtH);
    gtGrad.stop(0, palette.gradStart).stop(1, palette.gradEnd);
    doc.roundedRect(marginX, y, contentW, gtH, 8).fill(gtGrad);
    doc.roundedRect(marginX, y, 4, gtH, 2).fill(palette.accent);
    doc
      .font(inter.fontBold)
      .fontSize(6.8)
      .fillColor(palette.heroSubtext)
      .text(`${palette.tierName.toUpperCase()} ${getDocTitleUpper(invoice.docType)}`, marginX + 16, y + 6, {
        width: contentW - 160,
        characterSpacing: 1,
      });
    doc
      .font(inter.fontSemiBold)
      .fontSize(10)
      .fillColor('#FFFFFF')
      .text('Grand Total', marginX + 16, y + 16, { width: contentW - 160 });
    doc
      .font(inter.fontBold)
      .fontSize(14)
      .fillColor(palette.heroAmount)
      .text(formatAmount(grandTotal, useRupeeGlyph, true), marginX + contentW - 150, y + 9, {
        width: 136,
        align: 'right',
      });
    doc.restore();
    y += gtH + 9;
  }

  // --- Floating Bottom Card: Next Steps + Framed Gradient WhatsApp QR ---
  const customTerms = (invoice.terms || '').trim();
  const evtLabel =
    invoice.eventType && Object.prototype.hasOwnProperty.call(EVENT_META, invoice.eventType)
      ? EVENT_META[invoice.eventType].label.toLowerCase()
      : 'celebration';
  const nextSteps =
    invoice.docType === 'invoice'
      ? [
          'Verify your confirmed package scope & event timings above.',
          'Complete your booking or balance payment as scheduled.',
          'Sit back while our crew delivers seamless setup & styling.',
        ]
      : [
          'Review your curated package & share any custom touches.',
          'Confirm your event date with an advance booking payment.',
          'Relax with your family while our team crafts every detail.',
        ];
  const thankLine = clientName
    ? `Thank you, ${clientName} — we look forward to styling your ${evtLabel}.`
    : `Thank you — we look forward to styling your ${evtLabel}.`;

  const qrBoxW = qrBuffer ? 94 : 0;
  const textAreaW = qrBuffer ? contentW - qrBoxW - 32 : contentW - 24;
  const stepHeights = nextSteps.map((step) =>
    Math.max(11.2, doc.font(inter.fontRegular).fontSize(7.7).heightOfString(step, { width: textAreaW - 15 }) + 2.5)
  );
  const stepsTotalH = 12 + stepHeights.reduce((a, b) => a + b, 0) + 4;
  const termsH = customTerms
    ? doc.font(inter.fontRegular).fontSize(7.4).heightOfString(customTerms, { width: textAreaW }) + 14
    : 0;
  const thankH = doc.font(inter.fontSemiBold).fontSize(8).heightOfString(thankLine, { width: textAreaW }) + 4;
  const leftTextBlockH = 18 + (invoice.docType === 'receipt' ? 36 : stepsTotalH) + termsH + thankH;
  const qrMinH = qrBuffer ? 90 : 0;
  const cardH = Math.max(leftTextBlockH, qrMinH);

  ensureSpace(cardH + 6);
  drawElevatedCard(doc, marginX, y, contentW, cardH, 10, palette.cardBg, palette.cardBorder);

  doc.save();
  let ny = y + 9;
  if (invoice.docType !== 'receipt') {
    doc.font(inter.fontBold).fontSize(7).fillColor(palette.subtle).text('YOUR JOURNEY · NEXT STEPS', marginX + 14, ny, {
      characterSpacing: 0.9,
    });
    ny += 12;
    for (let idx = 0; idx < nextSteps.length; idx++) {
      doc.circle(marginX + 19, ny + 4, 4.8).fill(palette.accentSoft);
      doc.font(inter.fontBold).fontSize(6.2).fillColor(palette.accentDark).text(String(idx + 1), marginX + 14, ny + 1.3, {
        width: 10,
        align: 'center',
        lineBreak: false,
      });
      doc.font(inter.fontRegular).fontSize(7.7).fillColor(palette.muted).text(nextSteps[idx], marginX + 29, ny, {
        width: textAreaW - 15,
      });
      ny += stepHeights[idx];
    }
    ny += 4;
  } else {
    doc.font(inter.fontBold).fontSize(7).fillColor(palette.subtle).text('CONNECT ON WHATSAPP', marginX + 14, ny, {
      characterSpacing: 0.9,
    });
    ny += 12;
    doc
      .font(inter.fontRegular)
      .fontSize(7.9)
      .fillColor(palette.muted)
      .text('Scan the QR code anytime for updates, schedule changes, or balance inquiries.', marginX + 14, ny, {
        width: textAreaW,
      });
    ny += 24;
  }

  if (customTerms) {
    doc.font(inter.fontBold).fontSize(7).fillColor(palette.subtle).text('TERMS & NOTES', marginX + 14, ny, {
      characterSpacing: 0.7,
    });
    ny += 9;
    doc.font(inter.fontRegular).fontSize(7.4).fillColor(palette.muted).text(customTerms, marginX + 14, ny, {
      width: textAreaW,
    });
    ny += termsH - 9;
  }

  doc
    .font(inter.fontSemiBold)
    .fontSize(8)
    .fillColor(palette.ink)
    .text(thankLine, marginX + 14, ny, { width: textAreaW });

  if (qrBuffer) {
    const qx = marginX + contentW - qrBoxW - 10;
    const qy = y + (cardH - 76) / 2;
    const qrSize = 52;
    const qGrad = doc.linearGradient(qx, qy, qx + qrBoxW, qy + 76);
    qGrad.stop(0, palette.accentSoft).stop(1, '#FFFFFF');
    doc.lineWidth(0.6).strokeColor(palette.accentBorder).roundedRect(qx, qy, qrBoxW, 76, 7).fillAndStroke(qGrad, palette.accentBorder);
    doc
      .font(inter.fontBold)
      .fontSize(6)
      .fillColor(palette.accentDark)
      .text('WHATSAPP CHAT', qx, qy + 5, { width: qrBoxW, align: 'center', characterSpacing: 0.7, lineBreak: false });
    doc.image(qrBuffer, qx + (qrBoxW - qrSize) / 2, qy + 13, { width: qrSize, height: qrSize });
    doc
      .font(inter.fontRegular)
      .fontSize(6.2)
      .fillColor(palette.muted)
      .text('Scan to message', qx, qy + 66, { width: qrBoxW, align: 'center', lineBreak: false });
  }
  doc.restore();

  // --- Footer on every page ---
  const range = doc.bufferedPageRange();
  const docLabel = `${palette.tierName} ${getDocTitleLabel(invoice.docType)}`;
  const leftFooter = `${invoice.company?.name || 'M DECORATER'}  ·  ${docLabel}${invoice.invoiceNumber ? `  ·  ${invoice.invoiceNumber}` : ''}`;

  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    if ((doc.page as any).margins) {
      (doc.page as any).margins.bottom = 0;
    }
    const fy = pageHeight - 24;
    doc.save();
    doc.font(inter.fontRegular).fontSize(7.4).fillColor(palette.subtle);
    doc.text(leftFooter, marginX, fy, { width: contentW - 80, lineBreak: false });
    doc.text(`Page ${i - range.start + 1} of ${range.count}`, marginX + contentW - 80, fy, {
      width: 80,
      align: 'right',
      lineBreak: false,
    });
    doc.restore();
  }

  doc.end();
}
