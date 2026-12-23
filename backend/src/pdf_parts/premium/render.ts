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
      if (theme.colors.accent2 !== theme.colors.accent) {
        doc.rect(18, 18 + coverBandHeight(theme) - 3, width - 36, 3).fill(theme.colors.accent2);
      }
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




interface ThemeCoverVoice {
  edition: string;
  collectionKicker: string;
  defaultTitle: string;
  eventSuffix: string;
  defaultSub: string;
  defaultQuote: string;
  defaultPillars: Array<{ title: string; subtitle: string; badge: string }>;
}

const THEME_COVER_VOICES: Record<string, ThemeCoverVoice> = {
  luxury: {
    edition: 'GOLD & IVORY EDITION',
    collectionKicker: 'SIGNATURE LUXURY COLLECTION',
    defaultTitle: 'Classic Gold & Ivory Styling',
    eventSuffix: 'Gold & Ivory Edition',
    defaultSub: 'Fresh florals, warm lighting & refined stage details crafted for your event',
    defaultQuote: 'Thoughtful details and timeless style\nfor moments you will always remember.',
    defaultPillars: [
      { title: 'Custom Floral Styling', subtitle: 'Curated fresh flowers in warm ivory & gold', badge: '01' },
      { title: 'Warm Ambient Lighting', subtitle: 'Soft venue glow & statement stage highlights', badge: '02' },
      { title: 'Signature Stage Backdrop', subtitle: 'Bespoke centerpiece tailored to your venue', badge: '03' },
      { title: 'End-to-End Setup Crew', subtitle: 'Smooth installation from start to finish', badge: '04' },
    ],
  },
  wedding: {
    edition: 'WEDDING CELEBRATION EDITION',
    collectionKicker: 'SIGNATURE WEDDING COLLECTION',
    defaultTitle: 'Grand Wedding & Floral Decor',
    eventSuffix: 'Grand Wedding Decor',
    defaultSub: 'Fresh flower gardens, traditional garlands & welcoming stage styling',
    defaultQuote: 'Two families coming together,\nwith every detail styled from the heart.',
    defaultPillars: [
      { title: 'Wedding Stage & Mandap', subtitle: 'Custom backdrop framing & fresh floral gardens', badge: '01' },
      { title: 'Grand Entrance Gates', subtitle: 'Welcoming mugappu arches & doorway florals', badge: '02' },
      { title: 'Fresh Flower Garlands', subtitle: 'Handcrafted maalai, veni & floral accents', badge: '03' },
      { title: 'On-Time Venue Setup', subtitle: 'Complete styling ready ahead of your guests', badge: '04' },
    ],
  },
  corporate: {
    edition: 'CORPORATE EVENT EDITION',
    collectionKicker: 'EXECUTIVE STAGE SERIES',
    defaultTitle: 'Corporate Stage & Venue Styling',
    eventSuffix: 'Executive Production',
    defaultSub: 'Clean stage framing, structured layouts & dependable on-time setup',
    defaultQuote: 'Clean presentation in every corner,\norganized smoothly from start to finish.',
    defaultPillars: [
      { title: 'Main Stage & Backdrop', subtitle: 'Clean fascia, podium & brand framing', badge: '01' },
      { title: 'Venue & Entrance Lighting', subtitle: 'Balanced stage wash & welcoming entry cues', badge: '02' },
      { title: 'Signage & Guest Flow', subtitle: 'Clear welcome boards & organized seating', badge: '03' },
      { title: 'Punctual Handover', subtitle: 'Setup completed well before doors open', badge: '04' },
    ],
  },
  modernMinimal: {
    edition: 'MODERN MINIMAL EDITION',
    collectionKicker: 'CONTEMPORARY CLEAN SERIES',
    defaultTitle: 'Clean & Modern Event Styling',
    eventSuffix: 'Modern Minimal Style',
    defaultSub: 'Simple architectural lines, soft tones & balanced visual spaces',
    defaultQuote: 'Simple forms, clean balance,\nand spaces that feel effortless.',
    defaultPillars: [
      { title: 'Clean Stage Framing', subtitle: 'Modern panels, neat lines & open layouts', badge: '01' },
      { title: 'Soft Layered Drapery', subtitle: 'Muted tones & refined fabric finishes', badge: '02' },
      { title: 'Focused Accent Lights', subtitle: 'Warm spotlights & clean ambient glow', badge: '03' },
      { title: 'Neat Venue Execution', subtitle: 'Careful setup with zero visual clutter', badge: '04' },
    ],
  },
  elegantClassic: {
    edition: 'ELEGANT CLASSIC EDITION',
    collectionKicker: 'CLASSIC CELEBRATION SERIES',
    defaultTitle: 'Timeless Floral & Venue Decor',
    eventSuffix: 'Classic Style Edition',
    defaultSub: 'Soft ivory drapes, fresh greenery & tasteful lighting across your venue',
    defaultQuote: 'Classic beauty never fades —\nit stays warm in every photograph.',
    defaultPillars: [
      { title: 'Classic Stage Drapery', subtitle: 'Soft pleated fabrics & subtle gold trims', badge: '01' },
      { title: 'Fresh Garden Foliage', subtitle: 'Roses, lush greens & ivory accents', badge: '02' },
      { title: 'Welcoming Walkway', subtitle: 'Stylish entrance frames & photo corners', badge: '03' },
      { title: 'Attentive Coordination', subtitle: 'Caring support from planning to wrap-up', badge: '04' },
    ],
  },
  southIndianTraditional: {
    edition: 'SOUTH INDIAN TRADITION',
    collectionKicker: 'TRADITIONAL HERITAGE SERIES',
    defaultTitle: 'Classic Traditional Decor',
    eventSuffix: 'Traditional Styling',
    defaultSub: 'Fresh jasmine, marigold, plantain trees & cultural heritage motifs',
    defaultQuote: 'Rich culture, fragrant flowers,\nand timeless warmth for your family.',
    defaultPillars: [
      { title: 'Traditional Arch & Stage', subtitle: 'Classic carved panels & cultural backdrops', badge: '01' },
      { title: 'Vazhaimaram & Toranam', subtitle: 'Fresh plantain, mango leaves & marigold', badge: '02' },
      { title: 'Brass Lamps & Pillars', subtitle: 'Traditional oil lamps & entrance accents', badge: '03' },
      { title: 'Early Morning Setup', subtitle: 'Ready well ahead of your event start', badge: '04' },
    ],
  },
  weddingReception: {
    edition: 'RECEPTION GALA EDITION',
    collectionKicker: 'GRAND RECEPTION SERIES',
    defaultTitle: 'Grand Reception & Stage Decor',
    eventSuffix: 'Evening Reception Decor',
    defaultSub: 'Wide floral backdrops, romantic lighting & a welcoming evening stage',
    defaultQuote: 'An evening filled with music, warmth,\nand memories to treasure forever.',
    defaultPillars: [
      { title: 'Grand Reception Stage', subtitle: 'Wide floral garden & statement seating', badge: '01' },
      { title: 'Chandelier & Fairy Glow', subtitle: 'Crystal drops & romantic stage lighting', badge: '02' },
      { title: 'Red Carpet & Selfie Zone', subtitle: 'Floral entrance & guest photo backdrop', badge: '03' },
      { title: 'Evening-Ready Team', subtitle: 'Polished finish before guests arrive', badge: '04' },
    ],
  },
  weddingAndReception: {
    edition: 'WEDDING & RECEPTION EDITION',
    collectionKicker: 'FULL CELEBRATION PACKAGE',
    defaultTitle: 'Morning Ceremony to Evening Reception',
    eventSuffix: 'Wedding & Reception Decor',
    defaultSub: 'Smooth transitions from morning rituals to an unforgettable evening gala',
    defaultQuote: 'Two joyful celebrations styled smoothly\nfrom morning welcome to evening lights.',
    defaultPillars: [
      { title: 'Morning Event Stage', subtitle: 'Traditional floral mandap & seating setup', badge: '01' },
      { title: 'Evening Stage Refresh', subtitle: 'Transformed backdrop & reception lighting', badge: '02' },
      { title: 'All-Day Entrance Decor', subtitle: 'Grand welcome gates styled for both events', badge: '03' },
      { title: 'Smooth Midday Changeover', subtitle: 'Dedicated crew handling the full transition', badge: '04' },
    ],
  },
  mandapPandal: {
    edition: 'MANDAP & PANDAL EDITION',
    collectionKicker: 'CUSTOM MANDAP SERIES',
    defaultTitle: 'Grand Mandap & Pandal Design',
    eventSuffix: 'Custom Mandap Decor',
    defaultSub: 'Custom pillars, canopy florals & statement entrance mugappu structures',
    defaultQuote: 'Built with care by skilled hands\nto frame your family’s proudest moments.',
    defaultPillars: [
      { title: 'Custom Mandap Pillars', subtitle: 'Strong canopy framing & rich drapery', badge: '01' },
      { title: 'Hanging Flower Drops', subtitle: 'Fresh jasmine, lotus & rose garlands', badge: '02' },
      { title: 'First & Second Gateways', subtitle: 'Grand entrance mugappu pandal arches', badge: '03' },
      { title: 'Master Craftsmanship', subtitle: 'Sturdy build & neat finishing touches', badge: '04' },
    ],
  },
  floral: {
    edition: 'GARDEN FLORAL EDITION',
    collectionKicker: 'FRESH FLORAL COLLECTION',
    defaultTitle: 'Fresh Blossom & Garden Styling',
    eventSuffix: 'Fresh Floral Plan',
    defaultSub: 'Fresh seasonal flowers, green foliage arches & vibrant natural beauty',
    defaultQuote: 'Fresh flowers and natural greenery\nbringing life to every corner of your event.',
    defaultPillars: [
      { title: 'Fresh Seasonal Flowers', subtitle: 'Handpicked roses, orchids & lotus blooms', badge: '01' },
      { title: 'Green Foliage Backdrops', subtitle: 'Lush greenery & natural floral arches', badge: '02' },
      { title: 'Table & Corner Accents', subtitle: 'Fresh centerpieces & welcome floral stands', badge: '03' },
      { title: 'Peak-Freshness Placement', subtitle: 'Timed flower work for lasting vibrancy', badge: '04' },
    ],
  },
  royalHeritage: {
    edition: 'ROYAL HERITAGE EDITION',
    collectionKicker: 'ROYAL PALACE COLLECTION',
    defaultTitle: 'Grand Palace & Heritage Decor',
    eventSuffix: 'Royal Heritage Styling',
    defaultSub: 'Rich velvet tones, grand stage framing & warm hospitality for guests',
    defaultQuote: 'Grand warmth, classic richness,\nand a welcoming setting for every guest.',
    defaultPillars: [
      { title: 'Grand Stage Crest', subtitle: 'Rich backdrops & ornate arch framing', badge: '01' },
      { title: 'Crystal Chandelier Glow', subtitle: 'Warm brass & chandelier illumination', badge: '02' },
      { title: 'Grand Entrance Walkway', subtitle: 'Statement arches & red carpet entry', badge: '03' },
      { title: 'Detailed Venue Finishing', subtitle: 'Meticulous care across every guest zone', badge: '04' },
    ],
  },
  festiveCelebration: {
    edition: 'FESTIVE CELEBRATION EDITION',
    collectionKicker: 'FESTIVE JOY COLLECTION',
    defaultTitle: 'Vibrant Festive & Floral Decor',
    eventSuffix: 'Festive Celebration Decor',
    defaultSub: 'Bright festive colours, sparkling lights & joyful celebration styling',
    defaultQuote: 'Bright colours, joyful smiles,\nand celebration in every corner.',
    defaultPillars: [
      { title: 'Vibrant Colour Themes', subtitle: 'Bright flowers, drapes & cheerful props', badge: '01' },
      { title: 'Fun Selfie & Photo Booths', subtitle: 'Custom photo corners & welcome boards', badge: '02' },
      { title: 'Sparkling Light Displays', subtitle: 'Warm fairy lights & colourful stage glow', badge: '03' },
      { title: 'Full-Service Setup', subtitle: 'Hassle-free styling from start to finish', badge: '04' },
    ],
  },
  contemporaryEvent: {
    edition: 'STUDIO DESIGN EDITION',
    collectionKicker: 'CONTEMPORARY EVENT SERIES',
    defaultTitle: 'Contemporary Venue Styling',
    eventSuffix: 'Studio Styling',
    defaultSub: 'Modern colour palettes, sleek backdrops & clean ambient lighting',
    defaultQuote: 'Fresh design ideas, neat craftsmanship,\nand spaces made to impress every guest.',
    defaultPillars: [
      { title: 'Sleek Backdrop Panels', subtitle: 'Modern geometric panels & focal seating', badge: '01' },
      { title: 'Balanced Mood Lighting', subtitle: 'Clean warm & cool venue lighting design', badge: '02' },
      { title: 'Custom Event Signage', subtitle: 'Modern welcome boards & display stands', badge: '03' },
      { title: 'Organized Setup Crew', subtitle: 'Smooth, clean setup ready on schedule', badge: '04' },
    ],
  },
};

