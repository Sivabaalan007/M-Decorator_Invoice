import type { Response } from 'express';
import fs from 'fs';
import path from 'path';
import { EVENT_META, type Invoice } from '@m-decorator/shared';
import {
  startDoc,
  resolveFonts,
  resolveInterFonts,
  buildPdfFilename,
  formatCurrencyPdf,
  getHeading,
  getNumberLabel,
  getDateLabel,
  PAGE_BOTTOM_RESERVE,
  drawIcon,
  formatDate,
  type Fonts,
} from '../utils.js';
import type { PdfTheme } from './theme.js';
import { matchServiceIcon } from './serviceIcons.js';
import { buildWhatsAppQrBuffer } from './qr.js';
import { renderEditorialSplit } from '../designs/editorialSplit.js';
import { renderRoyalDossier } from '../designs/royalDossier.js';
import { renderAtelierBento } from '../designs/atelierBento.js';
import { renderSwissPoster } from '../designs/swissPoster.js';

type Doc = PDFKit.PDFDocument & { page: { width: number; height: number } };

const MARGIN = 40;

function headingBoldFont(theme: PdfTheme, fonts: Fonts): string {
  return theme.fonts.headingBold.startsWith('Inter') ? fonts.fontBold : theme.fonts.headingBold;
}

function getAccentTextColor(theme: PdfTheme): string {
  return theme.colors.accentText ?? theme.colors.accent;
}