function getThemeCoverVoice(theme: PdfTheme): ThemeCoverVoice {
  return THEME_COVER_VOICES[theme.id] || THEME_COVER_VOICES.luxury;
}

function drawSafeCornerOrnaments(doc: Doc, theme: PdfTheme, topY = 36) {
  if (theme.decor.cornerOrnament === 'none') return;
  const { width, height } = doc.page;
  const kind = theme.decor.cornerOrnament;
  doc.save();
  if (kind === 'crest') {
    drawCornerOrnament(doc, theme, 34, topY, 26, false);
    drawCornerOrnament(doc, theme, width - 60, height - 62, 26, true);
  } else if (kind === 'corner-ticks') {
    drawCornerOrnament(doc, theme, 34, topY, 22, false);
    drawCornerOrnament(doc, theme, width - 34, height - 56, 22, true);
  } else if (kind === 'flower' || kind === 'sparkle') {
    drawCornerOrnament(doc, theme, 40, topY, 34, false);
    drawCornerOrnament(doc, theme, width - 62, height - 60, 34, true);
  } else {
    drawCornerOrnament(doc, theme, 36, topY, 34, false);
    drawCornerOrnament(doc, theme, width - 36, height - 64, 34, true);
  }
  doc.restore();
}

function drawCoverPage(doc: Doc, theme: PdfTheme, invoice: Invoice, fonts: Fonts) {
  const { width, height } = doc.page;
  const c = theme.colors;
  const accentText = getAccentTextColor(theme);
  const bandH = coverBandHeight(theme);
  const prevBottomMargin = (doc.page as any).margins?.bottom ?? 50;
  if ((doc.page as any).margins) {
    (doc.page as any).margins.bottom = 0;
  }

  try {
    drawWatermarkBand(doc, theme);

    const topOrnamentY = bandH > 0 ? 18 + bandH + 14 : 38;
    drawSafeCornerOrnaments(doc, theme, topOrnamentY);

    const logoSize = bandH > 0 ? Math.min(112, Math.max(88, bandH - 22)) : 96;
    const logoY = bandH > 0 ? 18 + Math.max(0, (bandH - logoSize) / 2) : 42;
    const cx = width / 2;
    const logoX = cx - logoSize / 2;
    const cy = logoY + logoSize / 2;

    doc.save();
    doc.circle(cx, cy, logoSize / 2 + 8).fill('#FFFFFF');
    doc
      .lineWidth(bandH > 0 ? 1.4 : 1)
      .strokeColor(c.accent2 !== c.bg ? c.accent2 : c.border)
      .circle(cx, cy, logoSize / 2 + 4)
      .stroke();
    drawIcon(doc, 'mlogo', logoX, logoY, logoSize);
    doc.restore();

    const eventMeta =
      invoice.eventType && Object.prototype.hasOwnProperty.call(EVENT_META, invoice.eventType)
        ? EVENT_META[invoice.eventType]
        : undefined;
    const voice = getThemeCoverVoice(theme);
    const occasionLabel = eventMeta ? eventMeta.label : 'Event Styling';
    const isQuote = invoice.docType === 'quote';
    const tagline = eventMeta ? eventMeta.tagline : 'Crafted with care for your special day';

    let y = bandH > 0 ? Math.max(18 + bandH + 14, cy + logoSize / 2 + 16) : logoY + logoSize + 18;

    // 1. Dynamic Theme + Occasion Eyebrow + Main Document Heading
    const eyebrowContext = eventMeta
      ? eventMeta.label.toUpperCase()
      : isQuote
        ? 'DECOR PROPOSAL'
        : 'EVENT INVOICE';
    doc
      .font(fonts.fontBold)
      .fontSize(7.6)
      .fillColor(accentText)
      .text(`${voice.edition}  •  ${eyebrowContext}`, MARGIN, y, {
        width: width - MARGIN * 2,
        align: 'center',
        characterSpacing: 1.5,
      });
    y += 14;

    const headingStr = getHeading(invoice.docType).toUpperCase();
    const titleFontSize = headingStr.length > 10 ? 28 : 34;
    doc
      .font(headingBoldFont(theme, fonts))
      .fontSize(titleFontSize)
      .fillColor(c.ink)
      .text(headingStr, 0, y, {
        width,
        align: 'center',
        characterSpacing: Math.min(theme.headingLetterSpacing, 3),
        lineBreak: false,
      });
    y += titleFontSize + 6;

    drawSectionDivider(doc, theme, cx - 110, y, 220);
    y += 15;

    // 2. Client Presentation & Metadata Plaque Card
    const contentX = MARGIN;
    const contentW = width - MARGIN * 2;
    const clientDisplayName = buildClientDisplayName(invoice);
    const clientSub = [invoice.client?.address, invoice.client?.phone].filter(Boolean).join('  •  ');
    const cardPadX = 20;
    const cardInnerW = contentW - cardPadX * 2;

    const plaqueEyebrow = clientDisplayName
      ? 'PREPARED EXCLUSIVELY FOR'
      : eventMeta
        ? `${eventMeta.label.toUpperCase()}  •  ${isQuote ? 'CURATED FOR YOU' : 'CONFIRMED STYLING'}`
        : voice.collectionKicker;
    const plaqueTitle = clientDisplayName
      ? clientDisplayName
      : eventMeta
        ? `${eventMeta.label} — ${voice.eventSuffix}`
        : voice.defaultTitle;
    const plaqueSub = clientDisplayName ? clientSub || voice.defaultSub : voice.defaultSub;

    const plaqueTitleSize = plaqueTitle.length > 28 ? 16.5 : 20;
    const plaqueTitleFont = headingBoldFont(theme, fonts);
    const titleH = doc.font(plaqueTitleFont).fontSize(plaqueTitleSize).heightOfString(plaqueTitle, {
      width: cardInnerW,
      align: 'center',
    });
    const subH = plaqueSub
      ? doc.font(fonts.fontRegular).fontSize(8.3).heightOfString(plaqueSub, {
          width: cardInnerW,
          align: 'center',
          lineGap: 2,
        })
      : 0;
    const stripH = 38;
    const plaqueTopPad = 14;
    const plaqueH = plaqueTopPad + 14 + titleH + (subH > 0 ? 5 + subH : 0) + 12 + stripH;

    doc.save();
    doc.fillOpacity(0.03).fillColor('#0F172A').roundedRect(contentX + 1, y + 3, contentW, plaqueH, 10).fill();
    doc.fillOpacity(1).roundedRect(contentX, y, contentW, plaqueH, 10).fill(c.paper);
    doc.lineWidth(0.9).strokeColor(c.border).roundedRect(contentX, y, contentW, plaqueH, 10).stroke();
    doc.save();
    doc.roundedRect(contentX, y, contentW, plaqueH, 10).clip();
    doc.rect(contentX, y, contentW, 3.5).fill(c.accent);
    if (c.accent2 !== c.accent) {
      doc.rect(contentX, y + 3.5, Math.min(150, contentW * 0.3), 1.5).fill(c.accent2);
    }
    const stripY = y + plaqueH - stripH;
    doc.rect(contentX, stripY, contentW, stripH).fill(c.accentSoft);
    doc.lineWidth(0.6).strokeColor(c.border).moveTo(contentX, stripY).lineTo(contentX + contentW, stripY).stroke();
    doc.restore();
    doc.restore();

    let py = y + plaqueTopPad;
    doc
      .font(fonts.fontBold)
      .fontSize(7.2)
      .fillColor(c.muted)
      .text(plaqueEyebrow, contentX + cardPadX, py, {
        width: cardInnerW,
        align: 'center',
        characterSpacing: 1.6,
        lineBreak: false,
      });
    py += 14;
    doc
      .font(plaqueTitleFont)
      .fontSize(plaqueTitleSize)
      .fillColor(accentText)
      .text(plaqueTitle, contentX + cardPadX, py, {
        width: cardInnerW,
        align: 'center',
      });
    py += titleH + 5;
    if (plaqueSub) {
      doc
        .font(fonts.fontRegular)
        .fontSize(8.3)
        .fillColor(c.muted)
        .text(plaqueSub, contentX + cardPadX, py, {
          width: cardInnerW,
          align: 'center',
          lineGap: 2,
        });
    }

    const metaCols = [
      { label: getNumberLabel(invoice.docType).toUpperCase(), value: invoice.invoiceNumber || '-' },
      { label: getDateLabel(invoice.docType).toUpperCase(), value: formatDate(invoice.invoiceDate) },
      invoice.dueDate
        ? { label: isQuote ? 'VALID UNTIL' : 'DUE DATE', value: formatDate(invoice.dueDate) }
        : { label: 'OCCASION', value: occasionLabel },
    ];
    const metaLabelColor = pickReadableColor(c.muted, c.accentSoft, c.ink, 4.0);
    const metaValColor = pickReadableColor(c.ink, c.accentSoft, '#111827', 4.5);
    const metaColW = contentW / metaCols.length;
    metaCols.forEach((m, idx) => {
      const mx = contentX + metaColW * idx;
      if (idx > 0) {
        doc
          .save()
          .lineWidth(0.6)
          .strokeColor(c.border)
          .moveTo(mx, stripY + 8)
          .lineTo(mx, stripY + stripH - 8)
          .stroke()
          .restore();
      }
      doc
        .font(fonts.fontBold)
        .fontSize(6.7)
        .fillColor(metaLabelColor)
        .text(m.label, mx + 10, stripY + 7, {
          width: metaColW - 20,
          align: 'center',
          characterSpacing: 0.9,
          lineBreak: false,
        });
      doc
        .font(fonts.fontBold)
        .fontSize(9.2)
        .fillColor(metaValColor)
        .text(m.value, mx + 10, stripY + 19, {
          width: metaColW - 20,
          align: 'center',
          ellipsis: true,
          lineBreak: false,
        });
    });

    y += plaqueH + 18;

    const footerH = 82;
    const bottomSafeEdge = height - 34;
    const quoteAvailSpace = bottomSafeEdge - footerH - y - 160;
    if (quoteAvailSpace > 24) {
      y += Math.min(18, Math.floor(quoteAvailSpace * 0.25));
    }

    // 3. Framed Event-Specific Luxury Quote
    const eventQuotes: Record<string, string> = {
      wedding: 'Where two hearts come together,\nand every detail tells your story.',
      reception: 'An evening of celebration, warmth,\nand memories that last a lifetime.',
      weddingAndReception: 'A joyful wedding morning and a grand evening reception —\nstyled seamlessly for your celebration.',
      birthday: 'A celebration as special\nas the milestone being honoured.',
      corporate: 'Quality in every detail,\nwarm hospitality in every moment.',
      housewarming: 'A new home, a fresh beginning,\nfilled with warmth and happiness.',
      temple: 'Arranged with tradition, devotion,\nand natural beauty for your gathering.',
      engagement: 'The happy beginning of your journey together,\ncelebrated in style.',
      babyShower: 'A little one is on the way —\nwelcoming them with joy and warmth.',
      anniversary: 'Years of togetherness, beautifully celebrated,\nwith many happy moments ahead.',
      other: 'Crafting memories\nthat last a lifetime.',
    };
    const evtKey = (invoice.eventType || '').toLowerCase();
    const quote = eventQuotes[invoice.eventType || ''] || eventQuotes[evtKey] || voice.defaultQuote;
    const italicFont = theme.fonts.heading.startsWith('Times') ? 'Times-Italic' : 'Helvetica-Oblique';
    const quoteH = doc.font(italicFont).fontSize(13.5).heightOfString(quote, { width: contentW - 60, lineGap: 5 });
    const quotePanelH = quoteH + 28;
    const quoteTextColor = pickReadableColor(accentText, c.accentSoft, c.ink, 4.5);

    doc.save();
    doc.roundedRect(contentX + 24, y, contentW - 48, quotePanelH, 8).fillOpacity(0.55).fill(c.accentSoft);
    doc.fillOpacity(1);
    const qRuleW = 140;
    const qRuleX = cx - qRuleW / 2;
    doc
      .moveTo(qRuleX, y + 6)
      .lineTo(cx - 8, y + 6)
      .lineWidth(0.6)
      .strokeOpacity(0.35)
      .strokeColor(c.accent)
      .stroke();
    doc
      .moveTo(cx + 8, y + 6)
      .lineTo(qRuleX + qRuleW, y + 6)
      .lineWidth(0.6)
      .strokeOpacity(0.35)
      .strokeColor(c.accent)
      .stroke();
    doc
      .moveTo(cx, y + 2)
      .lineTo(cx + 4, y + 6)
      .lineTo(cx, y + 10)
      .lineTo(cx - 4, y + 6)
      .closePath()
      .fillOpacity(0.65)
      .fill(c.accent2);
    doc.restore();

    doc.save();
    doc.font(italicFont).fontSize(13.5).fillColor(quoteTextColor).fillOpacity(0.92);
    doc.text(quote, contentX + 30, y + 15, { width: contentW - 60, align: 'center', lineGap: 5 });
    doc.restore();

    y += quotePanelH + (quoteAvailSpace > 24 ? 22 : 16);

    // 4. Inside This Proposal / Curated Highlights Grid (grounded in actual items, or studio pillars when empty)
    const scope = computeProposalScopeSummary(invoice);
    const highlightsMaxY = bottomSafeEdge - footerH - 14;

    const highlightTiles: Array<{ title: string; subtitle: string; badge: string }> = [];
    if (scope.categories.length > 1) {
      scope.categories.slice(0, 4).forEach((cat) => {
        highlightTiles.push({
          title: cat.name,
          subtitle: `${cat.count} curated decor element${cat.count === 1 ? '' : 's'}`,
          badge: `${String(cat.count).padStart(2, '0')}`,
        });
      });
    } else if (scope.previewItems.length > 0) {
      scope.previewItems.slice(0, 4).forEach((it, idx) => {
        highlightTiles.push({
          title: it.name,
          subtitle: it.category || occasionLabel,
          badge: String(idx + 1).padStart(2, '0'),
        });
      });
    } else {
      highlightTiles.push(...voice.defaultPillars);
    }

    const useTwoCols = highlightTiles.length >= 2;
    const tileGap = 10;
    const tileW = useTwoCols ? (contentW - tileGap) / 2 : contentW;
    const tileH = 44;
    const rowsNeeded = useTwoCols ? Math.ceil(highlightTiles.length / 2) : highlightTiles.length;
    const sectionHeaderH = 22;
    const totalHighlightsH = sectionHeaderH + rowsNeeded * tileH + (rowsNeeded - 1) * tileGap;

    if (y + totalHighlightsH <= highlightsMaxY) {
      const leftHead =
        scope.elementCount > 0
          ? `INSIDE THIS ${isQuote ? 'PROPOSAL' : 'INVOICE'}`
          : 'SIGNATURE DECOR CRAFT';
      const rightHead =
        scope.elementCount > 0
          ? `${scope.elementCount} Curated Element${scope.elementCount === 1 ? '' : 's'}  •  ${scope.sectionCount} Zone${scope.sectionCount === 1 ? '' : 's'}`
          : 'Tailored from Concept to Setup';

      doc
        .font(fonts.fontBold)
        .fontSize(7.4)
        .fillColor(accentText)
        .text(leftHead, contentX, y, {
          width: contentW * 0.55,
          characterSpacing: 1.4,
          lineBreak: false,
        });
      doc
        .font(fonts.fontRegular)
        .fontSize(7.6)
        .fillColor(c.muted)
        .text(rightHead, contentX, y, {
          width: contentW,
          align: 'right',
          lineBreak: false,
        });
      y += 14;
      doc.save().lineWidth(0.6).strokeColor(c.border).moveTo(contentX, y).lineTo(contentX + contentW, y).stroke().restore();
      y += 8;

      const chipTextColor = pickReadableColor(accentText, c.accentSoft, c.ink, 4.5);
      highlightTiles.forEach((tile, idx) => {
        const col = useTwoCols ? idx % 2 : 0;
        const row = useTwoCols ? Math.floor(idx / 2) : idx;
        const isOddLast = useTwoCols && col === 0 && idx === highlightTiles.length - 1;
        const cardW = isOddLast ? contentW : tileW;
        const tx = contentX + col * (tileW + tileGap);
        const ty = y + row * (tileH + tileGap);

        doc.save();
        doc.roundedRect(tx, ty, cardW, tileH, 8).fill(c.paper);
        doc.lineWidth(0.75).strokeColor(c.border).roundedRect(tx, ty, cardW, tileH, 8).stroke();
        doc.roundedRect(tx + 10, ty + 11, 22, 22, 6).fill(c.accentSoft);
        doc
          .font(fonts.fontBold)
          .fontSize(8)
          .fillColor(chipTextColor)
          .text(tile.badge, tx + 10, ty + 17.5, { width: 22, align: 'center', lineBreak: false });
        doc
          .font(fonts.fontBold)
          .fontSize(8.8)
          .fillColor(c.ink)
          .text(tile.title, tx + 40, ty + 10, { width: cardW - 50, ellipsis: true, lineBreak: false });
        doc
          .font(fonts.fontRegular)
          .fontSize(7.4)
          .fillColor(c.muted)
          .text(tile.subtitle, tx + 40, ty + 23, { width: cardW - 50, ellipsis: true, lineBreak: false });
        doc.restore();
      });

      y += rowsNeeded * tileH + (rowsNeeded - 1) * tileGap + 10;
    }

    // 5. Studio Prestige Footer Card (visually twins the Thank You page closing card)
    const footerY = Math.max(y + 12, bottomSafeEdge - footerH);
    const cardEyebrow = pickReadableColor(c.accent2, c.cardBg, c.cardText, 4.5);
    const cardInk = pickReadableColor(c.cardText, c.cardBg, '#FFFFFF', 4.5);
    const waUrl = buildWhatsAppDirectUrl(invoice);

    doc.save();
    doc.fillOpacity(0.05).fillColor('#0F172A').roundedRect(contentX + 1, footerY + 3, contentW, footerH, 10).fill();
    doc.fillOpacity(1).roundedRect(contentX, footerY, contentW, footerH, 10).fill(c.cardBg);
    doc.save();
    doc.roundedRect(contentX, footerY, contentW, footerH, 10).clip();
    doc.rect(contentX, footerY, 4, footerH).fill(c.accent2 !== c.cardBg ? c.accent2 : c.accent);
    doc.restore();
    doc.restore();

    const leftW = contentW * 0.52;
    const rightX = contentX + leftW + 10;
    const rightW = contentW - leftW - 26;

    doc
      .font(fonts.fontBold)
      .fontSize(6.8)
      .fillColor(cardEyebrow)
      .text('PRESENTED BY', contentX + 18, footerY + 14, {
        width: leftW - 18,
        characterSpacing: 1.5,
        lineBreak: false,
      });
    doc
      .font(fonts.fontBold)
      .fontSize(13)
      .fillColor(cardInk)
      .text(invoice.company?.name || 'M DECORATER', contentX + 18, footerY + 27, {
        width: leftW - 18,
        ellipsis: true,
        lineBreak: false,
      });
    doc
      .font(fonts.fontRegular)
      .fontSize(8.2)
      .fillColor(cardInk)
      .fillOpacity(0.84)
      .text(tagline, contentX + 18, footerY + 46, {
        width: leftW - 18,
        ellipsis: true,
        lineBreak: false,
      });

    doc.fillOpacity(1);
    const phone = (invoice.company?.phone || '').trim();
    const email = (invoice.company?.email || '').trim();
    const address = (invoice.company?.address || '').trim();
    let contactY = footerY + 18;

    if (phone) {
      doc
        .font(fonts.fontBold)
        .fontSize(8.3)
        .fillColor(cardEyebrow)
        .text(`Call / WhatsApp: ${phone}`, rightX, contactY, {
          width: rightW,
          align: 'right',
          lineBreak: false,
          link: waUrl || `tel:${phone}`,
        });
      contactY += 16;
    }
    if (email) {
      doc
        .font(fonts.fontRegular)
        .fontSize(8.1)
        .fillColor(cardInk)
        .fillOpacity(0.92)
        .text(email, rightX, contactY, {
          width: rightW,
          align: 'right',
          ellipsis: true,
          lineBreak: false,
          link: `mailto:${email}`,
        });
      contactY += 15;
    }
    if (address) {
      doc
        .font(fonts.fontRegular)
        .fontSize(7.2)
        .fillColor(cardInk)
        .fillOpacity(0.72)
        .text(address, rightX, contactY, {
          width: rightW,
          align: 'right',
          ellipsis: true,
          lineBreak: false,
        });
    }
    doc.fillOpacity(1);
  } finally {
    if ((doc.page as any).margins) {
      (doc.page as any).margins.bottom = prevBottomMargin;
    }
  }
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

function pickReadableColor(preferred: string, bg: string, fallback: string, minRatio = 4.5): string {
  return contrastRatio(preferred, bg) >= minRatio ? preferred : fallback;
}

function buildClientDisplayName(invoice: Invoice): string {
  const rawName = (invoice.client?.name || '').trim();
  if (!rawName) return '';
  const rawTitle = (invoice.client?.title || '').trim().replace(/\.$/, '');
  return rawTitle ? `${rawTitle}. ${rawName}` : rawName;
}

function computeProposalScopeSummary(invoice: Invoice): {
  elementCount: number;
  sectionCount: number;
  categories: Array<{ name: string; count: number }>;
  previewItems: Array<{ name: string; category: string }>;
} {
  const isQuote = invoice.docType === 'quote';
  const catCounts = new Map<string, number>();
  const previewItems: Array<{ name: string; category: string }> = [];
  const seen = new Set<string>();
  let elementCount = 0;

  for (const it of invoice.items || []) {
    const desc = (it?.description || '').trim();
    if (!desc && !it?.showHyphen) continue;
    const splitIdx = desc.indexOf(' - ');
    const cat = (splitIdx > -1 ? desc.slice(0, splitIdx).trim() : 'Decor') || 'Decor';
    const itemPart = (splitIdx > -1 ? desc.slice(splitIdx + 3).trim() : desc) || '-';
    const dedupeKey = `${cat}::${itemPart}::${Boolean(it?.showHyphen)}`;
    if (isQuote && seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    catCounts.set(cat, (catCounts.get(cat) ?? 0) + 1);
    const cleanedItem = itemPart
      .replace(/\[[^\]]+\]/g, '')
      .replace(/\(\*\d+\)/g, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
    if (cleanedItem && cleanedItem !== '-' && previewItems.length < 4) {
      previewItems.push({ name: cleanedItem, category: cat });
    }
    elementCount += 1;
  }

  const categories = Array.from(catCounts.entries()).map(([name, count]) => ({ name, count }));
  return { elementCount, sectionCount: categories.length, categories, previewItems };
}

function buildWhatsAppDirectUrl(invoice: Invoice): string | null {
  const digits = (invoice.company?.phone || '').replace(/\D/g, '');
  if (!digits) return null;
  const waNumber = digits.length === 10 ? `91${digits}` : digits;
  const docLabel = invoice.docType === 'quote' ? 'quotation' : invoice.docType === 'receipt' ? 'receipt' : 'invoice';
  const eventMeta =
    invoice.eventType && Object.prototype.hasOwnProperty.call(EVENT_META, invoice.eventType)
      ? EVENT_META[invoice.eventType]
      : undefined;
  const greeting = eventMeta ? eventMeta.whatsappGreeting : `Hi! I have a question about my ${docLabel}`;
  const text = `${greeting}${invoice.invoiceNumber ? ` (${invoice.invoiceNumber})` : ''}.`;
  return `https://wa.me/${waNumber}?text=${encodeURIComponent(text)}`;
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

interface ClosingLetterCopy {
  eyebrow: string;
  salutation: string;
  body: string;
  occasionLabel: string;
}

function getClosingLetterCopy(theme: PdfTheme, invoice: Invoice, clientDisplayName: string): ClosingLetterCopy {
  const isQuote = invoice.docType === 'quote';
  const eventKey = String(invoice.eventType || 'other');
  const eventMeta =
    invoice.eventType && Object.prototype.hasOwnProperty.call(EVENT_META, invoice.eventType)
      ? EVENT_META[invoice.eventType]
      : undefined;
  const voice = getThemeCoverVoice(theme);
  const occasionLabel = eventMeta
    ? eventMeta.label
    : eventKey === 'weddingAndReception'
      ? 'Wedding & Reception'
      : voice.defaultTitle;

  const salutation = clientDisplayName ? `Dear ${clientDisplayName},` : 'Dear Host & Family,';
  const eyebrow = clientDisplayName
    ? `CRAFTED FOR ${clientDisplayName.toUpperCase()}  •  ${occasionLabel.toUpperCase()}`
    : eventMeta || eventKey === 'weddingAndReception'
      ? `${occasionLabel.toUpperCase()}  •  ${isQuote ? 'CURATED DECOR PROPOSAL' : 'CELEBRATION DOSSIER'}`
      : `${voice.edition}  •  ${isQuote ? 'CURATED PROPOSAL' : 'CELEBRATION DOSSIER'}`;

  const quoteBodies: Record<string, string> = {
    wedding:
      'Your wedding is a once-in-a-lifetime celebration where two families and countless happy memories come together. Every flower arrangement, stage backdrop, and warm light in this proposal has been thoughtfully planned around your style — so you and your family can enjoy every moment stress-free.',
    reception:
      'An unforgettable reception begins the moment your guests walk through the entrance. Every stage focal point, ambient light, and floral arrangement in this proposal is designed to create a warm, joyful atmosphere for an evening you and your loved ones will always remember.',
    weddingAndReception:
      'From the morning ceremony to the grand evening reception, your venue decor should flow smoothly through every moment. We have designed this proposal so every entrance, main stage, and lighting detail feels connected, welcoming, and unforgettable.',
    engagement:
      'Your engagement marks the joyful beginning of your journey together. Every floral accent and seating highlight in this proposal has been styled to frame your celebration with warmth, charm, and picture-perfect beauty.',
    birthday:
      'Every milestone birthday deserves a lively atmosphere that delights guests from the very first glance. We have tailored this decor plan with vibrant styling and thoughtful details so you and your family can focus purely on making memories.',
    corporate:
      'Great corporate gatherings balance clean brand presentation with welcoming hospitality. Every stage element, signage detail, and spatial layout in this proposal has been structured for strong visual impact and punctual, dependable execution.',
    housewarming:
      'Stepping into a new home is a proud and joyful milestone for the whole family. We have planned fresh floral doorways and welcoming traditional touches to make your new home look vibrant and inviting.',
    temple:
      'Traditional gatherings call for respect, clean presentation, and thoughtful craftsmanship. Every garland, traditional archway, and stage detail in this proposal is arranged with care to create a warm, welcoming setting.',
    babyShower:
      'Welcoming a little one on the way is one of life’s sweetest celebrations. Every pastel drape, floral corner, and photo backdrop in this proposal is designed to surround the parents-to-be with warmth and happiness.',
    anniversary:
      'Years of love and togetherness deserve to be celebrated in timeless style. We have curated this proposal to mark your milestone with fresh florals, warm lighting, and thoughtful keepsake details.',
    other:
      'Every celebration carries its own unique mood and style. This proposal brings together custom florals, lighting, and venue styling designed around your vision — crafted so your event unfolds smoothly and memorably.',
  };

  const invoiceBodies: Record<string, string> = {
    wedding:
      'Thank you for trusting us with your dream wedding celebration. From the welcoming entrance flowers to the final stage illumination, our team is committed to crafting every detail with precision, care, and warm hospitality.',
    reception:
      'Thank you for confirming your reception decor with us. Our styling crew is dedicated to transforming your venue into an evening of warm hospitality, smooth flow, and memorable photo moments for every guest.',
    weddingAndReception:
      'Thank you for partnering with us for both your wedding and reception celebrations. Our team is coordinating every transition, floral installation, and lighting cue so both events unfold smoothly.',
    engagement:
      'Thank you for choosing us to style your engagement celebration. We are delighted to prepare a warm, welcoming setting for your special milestone.',
    birthday:
      'Thank you for confirming your birthday celebration decor with us. Our team looks forward to setting up a lively, polished backdrop ready for laughter, photos, and unforgettable moments.',
    corporate:
      'Thank you for partnering with us for your upcoming corporate event. Our crew is aligned with your schedule to deliver crisp presentation, punctual installation, and attentive on-site support.',
    housewarming:
      'Thank you for inviting us to decorate your housewarming ceremony. We look forward to adorning your new home with fresh flowers and welcoming traditional details.',
    temple:
      'Thank you for entrusting us with your temple function arrangements. Our team will ensure respectful presentation, fresh florals, and punctual setup throughout.',
    babyShower:
      'Thank you for letting us style your baby shower celebration. We look forward to preparing a warm, joyful setting for this precious family milestone.',
    anniversary:
      'Thank you for celebrating your anniversary milestone with us. Our team will create a warm, welcoming setting worthy of your years together.',
    other:
      'Thank you for trusting us with your upcoming celebration. Our dedicated crew is committed to delivering thoughtful styling, punctual setup, and attentive care from start to finish.',
  };

  const map = isQuote ? quoteBodies : invoiceBodies;
  const body = map[eventKey] || map.other;
  return { eyebrow, salutation, body, occasionLabel };
}

interface NextStepCardItem {
  num: string;
  tag: string;
  title: string;
  detail: string;
}

function getNextStepCards(invoice: Invoice): NextStepCardItem[] {
  if (invoice.docType === 'quote') {
    return [
      {
        num: '01',
        tag: 'PERSONALIZE',
        title: 'Review & Tailor Your Proposal',
        detail:
          'Walk through this plan with your family and share any floral, colour, or stage adjustments — every detail can be customized to match your vision.',
      },
      {
        num: '02',
        tag: 'LOCK DATE',
        title: 'Confirm Booking with Advance Payment',
        detail:
          'Place an advance payment once you are happy with the plan so we can lock your event date, assign our decor team, and reserve your materials.',
      },
      {
        num: '03',
        tag: 'CELEBRATE',
        title: 'Relax While We Bring It to Life',
        detail:
          'Leave venue coordination, fresh floral styling, and on-time installation to our crew while you cherish every moment with your loved ones.',
      },
    ];
  }

  return [
    {
      num: '01',
      tag: 'CONFIRM',
      title: 'Review Confirmed Scope & Schedule',
      detail:
        'Check your finalized decor elements and event timeline above, and let us know promptly if any venue timings or final touches change.',
    },
    {
      num: '02',
      tag: 'PAYMENT',
      title: 'Complete Scheduled Payment',
      detail:
        'Process your booking or balance payment as scheduled so our production crew and floral sourcing stay aligned with your event date.',
    },
    {
      num: '03',
      tag: 'EXECUTION',
      title: 'Sit Back & Enjoy Your Celebration',
      detail:
        'Our team will arrive ahead of schedule to style every corner with precision, leaving you completely free to host and celebrate.',
    },
  ];
}

function drawCommitmentIcon(
  doc: Doc,
  kind: 'bespoke' | 'ontime' | 'care',
  cx: number,
  cy: number,
  size: number,
  color: string,
  accent2: string
) {
  const r = size / 2;
  doc.save();
  doc.lineWidth(1.1).strokeColor(color).lineCap('round').lineJoin('round');

  if (kind === 'bespoke') {
    // 4-point sparkle star + inner gold dot
    doc
      .moveTo(cx, cy - r * 0.78)
      .lineTo(cx + r * 0.22, cy - r * 0.22)
      .lineTo(cx + r * 0.78, cy)
      .lineTo(cx + r * 0.22, cy + r * 0.22)
      .lineTo(cx, cy + r * 0.78)
      .lineTo(cx - r * 0.22, cy + r * 0.22)
      .lineTo(cx - r * 0.78, cy)
      .lineTo(cx - r * 0.22, cy - r * 0.22)
      .closePath()
      .stroke();
    doc.circle(cx, cy, r * 0.14).fill(accent2);
  } else if (kind === 'ontime') {
    doc.circle(cx, cy, r * 0.72).stroke();
    doc
      .moveTo(cx, cy - r * 0.42)
      .lineTo(cx, cy)
      .lineTo(cx + r * 0.34, cy + r * 0.18)
      .stroke();
    doc.circle(cx, cy, r * 0.1).fill(accent2);
  } else {
    // Shield + checkmark
    doc
      .moveTo(cx, cy - r * 0.76)
      .lineTo(cx + r * 0.64, cy - r * 0.46)
      .lineTo(cx + r * 0.64, cy + r * 0.08)
      .bezierCurveTo(cx + r * 0.64, cy + r * 0.48, cx, cy + r * 0.78, cx, cy + r * 0.78)
      .bezierCurveTo(cx, cy + r * 0.78, cx - r * 0.64, cy + r * 0.48, cx - r * 0.64, cy + r * 0.08)
      .lineTo(cx - r * 0.64, cy - r * 0.46)
      .closePath()
      .stroke();
    doc
      .strokeColor(accent2)
      .moveTo(cx - r * 0.28, cy + r * 0.02)
      .lineTo(cx - r * 0.06, cy + r * 0.26)
      .lineTo(cx + r * 0.32, cy - r * 0.18)
      .stroke();
  }
  doc.restore();
}

function drawThankYouPageDecor(doc: Doc, theme: PdfTheme) {
  const { width, height } = doc.page;
  const c = theme.colors;

  if (theme.decor.coverBand === 'confetti') {
    // Echo the cover confetti softly along upper outer edges, leaving the center crest clear.
    const palette = [c.accent, c.accent2, c.ink];
    doc.save();
    let seed = 19;
    const rand = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };
    for (let i = 0; i < 26; i++) {
      const isLeft = i % 2 === 0;
      const x = isLeft ? 28 + rand() * 165 : width - 193 + rand() * 165;
      const y = 26 + rand() * 48;
      const r = 1.8 + rand() * 2.6;
      doc.fillOpacity(0.75).fillColor(palette[i % palette.length]).circle(x, y, r).fill();
    }
    doc.restore();
  } else if (theme.decor.coverBand === 'frame-outline' || theme.decor.coverBand === 'geometric-frame') {
    doc.save();
    doc
      .lineWidth(0.75)
      .strokeOpacity(0.45)
      .strokeColor(c.accent2)
      .roundedRect(28, 28, width - 56, height - 56, 6)
      .stroke();
    doc.restore();
  } else if (theme.decor.coverBand !== 'none') {
    doc.save();
    doc.rect(18, 18, width - 36, 5).fill(c.accent);
    if (c.accent2 !== c.accent) {
      doc.rect(18, 23, width - 36, 2).fill(c.accent2);
    }
    doc.restore();
  }

  drawSafeCornerOrnaments(doc, theme, 36);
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

function drawThankYouPage(doc: Doc, theme: PdfTheme, invoice: Invoice, fonts: Fonts, qr: Buffer | null) {
  doc.addPage();
  const { width, height } = doc.page;
  const c = theme.colors;
  const accentText = getAccentTextColor(theme);
  const prevBottomMargin = (doc.page as any).margins?.bottom ?? 50;
  if ((doc.page as any).margins) {
    (doc.page as any).margins.bottom = 0;
  }

  try {
    drawThankYouPageDecor(doc, theme);

    const clientDisplayName = buildClientDisplayName(invoice);
    const letter = getClosingLetterCopy(theme, invoice, clientDisplayName);
    const steps = getNextStepCards(invoice);
    const scope = computeProposalScopeSummary(invoice);
    const isQuote = invoice.docType === 'quote';
    const eventMeta =
      invoice.eventType && Object.prototype.hasOwnProperty.call(EVENT_META, invoice.eventType)
        ? EVENT_META[invoice.eventType]
        : undefined;
    const tagline = eventMeta ? eventMeta.tagline : 'Crafted with care for your special day';

    // 1. Top Brand Medallion & Personalized Eyebrow
    const crestSize = 44;
    const crestR = 27;
    const cx = width / 2;
    const cy = 62;
    doc.save();
    doc.circle(cx, cy, crestR).fill('#FFFFFF');
    doc
      .lineWidth(1.2)
      .strokeColor(c.accent2 !== c.bg ? c.accent2 : c.accent)
      .circle(cx, cy, crestR - 2)
      .stroke();
    drawIcon(doc, 'mlogo', cx - crestSize / 2, cy - crestSize / 2, crestSize);
    doc.restore();

    doc
      .font(fonts.fontBold)
      .fontSize(7.5)
      .fillColor(accentText)
      .text(letter.eyebrow, MARGIN, 97, {
        width: width - MARGIN * 2,
        align: 'center',
        characterSpacing: 1.4,
        ellipsis: true,
        lineBreak: false,
      });

    // 2. Hero Gratitude Display Heading + Diamond Rule
    const titleY = 111;
    doc
      .font(headingBoldFont(theme, fonts))
      .fontSize(26)
      .fillColor(c.ink)
      .text('THANK YOU', 0, titleY, {
        width,
        align: 'center',
        characterSpacing: theme.headingLetterSpacing,
        lineBreak: false,
      });

    const ruleY = titleY + 35;
    doc.save();
    doc
      .moveTo(cx - 92, ruleY)
      .lineTo(cx - 9, ruleY)
      .lineWidth(0.7)
      .strokeOpacity(0.35)
      .strokeColor(c.accent)
      .stroke();
    doc
      .moveTo(cx + 9, ruleY)
      .lineTo(cx + 92, ruleY)
      .lineWidth(0.7)
      .strokeOpacity(0.35)
      .strokeColor(c.accent)
      .stroke();
    doc
      .moveTo(cx, ruleY - 4)
      .lineTo(cx + 4.5, ruleY)
      .lineTo(cx, ruleY + 4)
      .lineTo(cx - 4.5, ruleY)
      .closePath()
      .fillOpacity(0.7)
      .fill(c.accent2);
    doc.restore();

    const contentX = MARGIN;
    const contentW = width - MARGIN * 2;
    let y = ruleY + 14;

    // 3. Personal Dedication & Proposal Anchor Card
    const cardPadX = 20;
    const innerTextW = contentW - cardPadX * 2;
    const salutationH = doc.font(fonts.fontBold).fontSize(11).heightOfString(letter.salutation, { width: innerTextW });
    const bodyH = doc
      .font(fonts.fontRegular)
      .fontSize(9.2)
      .heightOfString(letter.body, { width: innerTextW, lineGap: 3.2 });
    const anchorStripH = 34;
    const dedicationTopPad = 16;
    const dedicationBodyBottomGap = 12;
    const dedicationH = dedicationTopPad + salutationH + 6 + bodyH + dedicationBodyBottomGap + anchorStripH;

    doc.save();
    doc.fillOpacity(0.03).fillColor('#0F172A').roundedRect(contentX + 1, y + 3, contentW, dedicationH, 10).fill();
    doc.fillOpacity(1).roundedRect(contentX, y, contentW, dedicationH, 10).fill(c.paper);
    doc.lineWidth(0.9).strokeColor(c.border).roundedRect(contentX, y, contentW, dedicationH, 10).stroke();
    // Top accent ribbon clipped softly inside card top
    doc.save();
    doc.roundedRect(contentX, y, contentW, dedicationH, 10).clip();
    doc.rect(contentX, y, contentW, 3.5).fill(c.accent);
    if (c.accent2 !== c.accent) {
      doc.rect(contentX, y + 3.5, Math.min(140, contentW * 0.28), 1.5).fill(c.accent2);
    }
    // Bottom anchor strip inside the dedication card
    const stripY = y + dedicationH - anchorStripH;
    doc.rect(contentX, stripY, contentW, anchorStripH).fill(c.accentSoft);
    doc.lineWidth(0.6).strokeColor(c.border).moveTo(contentX, stripY).lineTo(contentX + contentW, stripY).stroke();
    doc.restore();
    doc.restore();

    let dy = y + dedicationTopPad;
    doc
      .font(fonts.fontBold)
      .fontSize(11)
      .fillColor(accentText)
      .text(letter.salutation, contentX + cardPadX, dy, { width: innerTextW });
    dy += salutationH + 6;
    doc
      .font(fonts.fontRegular)
      .fontSize(9.2)
      .fillColor(c.ink)
      .text(letter.body, contentX + cardPadX, dy, { width: innerTextW, lineGap: 3.2 });

    // Proposal anchor metadata strip (3 columns grounded in the client's actual quote/invoice)
    const scopeText =
      scope.elementCount > 0
        ? `${scope.elementCount} Decor Element${scope.elementCount === 1 ? '' : 's'}  •  ${scope.sectionCount} Zone${scope.sectionCount === 1 ? '' : 's'}`
        : getHeading(invoice.docType);
    const dateAnchorLabel = invoice.dueDate
      ? isQuote
        ? 'PROPOSAL VALID UNTIL'
        : 'DUE DATE'
      : getNumberLabel(invoice.docType).toUpperCase();
    const dateAnchorValue = invoice.dueDate ? formatDate(invoice.dueDate) : invoice.invoiceNumber || '-';

    const anchors = [
      { label: 'OCCASION', value: letter.occasionLabel },
      { label: 'CURATED SCOPE', value: scopeText },
      { label: dateAnchorLabel, value: dateAnchorValue },
    ];
    const anchorLabelColor = pickReadableColor(c.muted, c.accentSoft, c.ink, 4.0);
    const anchorValColor = pickReadableColor(c.ink, c.accentSoft, '#111827', 4.5);
    const anchorColW = contentW / anchors.length;

    anchors.forEach((a, idx) => {
      const ax = contentX + anchorColW * idx;
      if (idx > 0) {
        doc
          .save()
          .lineWidth(0.6)
          .strokeColor(c.border)
          .moveTo(ax, stripY + 7)
          .lineTo(ax, stripY + anchorStripH - 7)
          .stroke()
          .restore();
      }
      doc
        .font(fonts.fontBold)
        .fontSize(6.6)
        .fillColor(anchorLabelColor)
        .text(a.label, ax + 10, stripY + 6, {
          width: anchorColW - 20,
          align: 'center',
          characterSpacing: 0.9,
          lineBreak: false,
        });
      doc
        .font(fonts.fontBold)
        .fontSize(8.4)
        .fillColor(anchorValColor)
        .text(a.value, ax + 10, stripY + 17, {
          width: anchorColW - 20,
          align: 'center',
          ellipsis: true,
          lineBreak: false,
        });
    });

    y += dedicationH + 18;

    // 4. "YOUR JOURNEY WITH US — NEXT STEPS" Editorial Stepper
    doc
      .font(fonts.fontBold)
      .fontSize(7.2)
      .fillColor(c.muted)
      .text('YOUR JOURNEY WITH US', contentX, y, {
        width: contentW,
        align: 'center',
        characterSpacing: 1.8,
        lineBreak: false,
      });
    y += 11;
    doc
      .font(fonts.fontBold)
      .fontSize(11.5)
      .fillColor(accentText)
      .text('NEXT STEPS', contentX, y, {
        width: contentW,
        align: 'center',
        characterSpacing: 1.5,
        lineBreak: false,
      });
    doc.save();
    doc
      .lineWidth(0.6)
      .strokeColor(c.border)
      .moveTo(contentX + 40, y + 6)
      .lineTo(cx - 58, y + 6)
      .stroke();
    doc
      .lineWidth(0.6)
      .strokeColor(c.border)
      .moveTo(cx + 58, y + 6)
      .lineTo(contentX + contentW - 40, y + 6)
      .stroke();
    doc.restore();
    y += 22;

    const badgeColW = 36;
    const stepCardX = contentX + badgeColW;
    const stepCardW = contentW - badgeColW;
    const stepTextW = stepCardW - 28;
    const stepGap = 9;

    const stepHeights = steps.map((s) => {
      const th = doc.font(fonts.fontBold).fontSize(9.8).heightOfString(s.title, { width: stepTextW - 74 });
      const dh = doc.font(fonts.fontRegular).fontSize(8.4).heightOfString(s.detail, { width: stepTextW, lineGap: 2 });
      return Math.max(50, 18 + th + 3 + dh);
    });

    const badgeCenterX = contentX + 14;
    const firstBadgeY = y + stepHeights[0] / 2;
    const lastBadgeY =
      y +
      stepHeights.slice(0, steps.length - 1).reduce((sum, h) => sum + h + stepGap, 0) +
      stepHeights[steps.length - 1] / 2;

    // Continuous vertical connector line linking step medallions 01 -> 02 -> 03
    doc.save();
    doc
      .lineWidth(1.4)
      .strokeOpacity(0.45)
      .strokeColor(c.accent2 !== c.bg ? c.accent2 : c.accent)
      .moveTo(badgeCenterX, firstBadgeY)
      .lineTo(badgeCenterX, lastBadgeY)
      .stroke();
    doc.restore();

    const badgeFill = c.cardBg;
    const badgeText = pickReadableColor(c.cardText, badgeFill, '#FFFFFF', 4.5);
    const badgeRing = c.accent2 !== badgeFill ? c.accent2 : c.accent;
    const pillTextColor = pickReadableColor(accentText, c.accentSoft, c.ink, 4.5);

    steps.forEach((step, idx) => {
      const sh = stepHeights[idx];
      const badgeCenterY = y + sh / 2;

      // Left timeline medallion
      doc.save();
      doc.circle(badgeCenterX, badgeCenterY, 13.5).fill(badgeFill);
      doc.lineWidth(1.1).strokeColor(badgeRing).circle(badgeCenterX, badgeCenterY, 13.5).stroke();
      doc
        .font(fonts.fontBold)
        .fontSize(9)
        .fillColor(badgeText)
        .text(step.num, badgeCenterX - 13.5, badgeCenterY - 4.5, {
          width: 27,
          align: 'center',
          lineBreak: false,
        });
      doc.restore();

      // Step Card
      doc.save();
      doc.fillOpacity(0.025).fillColor('#0F172A').roundedRect(stepCardX + 1, y + 2, stepCardW, sh, 8).fill();
      doc.fillOpacity(1).roundedRect(stepCardX, y, stepCardW, sh, 8).fill(c.paper);
      doc.lineWidth(0.8).strokeColor(c.border).roundedRect(stepCardX, y, stepCardW, sh, 8).stroke();
      doc.restore();

      // Top right micro status pill
      const tagLabel = step.tag;
      doc.font(fonts.fontBold).fontSize(6.4);
      const pillW = Math.max(54, doc.widthOfString(tagLabel, { characterSpacing: 0.7 }) + 16);
      const pillX = stepCardX + stepCardW - pillW - 12;
      const pillY = y + 9;
      doc.save();
      doc.roundedRect(pillX, pillY, pillW, 14, 7).fill(c.accentSoft);
      doc.fillColor(pillTextColor).text(tagLabel, pillX, pillY + 3.5, {
        width: pillW,
        align: 'center',
        characterSpacing: 0.7,
        lineBreak: false,
      });
      doc.restore();

      // Step title + warm actionable detail
      doc
        .font(fonts.fontBold)
        .fontSize(9.8)
        .fillColor(c.ink)
        .text(step.title, stepCardX + 14, y + 9, { width: stepTextW - pillW - 10 });
      doc
        .font(fonts.fontRegular)
        .fontSize(8.4)
        .fillColor(c.muted)
        .text(step.detail, stepCardX + 14, y + 24, { width: stepTextW, lineGap: 2 });

      y += sh + stepGap;
    });

    y += 5;

    // 5. Three-Pillar Client Assurance Strip (compact, adapts gracefully to remaining height)
    const promisePillars: Array<{ kind: 'bespoke' | 'ontime' | 'care'; title: string; copy: string }> = [
      {
        kind: 'bespoke',
        title: 'Tailored Styling',
        copy: 'Florals, colours & drapes matched to your venue',
      },
      {
        kind: 'ontime',
        title: 'On-Time Setup',
        copy: 'Completed ahead of arrival with zero stress',
      },
      {
        kind: 'care',
        title: 'Dedicated Care',
        copy: 'Single-point support from plan to wrap-up',
      },
    ];

    const conciergeH = 98;
    const bottomSafeEdge = height - 30;
    const promiseH = 58;
    const minNeededForPromise = promiseH + 12 + conciergeH;

    if (y + minNeededForPromise <= bottomSafeEdge) {
      const pGap = 10;
      const pTileW = (contentW - pGap * 2) / 3;
      promisePillars.forEach((p, idx) => {
        const px = contentX + idx * (pTileW + pGap);
        doc.save();
        doc.roundedRect(px, y, pTileW, promiseH, 8).fill(c.paper);
        doc.lineWidth(0.75).strokeColor(c.border).roundedRect(px, y, pTileW, promiseH, 8).stroke();
        doc.circle(px + 20, y + 19, 10).fill(c.accentSoft);
        doc.restore();

        drawCommitmentIcon(doc, p.kind, px + 20, y + 19, 13, accentText, c.accent2);

        doc
          .font(fonts.fontBold)
          .fontSize(8.5)
          .fillColor(c.ink)
          .text(p.title, px + 36, y + 13, { width: pTileW - 44, lineBreak: false, ellipsis: true });
        doc
          .font(fonts.fontRegular)
          .fontSize(7.4)
          .fillColor(c.muted)
          .text(p.copy, px + 12, y + 32, { width: pTileW - 24, lineGap: 1.5 });
      });
      y += promiseH + 12;
    }

    // 6. Direct Concierge & Warm Sign-Off Card (anchored cleanly near bottom)
    const remainingToBottom = bottomSafeEdge - y;
    const finalCardY = remainingToBottom > conciergeH ? y + Math.min(10, remainingToBottom - conciergeH) : Math.min(y, bottomSafeEdge - conciergeH);
    const hasQr = Boolean(qr);
    const qrBoxW = 74;
    const qrBoxH = 82;
    const leftBlockW = contentW - (hasQr ? qrBoxW + 34 : 36);

    const cardEyebrow = pickReadableColor(c.accent2, c.cardBg, c.cardText, 4.5);
    const cardInk = pickReadableColor(c.cardText, c.cardBg, '#FFFFFF', 4.5);
    const waUrl = buildWhatsAppDirectUrl(invoice);

    doc.save();
    doc.fillOpacity(0.05).fillColor('#0F172A').roundedRect(contentX + 1, finalCardY + 3, contentW, conciergeH, 10).fill();
    doc.fillOpacity(1).roundedRect(contentX, finalCardY, contentW, conciergeH, 10).fill(c.cardBg);
    doc.save();
    doc.roundedRect(contentX, finalCardY, contentW, conciergeH, 10).clip();
    doc.rect(contentX, finalCardY, 4, conciergeH).fill(c.accent2 !== c.cardBg ? c.accent2 : c.accent);
    doc.restore();
    doc.restore();

    const lx = contentX + 18;
    doc
      .font(fonts.fontBold)
      .fontSize(7)
      .fillColor(cardEyebrow)
      .text(isQuote ? 'READY TO CUSTOMIZE OR CONFIRM?' : 'HERE FOR EVERY DETAIL', lx, finalCardY + 13, {
        width: leftBlockW,
        characterSpacing: 1.3,
        lineBreak: false,
      });

    doc
      .font(fonts.fontBold)
      .fontSize(12.5)
      .fillColor(cardInk)
      .text(`With warm regards, ${invoice.company?.name || 'M DECORATER'}`, lx, finalCardY + 26, {
        width: leftBlockW,
        ellipsis: true,
        lineBreak: false,
      });

    doc
      .font(fonts.fontRegular)
      .fontSize(8.4)
      .fillColor(cardInk)
      .fillOpacity(0.84)
      .text(tagline, lx, finalCardY + 43, {
        width: leftBlockW,
        ellipsis: true,
        lineBreak: false,
      });

    doc.fillOpacity(1);
    const phone = (invoice.company?.phone || '').trim();
    const email = (invoice.company?.email || '').trim();
    let contactX = lx;
    const contactY = finalCardY + 61;

    if (phone) {
      const phoneLabel = `Call / WhatsApp: ${phone}`;
      doc.font(fonts.fontBold).fontSize(8.2).fillColor(cardEyebrow);
      const pw = Math.min(leftBlockW, doc.widthOfString(phoneLabel));
      doc.text(phoneLabel, contactX, contactY, {
        width: pw + 4,
        lineBreak: false,
        link: waUrl || `tel:${phone}`,
      });
      contactX += pw + 16;
    }

    if (email && contactX < lx + leftBlockW - 60) {
      const emailLabel = `Email: ${email}`;
      doc.font(fonts.fontRegular).fontSize(8.2).fillColor(cardInk).fillOpacity(0.92);
      const availW = lx + leftBlockW - contactX;
      doc.text(emailLabel, contactX, contactY, {
        width: availW,
        ellipsis: true,
        lineBreak: false,
        link: `mailto:${email}`,
      });
      doc.fillOpacity(1);
    }

    const address = (invoice.company?.address || '').trim();
    if (address) {
      doc
        .font(fonts.fontRegular)
        .fontSize(7.4)
        .fillColor(cardInk)
        .fillOpacity(0.72)
        .text(address, lx, finalCardY + 78, {
          width: leftBlockW,
          ellipsis: true,
          lineBreak: false,
        });
      doc.fillOpacity(1);
    }

    if (qr) {
      const qx = contentX + contentW - qrBoxW - 12;
      const qy = finalCardY + (conciergeH - qrBoxH) / 2;
      const qrImgSize = 58;
      doc.save();
      doc.roundedRect(qx, qy, qrBoxW, qrBoxH, 7).fill('#FFFFFF');
      doc.image(qr, qx + (qrBoxW - qrImgSize) / 2, qy + 6, { width: qrImgSize, height: qrImgSize });
      doc
        .font(fonts.fontBold)
        .fontSize(6.2)
        .fillColor(c.ink)
        .text('Scan to WhatsApp', qx, qy + qrImgSize + 10, {
          width: qrBoxW,
          align: 'center',
          lineBreak: false,
        });
      doc.restore();
    }
  } finally {
    if ((doc.page as any).margins) {
      (doc.page as any).margins.bottom = prevBottomMargin;
    }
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
    drawThankYouPage(doc, theme, invoice, fonts, qr);
  }

  doc.end();
}