function hexLuminance(hex: string): number {
  const clean = hex.replace('#', '').slice(0, 6);
  if (clean.length !== 6) return 0;
  const [r, g, b] = [0, 2, 4].map((i) => {
    const v = parseInt(clean.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(hexA: string, hexB: string): number {
  const l1 = hexLuminance(hexA);
  const l2 = hexLuminance(hexB);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function paintPage(doc: Doc, theme: PdfTheme) {
  const { width, height } = doc.page;
  doc.save();
  doc.rect(0, 0, width, height).fill(theme.colors.bg);
  doc.restore();
  doc.save();
  doc.lineWidth(1.25).strokeColor(theme.colors.border);
  doc.roundedRect(18, 18, width - 36, height - 36, 10).stroke();
  doc.restore();
}

function drawSectionDivider(doc: Doc, theme: PdfTheme, x: number, y: number, width: number) {
  doc.save();
  switch (theme.decor.divider) {
    case 'dotted': {
      doc.fillColor(theme.colors.accent2);
      const dotCount = Math.max(4, Math.round(width / 22));
      const gap = width / dotCount;
      for (let i = 0; i < dotCount; i++) {
        doc.circle(x + gap * i + gap / 2, y, 1.4).fill();
      }
      break;
    }
    case 'ornate-dots': {
      // Alternating large/small dots for a kolam-inspired feel.
      doc.fillColor(theme.colors.accent2);
      const dotCount = Math.max(5, Math.round(width / 20));
      const gap = width / dotCount;
      for (let i = 0; i < dotCount; i++) {
        doc.circle(x + gap * i + gap / 2, y, i % 2 === 0 ? 2 : 1).fill();
      }
      break;
    }
    case 'double-rule': {
      doc.strokeColor(theme.colors.accent).lineWidth(1);
      doc
        .moveTo(x, y - 2)
        .lineTo(x + width, y - 2)
        .stroke();
      doc
        .moveTo(x, y + 2)
        .lineTo(x + width, y + 2)
        .stroke();
      break;
    }
    case 'accent-rule': {
      doc.strokeColor(theme.colors.accent).lineWidth(1.5);
      doc.moveTo(x, y).lineTo(x + Math.min(64, width * 0.25), y).stroke();
      doc.strokeColor(theme.colors.border).lineWidth(0.75);
      doc.moveTo(x + Math.min(64, width * 0.25), y).lineTo(x + width, y).stroke();
      break;
    }
    default: {
      doc.strokeColor(theme.colors.border).lineWidth(1);
      doc
        .moveTo(x, y)
        .lineTo(x + width, y)
        .stroke();
    }
  }
  doc.restore();
}

// Simple hand-drawn paisley-swirl corner ornament for the Indian Wedding theme.
function drawPaisleyCorner(doc: Doc, x: number, y: number, size: number, color: string, flip = false) {
  const s = flip ? -1 : 1;
  doc.save();
  doc.lineWidth(1.2).strokeColor(color);
  doc.moveTo(x, y);
  doc.bezierCurveTo(x + s * size * 0.6, y, x + s * size * 0.9, y + size * 0.35, x + s * size * 0.5, y + size * 0.7);
  doc.bezierCurveTo(x + s * size * 0.25, y + size * 0.9, x, y + size * 0.6, x + s * size * 0.35, y + size * 0.4);
  doc.stroke();
  doc.circle(x + s * size * 0.35, y + size * 0.4, 2.4).fill(color);
  doc.restore();
}

// A handful of scattered flower blooms for the Floral theme's cover corners.
function drawFlowerCorner(doc: Doc, x: number, y: number, size: number, color: string) {
  const petalCenters: Array<[number, number, number]> = [
    [0, 0, size * 0.34],
    [size * 0.55, size * 0.15, size * 0.22],
    [size * 0.15, size * 0.55, size * 0.22],
  ];
  doc.save();
  doc.lineWidth(1).strokeColor(color);
  for (const [dx, dy, r] of petalCenters) {
    doc.circle(x + dx, y + dy, r).stroke();
  }
  doc.restore();
}

// A trio of small sparkle marks for Wedding Reception / Festive themes.
function drawSparkleCorner(doc: Doc, x: number, y: number, size: number, color: string) {
  const marks: Array<[number, number, number]> = [
    [0, 0, size * 0.18],
    [size * 0.5, size * 0.35, size * 0.1],
    [size * 0.2, size * 0.6, size * 0.13],
  ];
  doc.save();
  doc.strokeColor(color).lineWidth(1.2).lineCap('round');
  for (const [dx, dy, r] of marks) {
    doc
      .moveTo(x + dx - r, y + dy)
      .lineTo(x + dx + r, y + dy)
      .stroke();
    doc
      .moveTo(x + dx, y + dy - r)
      .lineTo(x + dx, y + dy + r)
      .stroke();
  }
  doc.restore();
}

// A simple stroked shield/crest emblem for the Royal Heritage theme.
function drawCrestCorner(doc: Doc, x: number, y: number, size: number, color: string) {
  doc.save();
  doc.lineWidth(1.3).strokeColor(color);
  doc.moveTo(x, y);
  doc.lineTo(x + size, y);
  doc.lineTo(x + size, y + size * 0.55);
  doc.bezierCurveTo(x + size, y + size * 0.9, x + size * 0.5, y + size * 1.1, x + size * 0.5, y + size * 1.1);
  doc.bezierCurveTo(x + size * 0.5, y + size * 1.1, x, y + size * 0.9, x, y + size * 0.55);
  doc.closePath().stroke();
  doc.moveTo(x + size * 0.5, y + size * 0.15).lineTo(x + size * 0.5, y + size * 0.85).stroke();
  doc.restore();
}

// Two small perpendicular tick marks, an understated corner flourish for Elegant Classic.
function drawCornerTicks(doc: Doc, x: number, y: number, size: number, color: string, flip = false) {
  const s = flip ? -1 : 1;
  doc.save();
  doc.lineWidth(1).strokeColor(color);
  doc
    .moveTo(x, y)
    .lineTo(x + s * size, y)
    .stroke();
  doc
    .moveTo(x, y)
    .lineTo(x, y + size)
    .stroke();
  doc.restore();
}

function drawCornerOrnament(doc: Doc, theme: PdfTheme, x: number, y: number, size: number, flip = false) {
  const color = theme.colors.accent2;
  switch (theme.decor.cornerOrnament) {
    case 'paisley':
      drawPaisleyCorner(doc, x, y, size, color, flip);
      break;
    case 'flower':
      drawFlowerCorner(doc, x, y, size, color);
      break;
    case 'sparkle':
      drawSparkleCorner(doc, x, y, size, color);
      break;
    case 'crest':
      drawCrestCorner(doc, x, y, size, color);
      break;
    case 'corner-ticks':
      drawCornerTicks(doc, x, y, size, color, flip);
      break;
    default:
      break;
  }
}

// Reserved vertical space (from the top of the page) each cover band style occupies,
// so the logo/title below it can be positioned consistently.
function coverBandHeight(theme: PdfTheme): number {
  switch (theme.decor.coverBand) {
    case 'flat':
      return 150;
    case 'arch':
      return 130;
    case 'mandap':
      return 150;
    case 'confetti':
      return 110;
    case 'split-header':
      return 128;
    case 'geometric-frame':
      return 0;
    default:
      return 0;
  }
}

// Temple-gopuram-inspired arch silhouette: a stack of stepped bands narrowing upward.
function drawArchBand(doc: Doc, theme: PdfTheme) {
  const { width } = doc.page;
  const c = theme.colors;
  const bandH = coverBandHeight(theme);
  const baseY = 18;
  const steps = 4;
  doc.save();
  for (let i = 0; i < steps; i++) {
    const stepH = bandH / steps;
    const inset = i * ((width - 36) * 0.09);
    doc.fillColor(i % 2 === 0 ? c.accent : c.accent2);
    doc.rect(18 + inset, baseY + i * stepH, width - 36 - inset * 2, stepH).fill();
  }
  doc.restore();
}

// Mandap silhouette: two pillars supporting a refined canopy, kept strictly inside page margins.
function drawMandapBand(doc: Doc, theme: PdfTheme) {
  const { width } = doc.page;
  const c = theme.colors;
  const bandH = coverBandHeight(theme);
  const top = 18;
  doc.save();
  // Top accent ribbon + canopy peak inside bounds (no negative y clipping)
  doc.fillColor(c.accent);
  doc.rect(18, top, width - 36, bandH * 0.72).fill();
  doc.fillColor(c.accent2);
  const pillarW = 12;
  doc.rect(18 + 32, top + 12, pillarW, bandH * 0.72 - 12).fill();
  doc.rect(width - 18 - 32 - pillarW, top + 12, pillarW, bandH * 0.72 - 12).fill();
  // Refined scalloped arch border at the bottom of the canopy
  doc.rect(18, top + bandH * 0.72 - 4, width - 36, 4).fill();
  doc
    .moveTo(width / 2 - 70, top + 18)
    .lineTo(width / 2, top + 2)
    .lineTo(width / 2 + 70, top + 18)
    .closePath()
    .fill();
  doc.restore();
}

// Modern split architectural cover header: solid accent top band with secondary gold rule.
function drawSplitHeaderBand(doc: Doc, theme: PdfTheme) {
  const { width } = doc.page;
  const c = theme.colors;
  const bandH = coverBandHeight(theme);
  doc.save();
  doc.rect(18, 18, width - 36, bandH).fill(c.accent);
  doc.rect(18, 18 + bandH - 5, width - 36, 5).fill(c.accent2);
  doc.restore();
}

// Double hairline geometric frame for royal & gala themes.
function drawGeometricFrameBand(doc: Doc, theme: PdfTheme) {
  const { width, height } = doc.page;
  const c = theme.colors;
  doc.save();
  doc.lineWidth(1.5).strokeColor(c.accent).roundedRect(28, 28, width - 56, height - 56, 4).stroke();
  doc.lineWidth(0.75).strokeColor(c.accent2).roundedRect(36, 36, width - 72, height - 72, 2).stroke();
  doc.restore();
}

// Scattered confetti dots across the top of the cover for festive themes.
function drawConfettiBand(doc: Doc, theme: PdfTheme) {
  const { width } = doc.page;
  const c = theme.colors;
  const bandH = coverBandHeight(theme);
  const palette = [c.accent, c.accent2, c.ink];
  doc.save();
  let seed = 7;
  const rand = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  for (let i = 0; i < 46; i++) {
    const x = 24 + rand() * (width - 48);
    const y = 24 + rand() * (bandH - 24);
    const r = 2 + rand() * 3.5;
    doc.fillColor(palette[i % palette.length]);
    doc.circle(x, y, r).fill();
  }
  doc.restore();
}

function drawWatermarkBand(doc: Doc, theme: PdfTheme) {
  const { width } = doc.page;
  switch (theme.decor.coverBand) {
    case 'flat':
      doc.save();
      doc.rect(18, 18, width - 36, coverBandHeight(theme)).fill(theme.colors.accent);
      doc.restore();
      break;
    case 'thin-bar':
      doc.save();
      doc.rect(0, 0, width, 8).fill(theme.colors.accent);
      doc.restore();
      break;
    case 'frame-outline':
      doc.save();
      doc.lineWidth(2).strokeColor(theme.colors.accent);
      doc.roundedRect(30, 30, width - 60, doc.page.height - 60, 6).stroke();
      doc.restore();
      break;
    case 'arch':
      drawArchBand(doc, theme);
      break;
    case 'mandap':
      drawMandapBand(doc, theme);
      break;
    case 'confetti':
      drawConfettiBand(doc, theme);
      break;
    case 'split-header':
      drawSplitHeaderBand(doc, theme);
      break;
    case 'geometric-frame':
      drawGeometricFrameBand(doc, theme);
      break;
    default:
      break;
  }
}

// Centerpiece is intentionally kept as a no-op — the empty space is filled
// with elegant typography in drawCoverPage instead.
function drawCenterpiece(_doc: Doc, _theme: PdfTheme, _x: number, _y: number, _size: number, _eventType?: string) {
  // No-op: vector drawing was removed. Typography fills the space instead.
}




function drawCoverPage(doc: Doc, theme: PdfTheme, invoice: Invoice, fonts: Fonts) {
  const { width, height } = doc.page;
  const c = theme.colors;
  const accentText = getAccentTextColor(theme);
  const bandH = coverBandHeight(theme);
  drawWatermarkBand(doc, theme);

  if (theme.decor.cornerOrnament !== 'none') {
    const topY = bandH > 0 ? 18 + bandH + 24 : 90;
    drawCornerOrnament(doc, theme, 44, topY, 60, false);
    drawCornerOrnament(doc, theme, width - 44, height - 60, 60, true);
  }

  const logoSize = 130;
  const logoY = bandH > 0 ? 18 + Math.max(0, (bandH - logoSize) / 2) : 50;
  const logoX = width / 2 - logoSize / 2;
  
  doc.save();
  if (bandH > 0) {
    const cx = logoX + logoSize / 2;
    const cy = logoY + logoSize / 2;
    // Draw an elegant white badge with a delicate inner border to protect the logo against dark backgrounds
    doc.circle(cx, cy, logoSize / 2 + 10).fill('#FFFFFF');
    doc.lineWidth(1.5).strokeColor(theme.colors.accent2).circle(cx, cy, logoSize / 2 + 6).stroke();
  }
  drawIcon(doc, 'mlogo', logoX, logoY, logoSize);
  doc.restore();

  const titleY = logoY + logoSize + 24;
  const headingStr = getHeading(invoice.docType).toUpperCase();
  const titleFontSize = headingStr.length > 10 ? 30 : 38;
  doc
    .font(headingBoldFont(theme, fonts))
    .fontSize(titleFontSize)
    .fillColor(c.ink)
    .text(headingStr, 0, titleY, {
      width,
      align: 'center',
      characterSpacing: Math.min(theme.headingLetterSpacing, 3),
    });

  const clientName = [invoice.client?.title ? `${invoice.client.title}.` : '', invoice.client?.name || '']
    .filter(Boolean)
    .join(' ')
    .trim();
    
  let subY = titleY + 60;
  if (clientName) {
    doc
      .font(fonts.fontBold)
      .fontSize(10)
      .fillColor(c.muted)
      .text('PREPARED EXCLUSIVELY FOR', 0, subY, { width, align: 'center', characterSpacing: 2 });
    subY += 16;
    doc
      .font(headingBoldFont(theme, fonts))
      .fontSize(24)
      .fillColor(accentText)
      .text(clientName, 0, subY, { width, align: 'center' });
    subY += 40;
  } else {
    subY += 10;
  }

  drawSectionDivider(doc, theme, width / 2 - 120, subY, 240);
  
  const metaY = subY + 30;
  const metaCols = [
    { label: getNumberLabel(invoice.docType), value: invoice.invoiceNumber || '-' },
    { label: getDateLabel(invoice.docType), value: formatDate(invoice.invoiceDate) },
  ];
  if (invoice.dueDate) metaCols.push({ label: invoice.docType === 'quote' ? 'Valid Until' : 'Due Date', value: formatDate(invoice.dueDate) });
  const colW = width / metaCols.length;
  metaCols.forEach((m, i) => {
    const x = colW * i;
    doc
      .font(fonts.fontRegular)
      .fontSize(8)
      .fillColor(c.muted)
      .text(m.label.toUpperCase(), x, metaY, { width: colW, align: 'center', characterSpacing: 1 });
    doc
      .font(fonts.fontBold)
      .fontSize(11)
      .fillColor(c.ink)
      .text(m.value, x, metaY + 14, { width: colW, align: 'center' });
  });

  // Fill the empty space with an elegant event-specific luxury quote
  const spaceTop = metaY + 40;
  const spaceBottom = height - 120;
  if (spaceBottom - spaceTop > 120) {
    const quoteY = spaceTop + (spaceBottom - spaceTop) / 2 - 40;

    // Top thin decorative rule
    const ruleW = 140;
    const ruleX = width / 2 - ruleW / 2;
    doc.save();
    doc.moveTo(ruleX, quoteY - 10).lineTo(width / 2 - 8, quoteY - 10)
      .lineWidth(0.5).strokeOpacity(0.25).strokeColor(c.accent).stroke();
    doc.moveTo(width / 2 + 8, quoteY - 10).lineTo(ruleX + ruleW, quoteY - 10)
      .lineWidth(0.5).strokeOpacity(0.25).strokeColor(c.accent).stroke();
    // small diamond in centre of rule
    doc.moveTo(width / 2, quoteY - 14).lineTo(width / 2 + 5, quoteY - 10)
      .lineTo(width / 2, quoteY - 6).lineTo(width / 2 - 5, quoteY - 10)
      .closePath().fillOpacity(0.3).fill(c.accent2);
    doc.restore();

    // The main luxury italic quote — one for every event type
    const eventQuotes: Record<string, string> = {
      wedding:             'Where two hearts become one,\nand every detail tells your story.',
      reception:           'An evening of elegance, joy,\nand memories that last forever.',
      weddingAndReception: 'A day of vows, an evening of celebration —\ncrafted to perfection for you.',
      birthday:            'A celebration as grand\nas the life being honoured.',
      corporate:           'Excellence in every detail,\nprestige in every moment.',
      housewarming:        'A new chapter begins here,\nfilled with warmth and happiness.',
      temple:              'In the light of tradition and blessings,\nbeautifully arranged for you.',
      engagement:          'The beginning of your forever,\ncelebrated in style.',
      babyShower:          'A little one is on the way —\nwelcome them in the most beautiful way.',
      anniversary:         'Years of love, beautifully celebrated,\nand many more to come.',
      other:               'Crafting memories\nthat last a lifetime.',
    };
    const evtKey = (invoice.eventType || '').toLowerCase();
    const quote = eventQuotes[invoice.eventType || ''] || eventQuotes[evtKey] || 'Crafting memories\nthat last a lifetime.';
    const italicFont = theme.fonts.heading.startsWith('Times') ? 'Times-Italic' : 'Helvetica-Oblique';
    doc.save();
    doc.font(italicFont).fontSize(15).fillColor(accentText).fillOpacity(0.85);
    doc.text(quote, 60, quoteY, { width: width - 120, align: 'center', lineGap: 6 });
    doc.restore();

    // Bottom thin decorative rule
    const qH = doc.font(italicFont).fontSize(15).heightOfString(quote, { width: width - 120 });
    const ruleY2 = quoteY + qH + 16;
    doc.save();
    doc.moveTo(ruleX, ruleY2).lineTo(ruleX + ruleW, ruleY2)
      .lineWidth(0.5).strokeOpacity(0.2).strokeColor(c.accent).stroke();
    doc.restore();
  }

  doc
    .font(fonts.fontBold)
    .fontSize(11)
    .fillColor(accentText)
    .text(invoice.company?.name || '', 0, height - 90, { width, align: 'center' });
  const eventMeta =
    invoice.eventType && Object.prototype.hasOwnProperty.call(EVENT_META, invoice.eventType)
      ? EVENT_META[invoice.eventType]
      : undefined;
  const tagline = eventMeta ? eventMeta.tagline : 'Crafted with care for your special day';
  doc
    .font(fonts.fontRegular)
    .fontSize(9)
    .fillColor(c.muted)
    .text(tagline, 0, height - 74, { width, align: 'center' });
}

function drawInfoCards(doc: Doc, theme: PdfTheme, invoice: Invoice, fonts: Fonts, x: number, y: number, w: number): number {
  const c = theme.colors;
  const accentText = getAccentTextColor(theme);
  const gap = 16;
  const cardW = Math.floor((w - gap) / 2);
  const billLines: string[] = [];
  const titleText = invoice.client?.title ? `${invoice.client.title.trim().replace(/\.$/, '')}. ` : '';
  const displayName = `${titleText}${invoice.client?.name || ''}`.trim();
  if (displayName) billLines.push(displayName);
  if (invoice.client?.address) billLines.push(invoice.client.address);
  if (invoice.client?.phone) billLines.push(`Phone: ${invoice.client.phone}`);
  if (invoice.client?.email) billLines.push(`Email: ${invoice.client.email}`);

  const fromLines: string[] = [invoice.company?.name || '-'];
  if (invoice.company?.address) fromLines.push(invoice.company.address);
  if (invoice.company?.phone) fromLines.push(`Phone: ${invoice.company.phone}`);
  if (invoice.company?.email) fromLines.push(`Email: ${invoice.company.email}`);

  const measureLinesHeight = (lines: string[]) => {
    if (lines.length === 0) return 0;
    doc.font(fonts.fontBold).fontSize(11.5);
    let h = doc.heightOfString(lines[0] || '-', { width: cardW - 28 });
    doc.font(fonts.fontRegular).fontSize(9.5);
    for (let i = 1; i < lines.length; i++) {
      h += 3 + doc.heightOfString(lines[i], { width: cardW - 28 });
    }
    return h;
  };
  const cardH = Math.max(96, 30 + Math.max(measureLinesHeight(billLines), measureLinesHeight(fromLines)) + 16);

  const drawCard = (cx: number, title: string, lines: string[]) => {
    doc.save();
    doc.roundedRect(cx, y, cardW, cardH, 10).fill(theme.colors.paper);
    doc.lineWidth(1).strokeColor(c.border).roundedRect(cx, y, cardW, cardH, 10).stroke();
    doc
      .font(fonts.fontRegular)
      .fontSize(9)
      .fillColor(accentText)
      .text(title.toUpperCase(), cx + 14, y + 12, { characterSpacing: 1 });
    doc
      .font(fonts.fontBold)
      .fontSize(11.5)
      .fillColor(c.ink)
      .text(lines[0] || '-', cx + 14, y + 30, { width: cardW - 28 });
    doc.font(fonts.fontRegular).fontSize(9.5).fillColor(c.muted);
    for (let i = 1; i < lines.length; i++) {
      doc.text(lines[i], cx + 14, doc.y + 3, { width: cardW - 28 });
    }
    doc.restore();
  };

  if (billLines.length > 0) {
    drawCard(x, 'Bill to', billLines);
    drawCard(x + cardW + gap, 'From', fromLines);
  } else {
    drawCard(x, 'From', fromLines);
  }

  return y + cardH;
}

function parseQuoteItemText(txt: string): { name: string; type: string; qty: number } {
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

// Draws the line-items table (with a leading service-icon column) and returns the Y
// position after the last row. Quotes are grouped by the "Category - Item" prefix
// convention already used by the decorator template and never show pricing, matching
// today's legacy/modern behavior.
function drawLineItemsTable(doc: Doc, theme: PdfTheme, invoice: Invoice, fonts: Fonts, x: number, startY: number, w: number): number {
  const c = theme.colors;
  const accentText = getAccentTextColor(theme);
  const isQuote = invoice.docType === 'quote';
  const pageHeight = doc.page.height;
  const iconColW = 26;
  const qtyColW = 70;
  const priceColW = isQuote ? 0 : 90;
  const amountColW = isQuote ? 0 : 90;
  const descColW = w - iconColW - qtyColW - priceColW - amountColW;

  let y = startY;

  const ensureSpace = (rowH: number) => {
    if (y + rowH > pageHeight - PAGE_BOTTOM_RESERVE) {
      doc.addPage();
      y = 60;
    }
  };

  const drawHeaderRow = () => {
    ensureSpace(24);
    doc.save();
    doc.roundedRect(x, y, w, 22, 6).fill(c.accentSoft);
    doc.font(fonts.fontBold).fontSize(9).fillColor(accentText);
    doc.text('SERVICE', x + iconColW + 6, y + 6, { width: descColW - 6, characterSpacing: 0.5 });
    doc.text('QUANTITY', x + iconColW + descColW, y + 6, { width: qtyColW, align: 'center', characterSpacing: 0.5 });
    if (!isQuote) {
      doc.text('UNIT PRICE', x + iconColW + descColW + qtyColW, y + 6, { width: priceColW, align: 'right', characterSpacing: 0.5 });
      doc.text('AMOUNT', x + iconColW + descColW + qtyColW + priceColW, y + 6, { width: amountColW, align: 'right', characterSpacing: 0.5 });
    }
    doc.restore();
    y += 30;
  };

  const drawRow = (iconText: string, name: string, qtyText: string, priceText: string, amountText: string, zebra: boolean) => {
    const rowH = Math.max(20, doc.heightOfString(name, { width: descColW - 6 }) + 8);
    ensureSpace(rowH);
    if (zebra) {
      doc.save();
      doc.rect(x, y - 2, w, rowH).fill(c.accentSoft);
      doc.restore();
    }
    const icon = matchServiceIcon(iconText, invoice.iconStyle || 'abstract');
    icon(doc, x + 3, y, 16, c.accent, c.accent2);
    doc.font(fonts.fontRegular).fontSize(9.5).fillColor(c.ink);
    doc.text(name, x + iconColW + 6, y, { width: descColW - 6 });
    doc.fillColor(c.muted).text(qtyText, x + iconColW + descColW, y, { width: qtyColW, align: 'center' });
    if (!isQuote) {
      doc.text(priceText, x + iconColW + descColW + qtyColW, y, { width: priceColW, align: 'right' });
      doc
        .fillColor(c.ink)
        .font(fonts.fontBold)
        .text(amountText, x + iconColW + descColW + qtyColW + priceColW, y, { width: amountColW, align: 'right' });
    }
    y += rowH + 4;
  };

  if (isQuote) {
    const groups = new Map<string, Array<{ text: string; showHyphen?: boolean }>>();
    for (const it of invoice.items || []) {
      const desc = (it.description || (it.showHyphen ? '-' : '')).trim();
      const splitIdx = desc.indexOf(' - ');
      const cat = splitIdx > -1 ? desc.slice(0, splitIdx).trim() : 'Items';
      const itemText = splitIdx > -1 ? desc.slice(splitIdx + 3).trim() : desc;
      const list = groups.get(cat) ?? [];
      list.push({ text: itemText, showHyphen: it.showHyphen });
      groups.set(cat, list);
    }
    Array.from(groups.entries()).forEach(([cat, items]) => {
      // Deduplicate identical items to prevent UI double-clicks from repeating identical rows
      const uniqueItems = items.filter(
        (item, index, self) =>
          index === self.findIndex((t) => t.text === item.text && t.showHyphen === item.showHyphen)
      );

      ensureSpace(30);
      doc.font(fonts.fontBold).fontSize(11).fillColor(accentText).text(cat.toUpperCase(), x, y, { characterSpacing: 1 });
      y += 18;
      drawSectionDivider(doc, theme, x, y, w);
      y += 10;
      drawHeaderRow();
      let zebra = false;
      for (const raw of uniqueItems) {
        const { name, type, qty } = parseQuoteItemText(raw.text);
        drawRow(`${cat} - ${name} ${type}`, type ? `${name} — ${type}` : name, String(qty), '', '', zebra);
        zebra = !zebra;
      }
      y += 8;
    });
  } else {
    drawHeaderRow();
    let zebra = false;
    for (const item of invoice.items || []) {
      const qtyText =
        item.quantity === null || item.quantity === '' || item.quantity === undefined
          ? item.showHyphen
            ? '-'
            : ''
          : String(item.quantity);
      const isHidden = !!item.hideAmount;
      const priceText =
        isHidden || item.unitPrice === null || item.unitPrice === '' || item.unitPrice === undefined
          ? item.showHyphen || isHidden
            ? '-'
            : ''
          : formatCurrencyPdf(Number(item.unitPrice), fonts.fontRegular);
      const amtVal =
        !isHidden && item.quantity !== null && item.quantity !== '' && item.unitPrice !== null && item.unitPrice !== ''
          ? Number(item.quantity) * Number(item.unitPrice)
          : null;
      const amountText = amtVal === null ? (item.showHyphen || isHidden ? '-' : '') : formatCurrencyPdf(amtVal, fonts.fontRegular);
      drawRow(item.description || '', item.description || (item.showHyphen ? '-' : ''), qtyText, priceText, amountText, zebra);
      zebra = !zebra;
    }
  }

  return y;
}

function computeTotals(invoice: Invoice): { subtotal: number; tax: number; total: number; taxRate: number } {
  const subtotal = (invoice.items || []).reduce((sum, it) => sum + (Number(it.quantity) || 0) * (Number(it.unitPrice) || 0), 0);
  let taxRate = Number(invoice.taxRate) || 0;
  let tax = subtotal * taxRate;
  let total = subtotal + tax;
  if (invoice.useCustomTotal) {
    taxRate = 0;
    tax = 0;
    total = Number(invoice.customTotal) || 0;
  }
  return { subtotal, tax, total, taxRate };
}

function drawPricingCard(doc: Doc, theme: PdfTheme, invoice: Invoice, fonts: Fonts, x: number, startY: number, w: number): number {
  const c = theme.colors;
  const { subtotal, tax, total, taxRate } = computeTotals(invoice);
  const cardW = 264;
  const cardX = x + w - cardW;
  let cardH = 48;
  if (taxRate > 0) cardH += 44;

  let y = startY;
  if (y + cardH > doc.page.height - PAGE_BOTTOM_RESERVE) {
    doc.addPage();
    y = 60;
  }

  // Pick a total-amount color that always passes WCAG AA (>= 4.5:1) against cardBg,
  // preserving gold/teal highlights where they contrast and falling back to cardText otherwise.
  const preferredTotal = c.accent === c.cardBg ? c.accent2 : c.accent;
  const totalColor =
    contrastRatio(preferredTotal, c.cardBg) >= 4.5
      ? preferredTotal
      : contrastRatio(c.accent2, c.cardBg) >= 4.5
        ? c.accent2
        : c.cardText;

  doc.save();
  doc.roundedRect(cardX, y, cardW, cardH, 10).fill(c.cardBg);
  let cy = y + 14;
  if (taxRate > 0) {
    doc.font(fonts.fontRegular).fontSize(9).fillColor(c.cardText).fillOpacity(0.78);
    doc.text('Subtotal', cardX + 16, cy);
    doc
      .fillOpacity(1)
      .font(fonts.fontBold)
      .fillColor(c.cardText)
      .text(formatCurrencyPdf(subtotal, fonts.fontRegular), cardX + 16, cy, { width: cardW - 32, align: 'right' });
    cy += 19;
    doc.font(fonts.fontRegular).fontSize(9).fillColor(c.cardText).fillOpacity(0.78);
    doc.text(`Tax (${(taxRate * 100).toFixed(2)}%)`, cardX + 16, cy);
    doc
      .fillOpacity(1)
      .font(fonts.fontBold)
      .fillColor(c.cardText)
      .text(formatCurrencyPdf(tax, fonts.fontRegular), cardX + 16, cy, { width: cardW - 32, align: 'right' });
    cy += 25;
  }
  doc.font(fonts.fontRegular).fontSize(10).fillColor(c.cardText).fillOpacity(0.8).text('Total', cardX + 16, cy);
  doc
    .fillOpacity(1)
    .font(fonts.fontBold)
    .fontSize(14)
    .fillColor(totalColor)
    .text(formatCurrencyPdf(total, fonts.fontRegular), cardX + 16, cy, { width: cardW - 32, align: 'right' });
  doc.restore();

  return y + cardH;
}

function drawWhatsAppQrBlock(doc: Doc, theme: PdfTheme, fonts: Fonts, qr: Buffer | null, x: number, startY: number, w: number): number {
  if (!qr) return startY;
  const c = theme.colors;
  const size = 90;
  const cardH = size + 24;
  let y = startY;
  if (y + cardH > doc.page.height - PAGE_BOTTOM_RESERVE) {
    doc.addPage();
    y = 60;
  }
  doc.save();
  doc.roundedRect(x, y, w, cardH, 10).fill(theme.colors.paper);
  doc.lineWidth(1).strokeColor(c.border).roundedRect(x, y, w, cardH, 10).stroke();
  doc.image(qr, x + 16, y + 12, { width: size, height: size });
  doc
    .font(fonts.fontBold)
    .fontSize(11)
    .fillColor(c.ink)
    .text('Chat with us on WhatsApp', x + 16 + size + 16, y + 26, { width: w - size - 48 });
  doc
    .font(fonts.fontRegular)
    .fontSize(9)
    .fillColor(c.muted)
    .text('Scan to ask a question about this document', x + 16 + size + 16, y + 44, { width: w - size - 48 });
  doc.restore();
  return y + cardH;
}

function getDynamicThankYou(invoice: Invoice): string {
  const type = invoice.eventType || 'event';
  const clientName = invoice.client?.name?.trim();

  if (clientName) {
    const name = clientName.split(/\s+/)[0];
    const messages = [
      `Thank you for trusting us to bring your dream ${type} to life, ${name}.`,
      `We are truly honored to be part of your special ${type}, ${name}.`,
      `Crafting unforgettable memories for your ${type} is our greatest privilege.`,
      `Thank you, ${name}. We look forward to making your ${type} absolutely breathtaking.`,
      `Your vision, our passion. We can't wait to decorate your ${type}, ${name}.`,
      `Here’s to a flawless and beautifully designed ${type}. Thank you for choosing us, ${name}!`,
    ];
    const strToHash = (invoice.invoiceNumber || '') + name;
    const hash = strToHash.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    return messages[hash % messages.length];
  } else {
    const messages = [
      `Thank you for trusting us to bring your dream ${type} to life.`,
      `We are truly honored to be part of your special ${type}.`,
      `Crafting unforgettable memories for your ${type} is our greatest privilege.`,
      `We look forward to making your ${type} absolutely breathtaking.`,
      `Your vision, our passion. We can't wait to decorate your ${type}.`,
      `Here’s to a flawless and beautifully designed ${type}. Thank you for choosing us!`,
    ];
    const strToHash = (invoice.invoiceNumber || '') + 'noname';
    const hash = strToHash.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    return messages[hash % messages.length];
  }
}

function drawFooterSignature(doc: Doc, theme: PdfTheme, invoice: Invoice, fonts: Fonts) {
  const { width, height } = doc.page;
  const c = theme.colors;
  const text = getDynamicThankYou(invoice);
  doc.font(fonts.fontRegular).fontSize(10);
  // PDFKit still auto-paginates a lineBreak:false text run if y + its line height would
  // cross the document's actual bottom margin (doc.page.margins.bottom, 50pt from
  // startDoc's `new PDFDocument({ margin: 50 })) — that margin is unrelated to the 18px
  // visual frame drawn by paintPage(), so clamping against the visual frame alone (as a
  // first pass here did) silently pushed the footer onto a blank trailing page.
  const lineH = doc.currentLineHeight();
  const marginBottom = (doc.page as any).margins?.bottom ?? 50;
  const y = Math.min(height - 44, height - marginBottom - lineH - 2);
  drawSectionDivider(doc, theme, width / 2 - 80, y - 10, 160);
  const textW = doc.widthOfString(text);
  doc.fillColor(c.muted).text(text, width / 2 - textW / 2, y, { width: textW + 2, lineBreak: false });
  void invoice;
}

// --- Optional premium sections. Each is a no-op (returns startY unchanged) when its
// data is empty, so these are safe to call unconditionally for every invoice. ---

function drawWhyChooseUs(doc: Doc, theme: PdfTheme, fonts: Fonts, x: number, startY: number, w: number, items: string[]): number {
  if (!items.length) return startY;
  const c = theme.colors;
  const accentText = getAccentTextColor(theme);
  let y = startY;
  if (y + 22 > doc.page.height - PAGE_BOTTOM_RESERVE) {
    doc.addPage();
    y = 60;
  }
  doc.font(fonts.fontBold).fontSize(11).fillColor(accentText).text('WHY CHOOSE US', x, y, { characterSpacing: 1 });
  y += 22;
  for (const item of items) {
    const rowH = Math.max(16, doc.font(fonts.fontRegular).fontSize(9.5).heightOfString(item, { width: w - 20 }) + 4);
    if (y + rowH > doc.page.height - PAGE_BOTTOM_RESERVE) {
      doc.addPage();
      y = 60;
    }
    doc.save();
    doc.circle(x + 4, y + 6, 2.4).fill(c.accent2);
    doc.restore();
    doc.font(fonts.fontRegular).fontSize(9.5).fillColor(c.ink).text(item, x + 16, y, { width: w - 16 });
    y += rowH + 4;
  }
  return y + 8;
}

function drawBadgeRow(doc: Doc, theme: PdfTheme, fonts: Fonts, x: number, startY: number, w: number, badges: string[]): number {
  if (!badges.length) return startY;
  const c = theme.colors;
  const accentText = getAccentTextColor(theme);
  let y = startY;
  const rowH = 24;
  if (y + rowH > doc.page.height - PAGE_BOTTOM_RESERVE) {
    doc.addPage();
    y = 60;
  }
  let cx = x;
  doc.font(fonts.fontBold).fontSize(8.5);
  for (const b of badges) {
    const label = b.toUpperCase();
    const tw = doc.widthOfString(label, { characterSpacing: 0.5 });
    const pillW = tw + 20;
    if (cx + pillW > x + w) {
      cx = x;
      y += rowH + 8;
      if (y + rowH > doc.page.height - PAGE_BOTTOM_RESERVE) {
        doc.addPage();
        y = 60;
      }
    }
    doc.save();
    doc.roundedRect(cx, y, pillW, rowH, rowH / 2).fill(c.accentSoft);
    doc.fillColor(accentText).text(label, cx + 10, y + 7, { characterSpacing: 0.5, lineBreak: false });
    doc.restore();
    cx += pillW + 8;
  }
  return y + rowH + 10;
}

function drawTimeline(
  doc: Doc,
  theme: PdfTheme,
  fonts: Fonts,
  x: number,
  startY: number,
  w: number,
  items: Array<{ time: string; label: string }>
): number {
  if (!items.length) return startY;
  const c = theme.colors;
  const accentText = getAccentTextColor(theme);
  let y = startY;
  if (y + 22 > doc.page.height - PAGE_BOTTOM_RESERVE) {
    doc.addPage();
    y = 60;
  }
  doc.font(fonts.fontBold).fontSize(11).fillColor(accentText).text('EVENT TIMELINE', x, y, { characterSpacing: 1 });
  y += 22;
  const timeColW = 74;
  for (const item of items) {
    const rowH = Math.max(18, doc.font(fonts.fontRegular).fontSize(9.5).heightOfString(item.label, { width: w - timeColW - 20 }) + 4);
    if (y + rowH > doc.page.height - PAGE_BOTTOM_RESERVE) {
      doc.addPage();
      y = 60;
    }
    doc.save();
    doc.circle(x + 4, y + 5, 3).fill(c.accent);
    doc.restore();
    doc.font(fonts.fontBold).fontSize(9.5).fillColor(accentText).text(item.time, x + 16, y, { width: timeColW });
    doc.font(fonts.fontRegular).fontSize(9.5).fillColor(c.ink).text(item.label, x + timeColW + 16, y, { width: w - timeColW - 16 });
    y += rowH + 6;
  }
  return y + 8;
}

function drawTestimonials(
  doc: Doc,
  theme: PdfTheme,
  fonts: Fonts,
  x: number,
  startY: number,
  w: number,
  items: Array<{ name: string; quote: string }>
): number {
  if (!items.length) return startY;
  const c = theme.colors;
  const accentText = getAccentTextColor(theme);
  let y = startY;
  if (y + 22 > doc.page.height - PAGE_BOTTOM_RESERVE) {
    doc.addPage();
    y = 60;
  }
  doc.font(fonts.fontBold).fontSize(11).fillColor(accentText).text('WHAT OUR CLIENTS SAY', x, y, { characterSpacing: 1 });
  y += 22;
  const italicFont = theme.fonts.heading.startsWith('Times') ? 'Times-Italic' : 'Helvetica-Oblique';
  for (const t of items) {
    const quoteText = `"${t.quote}"`;
    const qh = doc.font(italicFont).fontSize(10).heightOfString(quoteText, { width: w - 24 });
    const rowH = qh + 22;
    if (y + rowH > doc.page.height - PAGE_BOTTOM_RESERVE) {
      doc.addPage();
      y = 60;
    }
    doc.save();
    doc.rect(x, y, 3, rowH - 6).fill(c.accent2);
    doc.restore();
    doc.font(italicFont).fontSize(10).fillColor(c.ink).text(quoteText, x + 16, y, { width: w - 24 });
    doc
      .font(fonts.fontBold)
      .fontSize(9)
      .fillColor(c.muted)
      .text(`- ${t.name}`, x + 16, y + qh + 4, { width: w - 24 });
    y += rowH;
  }
  return y + 8;
}

function drawTerms(doc: Doc, theme: PdfTheme, fonts: Fonts, x: number, startY: number, w: number, terms: string): number {
  if (!terms.trim()) return startY;
  const c = theme.colors;
  const accentText = getAccentTextColor(theme);
  let y = startY;
  if (y + 22 > doc.page.height - PAGE_BOTTOM_RESERVE) {
    doc.addPage();
    y = 60;
  }
  doc.font(fonts.fontBold).fontSize(11).fillColor(accentText).text('TERMS & CONDITIONS', x, y, { characterSpacing: 1 });
  y += 20;
  const th = doc.font(fonts.fontRegular).fontSize(9).heightOfString(terms, { width: w });
  if (y + th > doc.page.height - PAGE_BOTTOM_RESERVE) {
    doc.addPage();
    y = 60;
  }
  doc.font(fonts.fontRegular).fontSize(9).fillColor(c.muted).text(terms, x, y, { width: w });
  return y + th + 10;
}

function drawThankYouPage(doc: Doc, theme: PdfTheme, invoice: Invoice, fonts: Fonts) {
  doc.addPage();
  const { width, height } = doc.page;
  const c = theme.colors;
  const accentText = getAccentTextColor(theme);

  // Add the luxurious centerpiece to the thank you page background.
  // We make it smaller and place it higher so it acts like a crest and doesn't overlap the text.
  drawCenterpiece(doc, theme, width / 2 - 90, height / 2 - 280, 180, invoice.eventType);

  doc
    .font(headingBoldFont(theme, fonts))
    .fontSize(30)
    .fillColor(c.ink)
    .text('THANK YOU', 0, height / 2 - 100, { width, align: 'center', characterSpacing: theme.headingLetterSpacing });
    
  // Use the highly personalized, dynamic thank you messages instead of the standard template
  const msg = getDynamicThankYou(invoice);
  doc
    .font(fonts.fontRegular)
    .fontSize(11)
    .fillColor(c.ink)
    .text(msg, width / 2 - 220, height / 2 - 40, { width: 440, align: 'center', lineGap: 4 });
    
  drawSectionDivider(doc, theme, width / 2 - 90, height / 2 + 10, 180);
  
  // Next Steps section to guide the client professionally
  doc
    .font(fonts.fontBold)
    .fontSize(10)
    .fillColor(accentText)
    .text('NEXT STEPS', 0, height / 2 + 30, { width, align: 'center', characterSpacing: 1 });
  
  const nextSteps = [
    '1. Review this proposal and let us know of any adjustments',
    '2. Confirm your booking by placing an advance payment',
    '3. Sit back and relax while we bring your vision to life'
  ];
  
  doc.font(fonts.fontRegular).fontSize(9.5).fillColor(c.muted);
  let stepY = height / 2 + 50;
  nextSteps.forEach(step => {
    doc.text(step, 0, stepY, { width, align: 'center' });
    stepY += 16;
  });

  // Footer Company Info
  doc
    .font(fonts.fontBold)
    .fontSize(11)
    .fillColor(accentText)
    .text(invoice.company?.name || '', 0, height - 90, { width, align: 'center' });
    
  const contactParts = [];
  if (invoice.company?.phone) contactParts.push(invoice.company.phone);
  if (invoice.company?.email) contactParts.push(invoice.company.email);
  if (contactParts.length > 0) {
    doc
      .font(fonts.fontRegular)
      .fontSize(9)
      .fillColor(c.muted)
      .text(contactParts.join('  •  '), 0, height - 74, { width, align: 'center' });
  }
}

function renderItemsBody(doc: Doc, theme: PdfTheme, invoice: Invoice, fonts: Fonts, qr: Buffer | null) {
  const contentX = 40;
  const contentW = doc.page.width - 80;
  let y = 50;

  doc
    .font(fonts.fontBold)
    .fontSize(9)
    .fillColor(getAccentTextColor(theme))
    .text(`${getNumberLabel(invoice.docType)}: ${invoice.invoiceNumber || '-'}`, contentX, y, { characterSpacing: 0.5 });
  y += 20;

  y = drawInfoCards(doc, theme, invoice, fonts, contentX, y, contentW);
  y += 20;

  y = drawLineItemsTable(doc, theme, invoice, fonts, contentX, y, contentW);
  y += 12;

  if (invoice.docType !== 'quote') {
    y = drawPricingCard(doc, theme, invoice, fonts, contentX, y, contentW);
    y += 20;
  }

  y = drawWhyChooseUs(doc, theme, fonts, contentX, y, contentW, invoice.whyChooseUs || []);
  y = drawBadgeRow(doc, theme, fonts, contentX, y, contentW, invoice.badges || []);
  y = drawTimeline(doc, theme, fonts, contentX, y, contentW, invoice.timeline || []);
  y = drawTestimonials(doc, theme, fonts, contentX, y, contentW, invoice.testimonials || []);
  y = drawTerms(doc, theme, fonts, contentX, y, contentW, invoice.terms || '');

  drawWhatsAppQrBlock(doc, theme, fonts, qr, contentX, y, contentW);
  // Footer signature is intentionally omitted here for Premium Quotes/Invoices
  // because they have a dedicated 'THANK YOU' page at the end of the document.
}

function renderReceiptBody(doc: Doc, theme: PdfTheme, invoice: Invoice, fonts: Fonts, qr: Buffer | null) {
  const c = theme.colors;
  const contentX = 40;
  const contentW = doc.page.width - 80;
  let y = 50;

  const chipSize = 56;
  doc.save();
  doc.roundedRect(contentX, y, chipSize, chipSize, 12).fill('#FFFFFF');
  doc.lineWidth(1).strokeColor(c.border).roundedRect(contentX, y, chipSize, chipSize, 12).stroke();
  drawIcon(doc, 'mlogo', contentX + 8, y + 8, chipSize - 16);
  doc.restore();

  doc
    .font(headingBoldFont(theme, fonts))
    .fontSize(22)
    .fillColor(c.ink)
    .text(getHeading(invoice.docType).toUpperCase(), contentX + chipSize + 16, y + 6, { characterSpacing: theme.headingLetterSpacing });
  doc
    .font(fonts.fontRegular)
    .fontSize(10)
    .fillColor(c.muted)
    .text(`${getNumberLabel(invoice.docType)}: ${invoice.invoiceNumber || '-'}`, contentX + chipSize + 16, y + 30);

  y += chipSize + 24;
  y = drawInfoCards(doc, theme, invoice, fonts, contentX, y, contentW);
  y += 24;

  const pay = invoice.payment;
  const amount = pay?.amount ?? 0;

  doc.save();
  doc.roundedRect(contentX, y, contentW, 64, 12).fill(c.cardBg);
  doc.font(fonts.fontRegular).fontSize(10).fillColor(c.cardText).fillOpacity(0.8).text('Payment received', contentX + 16, y + 12);
  doc
    .fillOpacity(1)
    .font(fonts.fontBold)
    .fontSize(22)
    .fillColor(c.cardText)
    .text(formatCurrencyPdf(amount, fonts.fontRegular), contentX + 16, y + 28);
  if (pay?.date) {
    doc
      .font(fonts.fontRegular)
      .fontSize(9)
      .fillOpacity(0.8)
      .fillColor(c.cardText)
      .text(`on ${pay.date}`, contentX, y + 16, { width: contentW - 16, align: 'right' });
  }
  doc.fillOpacity(1).restore();
  y += 64 + 20;

  doc.save();
  doc.roundedRect(contentX, y, contentW, 60, 10).fill(theme.colors.paper);
  doc.lineWidth(1).strokeColor(c.border).roundedRect(contentX, y, contentW, 60, 10).stroke();
  const mid = contentX + contentW / 2;
  doc.font(fonts.fontRegular).fontSize(9).fillColor(c.muted).text('PAYMENT TYPE', contentX + 16, y + 14, { characterSpacing: 0.5 });
  doc.font(fonts.fontBold).fontSize(11).fillColor(c.ink).text(pay?.type || '-', contentX + 16, y + 30);
  doc.font(fonts.fontRegular).fontSize(9).fillColor(c.muted).text('METHOD', mid + 16, y + 14, { characterSpacing: 0.5 });
  doc.font(fonts.fontBold).fontSize(11).fillColor(c.ink).text(pay?.method || '-', mid + 16, y + 30);
  doc.restore();
  y += 60 + 20;

  drawWhatsAppQrBlock(doc, theme, fonts, qr, contentX, y, contentW);
  drawFooterSignature(doc, theme, invoice, fonts);
}

export async function renderPremiumDocument(res: Response, invoice: Invoice, theme: PdfTheme): Promise<void> {
  if (theme.layout === 'editorialSplit') {
    return renderEditorialSplit(res, invoice, theme);
  }
  if (theme.layout === 'royalDossier') {
    return renderRoyalDossier(res, invoice, theme);
  }
  if (theme.layout === 'atelierBento') {
    return renderAtelierBento(res, invoice, theme);
  }
  if (theme.layout === 'swissPoster') {
    return renderSwissPoster(res, invoice, theme);
  }

  const filename = buildPdfFilename(invoice);
  const doc = startDoc(res, filename, invoice) as Doc;
  // Use Inter (clean modern sans) for modern/contemporary/studio themes; keep serif pairing for traditional/luxury themes
  const INTER_THEMES = new Set(['corporate', 'modernMinimal', 'contemporaryEvent', 'swissGrid', 'sunsetSangeet', 'midnightGala']);
  const fonts: Fonts = INTER_THEMES.has(theme.id)
    ? resolveInterFonts(doc)
    : resolveFonts(doc);


  doc.on('pageAdded', () => paintPage(doc, theme));
  paintPage(doc, theme);

  const qr = await buildWhatsAppQrBuffer(invoice);

  if (invoice.docType === 'receipt') {
    renderReceiptBody(doc, theme, invoice, fonts, qr);
  } else {
    drawCoverPage(doc, theme, invoice, fonts);
    doc.addPage();
    renderItemsBody(doc, theme, invoice, fonts, qr);
    drawThankYouPage(doc, theme, invoice, fonts);
  }

  doc.end();
}
