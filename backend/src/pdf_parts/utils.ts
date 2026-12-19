import PDFDocument from 'pdfkit';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type { Invoice } from '@m-decorator/shared';

export type Fonts = { fontRegular: string; fontBold: string };

function encodeMDecoratorKeywords(invoice?: Invoice): string {
  const marker = 'M DECORATOR';
  if (!invoice) return marker;
  try {
    const compact = {
      v: 1,
      docType: invoice.docType || 'invoice',
      designStyle: invoice.designStyle || 'legacy',
      items: (invoice.items || []).map((it) => ({
        d: it.description || '',
        q: it.quantity ?? null,
        p: it.unitPrice ?? null,
      })),
    };
    const encoded = Buffer.from(JSON.stringify(compact), 'utf8').toString('base64');
    return `${marker}; MDECORATOR_V1:${encoded}`;
  } catch {
    return marker;
  }
}

export function startDoc(
  res: any,
  filename: string,
  invoice?: Invoice,
  options?: { bufferPages?: boolean }
) {
  const doc = new PDFDocument({
    margin: 50,
    size: 'A4',
    bufferPages: Boolean(options?.bufferPages),
    info: {
      Creator: 'M DECORATOR Invoice Generator',
      Producer: 'M DECORATOR PDFKit',
      Author: invoice?.company?.name || 'M DECORATER',
      Title: invoice ? `${getHeading(invoice.docType)} ${invoice.invoiceNumber || ''}`.trim() : 'M DECORATOR Document',
      Subject: invoice ? `M_DECORATOR_PDF:${invoice.docType || 'invoice'}` : 'M_DECORATOR_PDF',
      Keywords: encodeMDecoratorKeywords(invoice),
    },
  });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
  doc.pipe(res);
  return doc as PDFKit.PDFDocument & { page: { width: number; height: number } };
}

function sanitizeCompanyName(name?: string) {
  const n = (name || 'Company').replace(/[^A-Za-z0-9]+/g, '');
  return n.length ? n.slice(0, 16) : 'Company';
}

function docCode(docType?: string) {
  switch (docType) {
    case 'quote':
      return 'QTE';
    case 'receipt':
      return 'RCT';
    default:
      return 'INV';
  }
}

function docTypeLabel(docType?: string) {
  switch (docType) {
    case 'quote':
      return 'Quote';
    case 'receipt':
      return 'Receipt';
    default:
      return 'Invoice';
  }
}

function deriveYmdHmsFromNumber(no?: string): { ymd: string; hms: string } | null {
  if (!no) return null;
  const m = /^IN-(\d{8})-(\d{6})-(?:TN)$/i.exec(no);
  if (m) return { ymd: m[1], hms: m[2] };
  return null;
}

function deriveYmdHms(invoice: Invoice): { ymd: string; hms: string } {
  const fromNo = deriveYmdHmsFromNumber(invoice.invoiceNumber);
  if (fromNo) return fromNo;
  const d = invoice.invoiceDate ? new Date(invoice.invoiceDate) : new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const ymd = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
  const now = new Date();
  const hms = `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  return { ymd, hms };
}

export function formatDate(dateStr?: string): string {
  if (!dateStr) return '-';
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return dateStr;
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

export function buildPdfFilename(invoice: Invoice): string {
  const comp = sanitizeCompanyName(invoice.company?.name);
  const label = docTypeLabel(invoice.docType);
  const parsed = invoice.invoiceDate ? new Date(invoice.invoiceDate) : new Date();
  const d = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  const pad = (n: number) => String(n).padStart(2, '0');
  const mm = pad(d.getMonth() + 1);
  const yy = String(d.getFullYear()).slice(-2);
  const numSuffix = invoice.invoiceNumber
    ? `_${String(invoice.invoiceNumber).replace(/[^A-Za-z0-9_-]+/g, '')}`
    : '';
  return `${comp}_${label}_IN_${mm}${yy}${numSuffix}.pdf`;
}

function readCachedBuffer(filePath: string, cache: Map<string, Buffer>): Buffer | null {
  const existing = cache.get(filePath);
  if (existing) return existing;
  try {
    const buf = fs.readFileSync(filePath);
    cache.set(filePath, buf);
    return buf;
  } catch {
    return null;
  }
}

function tryRegisterFont(doc: PDFKit.PDFDocument, name: string, filePath?: string | null) {
  try {
    if (!filePath) return false;
    if (!fontBufferCache.has(filePath) && !fs.existsSync(filePath)) return false;
    const buf = readCachedBuffer(filePath, fontBufferCache);
    if (!buf) return false;
    doc.registerFont(name, buf);
    return true;
  } catch {
    return false;
  }
}

const __filenameMaybe = (() => {
  try {
    const m: any = import.meta as any;
    if (m && m.url) return fileURLToPath(m.url);
  } catch {}
  return '';
})();
const __dirnameSafe = __filenameMaybe ? path.dirname(__filenameMaybe) : process.cwd();
const roots = [
  process.cwd(),
  // When running via tsx (src): backend/src/pdf_parts -> repo root
  path.resolve(__dirnameSafe, '../../..'),
  // When running built code (dist): backend/dist/pdf_parts -> backend
  path.resolve(__dirnameSafe, '../..'),
  // Also consider the file's immediate parent
  path.resolve(__dirnameSafe, '..'),
  // Extra hops for dist to project root: backend/dist/pdf_parts -> ../../../../ -> repo root
  path.resolve(__dirnameSafe, '../../../..'),
];
const defaultFontDirs = Array.from(
  new Set(
    roots.flatMap((r) => [
      path.join(r, 'backend/assets/fonts/business'),
      path.join(r, 'backend/assets/fonts'),
      path.join(r, 'assets/fonts/business'),
      path.join(r, 'assets/fonts'),
      path.join(r, 'fonts'),
    ])
  )
);
// Where to look for bitmap icons (PNG/JPG/WEBP). We include both the conventional
// icons subfolders and the plain assets roots because some repos place mlogo.png
// directly under backend/assets or assets/.
const defaultIconDirs = Array.from(
  new Set(
    roots.flatMap((r) => [
      // Common icon subfolders
      path.join(r, 'backend/assets/icons'),
      path.join(r, 'assets/icons'),
      path.join(r, 'public/icons'),
      path.join(r, 'icons'),
      // Plain assets roots (so backend/assets/mlogo.png is found in prod)
      path.join(r, 'backend/assets'),
      path.join(r, 'assets'),
      // Frontend public as a last resort (useful in dev/monorepo)
      path.join(r, 'frontend/public'),
    ])
  )
);
const iconCache = new Map<string, string>();
const iconBufferCache = new Map<string, Buffer>();
const fontBufferCache = new Map<string, Buffer>();
let cachedInterPaths: { regular: string; bold: string; italic?: string; semiBold?: string } | null = null;
const iconExts = ['.png', '.jpg', '.jpeg', '.webp'];

const defaultPairs = [
  // Business-forward, widely used families
  { regular: 'Inter-Regular.ttf', bold: 'Inter-SemiBold.ttf' },
  { regular: 'Inter-Regular.otf', bold: 'Inter-SemiBold.otf' },
  { regular: 'NotoSans-Regular.ttf', bold: 'NotoSans-Bold.ttf' },
  { regular: 'NotoSans-Regular.otf', bold: 'NotoSans-Bold.otf' },
  { regular: 'SourceSans3-Regular.ttf', bold: 'SourceSans3-SemiBold.ttf' },
  { regular: 'SourceSans3-Regular.otf', bold: 'SourceSans3-SemiBold.otf' },
  { regular: 'IBMPlexSans-Regular.ttf', bold: 'IBMPlexSans-SemiBold.ttf' },
  { regular: 'IBMPlexSans-Regular.otf', bold: 'IBMPlexSans-SemiBold.otf' },
  { regular: 'Manrope-Regular.ttf', bold: 'Manrope-SemiBold.ttf' },
  { regular: 'Manrope-Regular.otf', bold: 'Manrope-SemiBold.otf' },
  { regular: 'Lato-Regular.ttf', bold: 'Lato-Bold.ttf' },
  { regular: 'Lato-Regular.otf', bold: 'Lato-Bold.otf' },
  // Serif companions if needed (not required, but good if you add them and switch templates)
  { regular: 'NotoSerif-Regular.ttf', bold: 'NotoSerif-Bold.ttf' },
  { regular: 'NotoSerif-Regular.otf', bold: 'NotoSerif-Bold.otf' },
  { regular: 'SourceSerif4-Regular.ttf', bold: 'SourceSerif4-SemiBold.ttf' },
  { regular: 'SourceSerif4-Regular.otf', bold: 'SourceSerif4-SemiBold.otf' },
  { regular: 'IBMPlexSerif-Regular.ttf', bold: 'IBMPlexSerif-SemiBold.ttf' },
  { regular: 'IBMPlexSerif-Regular.otf', bold: 'IBMPlexSerif-SemiBold.otf' },
];

let cachedRegularPath: string | null = null;
let cachedBoldPath: string | null = null;

function tryDefaultPairs(doc: PDFKit.PDFDocument, dirs: string[]): Fonts | null {
  for (const dir of dirs) {
    for (const p of defaultPairs) {
      const r = path.join(dir, p.regular);
      const b = path.join(dir, p.bold);
      if (fs.existsSync(r) && fs.existsSync(b)) {
        if (tryRegisterFont(doc, 'BrandRegular', r) && tryRegisterFont(doc, 'BrandBold', b)) {
          cachedRegularPath = r;
          cachedBoldPath = b;
          return { fontRegular: 'BrandRegular', fontBold: 'BrandBold' };
        }
      }
    }
  }
  return null;
}

function collectFontsRecursively(dirs: string[]): string[] {
  const exts = new Set(['.ttf', '.otf']);
  const out: string[] = [];
  const walk = (dir: string) => {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (exts.has(path.extname(entry.name).toLowerCase())) out.push(full);
    }
  };
  for (const d of dirs) walk(d);
  return out;
}

function chooseRegular(found: string[]): string | null {
  const baseName = (p: string) => path.basename(p);
  const notDemo = (p: string) => !/demo/i.test(baseName(p));
  return (
    found.find((p) => /regular/i.test(baseName(p)) && notDemo(p)) ||
    found.find((p) => /regular/i.test(baseName(p))) ||
    found.find((p) => /book/i.test(baseName(p)) && notDemo(p)) ||
    found.find((p) => /book/i.test(baseName(p))) ||
    found.find((p) => !/bold|black|heavy|italic|oblique|semibold|medium/i.test(baseName(p)) && notDemo(p)) ||
    found.find((p) => !/bold|black|heavy|italic|oblique|semibold|medium/i.test(baseName(p))) ||
    found[0] ||
    null
  );
}

function chooseBold(found: string[], regularPath: string | null): string | null {
  if (!regularPath) return null;
  const sameDir = found.filter((p) => path.dirname(p) === path.dirname(regularPath));
  // Prefer SemiBold first, then Bold (non-italic), then heavier weights
  const base = (p: string) => path.basename(p);
  return (
    sameDir.find((p) => /semibold(?!.*italic)/i.test(base(p))) ||
    sameDir.find((p) => /\bBold(?!.*Italic)/i.test(base(p))) ||
    sameDir.find((p) => /black|heavy/i.test(base(p))) ||
    sameDir.find((p) => /bold|semibold/i.test(base(p))) ||
    null
  );
}

function registerGeneric(doc: PDFKit.PDFDocument, found: string[]): Fonts | null {
  if (!found.length) return null;
  // Prefer Inter, Noto Sans, Source Sans 3, IBM Plex Sans, Manrope if present
  const preferOrder = [
    /inter-regular/i,
    /notosans-regular/i,
    /sourcesans3-regular/i,
    /ibmplexsans-regular/i,
    /manrope-regular/i,
    /lato-regular/i,
  ];
  const regular = found.find((p) => preferOrder.some((re) => re.test(path.basename(p)))) || chooseRegular(found);
  const bold = chooseBold(found, regular);
  if (!regular) return null;
  const okReg = tryRegisterFont(doc, 'BrandRegular', regular);
  const okBold = bold ? tryRegisterFont(doc, 'BrandBold', bold) : false;
  if (okReg && okBold) {
    cachedRegularPath = regular;
    cachedBoldPath = bold!;
    return { fontRegular: 'BrandRegular', fontBold: 'BrandBold' };
  }
  if (okReg) {
    tryRegisterFont(doc, 'BrandBold', regular);
    cachedRegularPath = regular;
    cachedBoldPath = regular;
    return { fontRegular: 'BrandRegular', fontBold: 'BrandBold' };
  }
  return null;
}

function registerFromLocalAssets(doc: PDFKit.PDFDocument): Fonts | null {
  const viaPairs = tryDefaultPairs(doc, defaultFontDirs);
  if (viaPairs) return viaPairs;
  const found = collectFontsRecursively(defaultFontDirs);
  return registerGeneric(doc, found);
}

export function resolveFonts(doc: PDFKit.PDFDocument): Fonts {
  if (cachedRegularPath && cachedBoldPath) {
    const okReg = tryRegisterFont(doc, 'BrandRegular', cachedRegularPath);
    const okBold = tryRegisterFont(doc, 'BrandBold', cachedBoldPath);
    if (okReg && okBold) {
      return { fontRegular: 'BrandRegular', fontBold: 'BrandBold' };
    }
  }
  return registerFromLocalAssets(doc) || { fontRegular: 'Helvetica', fontBold: 'Helvetica-Bold' };
}

// Resolves Inter font (iOS / Apple-like clean sans-serif) for modern PDF themes.
// Falls back gracefully to Helvetica if Inter TTF files are not found.
export function resolveInterFonts(doc: PDFKit.PDFDocument): Fonts & { fontItalic: string; fontSemiBold: string } {
  if (!cachedInterPaths) {
    const candidateDirs = Array.from(
      new Set([
        path.resolve(__dirnameSafe, '../../assets/fonts'),
        ...roots.flatMap((r) => [path.join(r, 'backend/assets/fonts'), path.join(r, 'assets/fonts')]),
      ])
    );

    for (const fontDir of candidateDirs) {
      const regularPath = path.join(fontDir, 'Inter-Regular.ttf');
      const boldPath = path.join(fontDir, 'Inter-Bold.ttf');
      const italicPath = path.join(fontDir, 'Inter-Italic.ttf');
      const semiBoldPath = path.join(fontDir, 'Inter-SemiBold.ttf');
      if (fs.existsSync(regularPath) && fs.existsSync(boldPath)) {
        cachedInterPaths = {
          regular: regularPath,
          bold: boldPath,
          italic: fs.existsSync(italicPath) ? italicPath : undefined,
          semiBold: fs.existsSync(semiBoldPath) ? semiBoldPath : undefined,
        };
        break;
      }
    }
  }

  if (cachedInterPaths) {
    const okReg = tryRegisterFont(doc, 'Inter-Regular', cachedInterPaths.regular);
    const okBold = tryRegisterFont(doc, 'Inter-Bold', cachedInterPaths.bold);
    if (okReg && okBold) {
      const okItalic = cachedInterPaths.italic ? tryRegisterFont(doc, 'Inter-Italic', cachedInterPaths.italic) : false;
      const okSemi = cachedInterPaths.semiBold ? tryRegisterFont(doc, 'Inter-SemiBold', cachedInterPaths.semiBold) : false;
      return {
        fontRegular: 'Inter-Regular',
        fontBold: 'Inter-Bold',
        fontItalic: okItalic ? 'Inter-Italic' : 'Inter-Regular',
        fontSemiBold: okSemi ? 'Inter-SemiBold' : 'Inter-Bold',
      };
    }
  }

  return { fontRegular: 'Helvetica', fontBold: 'Helvetica-Bold', fontItalic: 'Helvetica-Oblique', fontSemiBold: 'Helvetica-Bold' };
}

export function formatCurrency(n: number) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(n);
}

export function formatCurrencyPdf(n: number, fontName: string) {
  const s = formatCurrency(n);
  if (fontName === 'Helvetica' || fontName === 'Times-Roman' || fontName === 'Courier') {
    return s.replace('₹', 'INR ');
  }
  return s;
}

export function formatNumberIN(n: number) {
  return new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2, minimumFractionDigits: 2 }).format(n);
}

export function supportsRupeeGlyph(fontName: string) {
  return !(fontName === 'Helvetica' || fontName === 'Times-Roman' || fontName === 'Courier');
}

export function drawRupee(doc: PDFKit.PDFDocument, x: number, y: number, size: number, color: string) {
  const w = size * 0.7;
  const h = size;
  const s = Math.max(1, Math.floor(size / 9));
  const cx = x,
    cy = y;
  doc.save();
  doc.lineWidth(s).strokeColor(color);
  // Top horizontal
  doc
    .moveTo(cx, cy + h * 0.1)
    .lineTo(cx + w, cy + h * 0.1)
    .stroke();
  // Mid horizontal (slightly shorter)
  doc
    .moveTo(cx, cy + h * 0.3)
    .lineTo(cx + w * 0.85, cy + h * 0.3)
    .stroke();
  // Diagonal downstroke
  doc
    .moveTo(cx + w * 0.7, cy + h * 0.3)
    .lineTo(cx + w * 0.2, cy + h * 0.85)
    .stroke();
  doc.restore();
}

// SVG-inspired receipt + rupee icon (based on the provided lucide path, scaled to size)
export function drawRupeeReceiptIcon(doc: PDFKit.PDFDocument, x: number, y: number, size: number, color: string) {
  const s = size / 24;
  const X = (px: number) => x + px * s;
  const Y = (py: number) => y + py * s;
  const lw = Math.max(1, Math.floor(size / 12));

  doc.save();
  doc.lineWidth(lw).strokeColor(color);

  // Outer receipt with simple zigzag top/bottom
  doc.moveTo(X(4), Y(2));
  doc.lineTo(X(4), Y(22));
  // bottom zigzag from x=6..20
  doc.lineTo(X(6), Y(21));
  doc.lineTo(X(8), Y(22));
  doc.lineTo(X(10), Y(21));
  doc.lineTo(X(12), Y(22));
  doc.lineTo(X(14), Y(21));
  doc.lineTo(X(16), Y(22));
  doc.lineTo(X(18), Y(21));
  doc.lineTo(X(20), Y(22));
  doc.lineTo(X(20), Y(2));
  // top zigzag back to start
  doc.lineTo(X(18), Y(3));
  doc.lineTo(X(16), Y(2));
  doc.lineTo(X(14), Y(3));
  doc.lineTo(X(12), Y(2));
  doc.lineTo(X(10), Y(3));
  doc.lineTo(X(8), Y(2));
  doc.lineTo(X(6), Y(3));
  doc.lineTo(X(4), Y(2));
  doc.stroke();

  // Interior lines (M8 7 h8) and (M8 11 h8)
  doc.moveTo(X(8), Y(7)).lineTo(X(16), Y(7)).stroke();
  doc.moveTo(X(8), Y(11)).lineTo(X(16), Y(11)).stroke();

  // Rupee curve portion: M12 17.5 L8 15, then h1 and arc up to y=7; approximate with a bezier
  doc.moveTo(X(12), Y(17.5)).lineTo(X(8), Y(15)).stroke();
  doc.moveTo(X(9), Y(15));
  // Bezier curve upward resembling an arc to (9,7)
  doc.bezierCurveTo(X(13), Y(13), X(13), Y(9), X(9), Y(7)).stroke();

  doc.restore();
}

// Lucide-style Indian Rupee icon based on provided SVG
export function drawRupeeLucideIcon(doc: PDFKit.PDFDocument, x: number, y: number, size: number, color: string) {
  const s = size / 24;
  const X = (px: number) => x + px * s;
  const Y = (py: number) => y + py * s;
  const lw = Math.max(1, Math.floor(size / 12));
  doc.save();
  doc.lineWidth(lw).strokeColor(color).lineCap('round').lineJoin('round');
  // Horizontal lines: M6 3 h12 and M6 8 h12
  doc.moveTo(X(6), Y(3)).lineTo(X(18), Y(3)).stroke();
  doc.moveTo(X(6), Y(8)).lineTo(X(18), Y(8)).stroke();
  // Diagonal: m6 13 8.5 8  -> from (6,13) to (14.5,21)
  doc.moveTo(X(6), Y(13)).lineTo(X(14.5), Y(21)).stroke();
  // Short horizontal: M6 13 h3
  doc.moveTo(X(6), Y(13)).lineTo(X(9), Y(13)).stroke();
  // Curve: from (9,13) with relative c(6.667,0 6.667,-10 0,-10) -> to (9,3)
  doc.moveTo(X(9), Y(13));
  doc.bezierCurveTo(X(15.667), Y(13), X(15.667), Y(3), X(9), Y(3)).stroke();
  doc.restore();
}

// Calendar icon inspired by provided 24x24 SVG (rounded outline with pegs and grid cues)
export function drawCalendarIcon(doc: PDFKit.PDFDocument, x: number, y: number, size: number, color: string) {
  const s = size / 24;
  const X = (px: number) => x + px * s;
  const Y = (py: number) => y + py * s;
  const lw = Math.max(1, Math.floor(size / 14));
  doc.save();
  doc.lineWidth(lw).strokeColor(color);
  // Outer rounded rect
  const rx = 2 * s; // subtle rounding
  const w = 20 * s,
    h = 16 * s;
  // Draw as simple rect to keep rendering fast
  doc.roundedRect(X(2), Y(6), w, h, rx).stroke();
  // Top pegs
  doc.moveTo(X(6.75), Y(3)).lineTo(X(6.75), Y(5.25)).stroke();
  doc.moveTo(X(17.25), Y(3)).lineTo(X(17.25), Y(5.25)).stroke();
  // Top band (header)
  doc.moveTo(X(2), Y(9.25)).lineTo(X(22), Y(9.25)).stroke();
  // A few grid hints / marks (keep light)
  doc.moveTo(X(14.5), Y(13.25)).lineTo(X(16.75), Y(13.25)).stroke();
  doc.moveTo(X(8.5), Y(15.5)).lineTo(X(13), Y(15.5)).stroke();
  doc.restore();
}

// Calendar with heart icon inspired by provided SVG. We approximate the heart with beziers.
export function drawCalendarHeartIcon(doc: PDFKit.PDFDocument, x: number, y: number, size: number, color: string) {
  const s = size / 24;
  const X = (px: number) => x + px * s;
  const Y = (py: number) => y + py * s;
  const lw = Math.max(1, Math.floor(size / 14));
  doc.save();
  doc.lineWidth(lw).strokeColor(color).lineCap('round').lineJoin('round');
  // Outer rounded rect area (calendar body)
  doc.roundedRect(X(2), Y(6), 20 * s, 16 * s, 2 * s).stroke();
  // Top pegs
  doc.moveTo(X(8), Y(2)).lineTo(X(8), Y(6)).stroke();
  doc.moveTo(X(16), Y(2)).lineTo(X(16), Y(6)).stroke();
  // Top band separator
  doc.moveTo(X(3), Y(10)).lineTo(X(21), Y(10)).stroke();

  // Heart inside (place at right area around cx=18, cy=17)
  const cx = X(18);
  const cy = Y(17);
  const w = 5 * s; // heart half width
  const h = 5.5 * s;
  // Draw a stroked heart using symmetric beziers
  doc.moveTo(cx, cy + h * 0.25);
  doc.bezierCurveTo(cx, cy, cx - w, cy, cx - w, cy + h * 0.35);
  doc.bezierCurveTo(cx - w, cy + h * 0.75, cx, cy + h * 0.95, cx, cy + h);
  doc.bezierCurveTo(cx, cy + h * 0.95, cx + w, cy + h * 0.75, cx + w, cy + h * 0.35);
  doc.bezierCurveTo(cx + w, cy, cx, cy, cx, cy + h * 0.25).stroke();

  doc.restore();
}

// Rupee-in-circle icon inspired by provided SVG
export function drawRupeeCircleIcon(doc: PDFKit.PDFDocument, x: number, y: number, size: number, color: string) {
  const r = size / 2;
  const cx = x + r,
    cy = y + r;
  const lw = Math.max(1, Math.floor(size / 14));
  doc.save();
  doc.lineWidth(lw).strokeColor(color);
  // Circle
  doc.circle(cx, cy, r - lw).stroke();
  // Rupee glyph inside (reuse our vector rupee)
  const inner = size * 0.58; // inner height
  drawRupee(doc, cx - inner * 0.35, cy - inner * 0.45, inner, color);
  doc.restore();
}

// Lucide-style watch icon based on provided SVG
export function drawWatchIcon(doc: PDFKit.PDFDocument, x: number, y: number, size: number, color: string) {
  const s = size / 24;
  const X = (px: number) => x + px * s;
  const Y = (py: number) => y + py * s;
  const lw = Math.max(1, Math.floor(size / 12));
  doc.save();
  doc.lineWidth(lw).strokeColor(color).lineCap('round').lineJoin('round');
  // Hands: M12 10 v2.2 l1.6 1
  doc.moveTo(X(12), Y(10)).lineTo(X(12), Y(12.2)).lineTo(X(13.6), Y(13.2)).stroke();
  // Top strap: m16.13 7.66 -0.81 -4.05 ... approximated as short top strap
  doc.moveTo(X(7), Y(6.5)).lineTo(X(17), Y(6.5)).stroke();
  // Bottom strap: m7.88 16.36 .8 4 ... approximated as short bottom strap
  doc.moveTo(X(7), Y(17.5)).lineTo(X(17), Y(17.5)).stroke();
  // Circle cx=12 cy=12 r=6
  doc.circle(X(12), Y(12), 6 * s).stroke();
  doc.restore();
}

// Lucide-style banknote arrow down icon based on provided SVG
export function drawBanknoteArrowDownIcon(doc: PDFKit.PDFDocument, x: number, y: number, size: number, color: string) {
  const s = size / 24;
  const X = (px: number) => x + px * s;
  const Y = (py: number) => y + py * s;
  const lw = Math.max(1, Math.floor(size / 12));
  doc.save();
  doc.lineWidth(lw).strokeColor(color).lineCap('round').lineJoin('round');
  // Outer banknote (approximate with rounded rect spanning x=2..22, y=6..18)
  doc.roundedRect(X(2), Y(6), 20 * s, 12 * s, 2 * s).stroke();
  // Center circle coin: cx=12, cy=12, r=2
  doc.circle(X(12), Y(12), 2 * s).stroke();
  // Side dots (use tiny short segments to emulate lucide dots)
  doc.moveTo(X(6), Y(12)).lineTo(X(6.01), Y(12)).stroke();
  doc.moveTo(X(18), Y(12)).lineTo(X(18.01), Y(12)).stroke();
  // Arrow shaft: M19 16 v6
  doc.moveTo(X(19), Y(16)).lineTo(X(19), Y(22)).stroke();
  // Arrow head: m16 19 3 3 3-3 -> lines from (16,19) to (19,22) to (22,19)
  doc.moveTo(X(16), Y(19)).lineTo(X(19), Y(22)).lineTo(X(22), Y(19)).stroke();
  doc.restore();
}

// Lucide-style landmark icon based on provided SVG
export function drawLandmarkIcon(doc: PDFKit.PDFDocument, x: number, y: number, size: number, color: string) {
  const s = size / 24;
  const X = (px: number) => x + px * s;
  const Y = (py: number) => y + py * s;
  const lw = Math.max(1, Math.floor(size / 12));
  doc.save();
  doc.lineWidth(lw).strokeColor(color).lineCap('round').lineJoin('round');
  // Roof (approximate the complex path with a top ridge and base of roof)
  // Path from the SVG: an arched roof; we'll render as a trapezoid-like ridge
  doc.moveTo(X(3.5), Y(7));
  doc.lineTo(X(20.5), Y(7)).stroke();
  // Columns: M6 18 v-7, M10 18 v-7, M14 18 v-7, M18 18 v-7
  const cols = [6, 10, 14, 18];
  for (const cx of cols) {
    doc.moveTo(X(cx), Y(18)).lineTo(X(cx), Y(11)).stroke();
  }
  // Base line: M3 22 H21
  doc.moveTo(X(3), Y(22)).lineTo(X(21), Y(22)).stroke();
  doc.restore();
}

// Receipt-text icon from the provided SVG (24x24 viewBox), with zigzag edges and 3 text lines
export function drawReceiptTextIcon(doc: PDFKit.PDFDocument, x: number, y: number, size: number, color: string) {
  const s = size / 24;
  const X = (px: number) => x + px * s;
  const Y = (py: number) => y + py * s;
  const lw = Math.max(1, Math.floor(size / 12));
  doc.save();
  doc.lineWidth(lw).strokeColor(color).lineCap('round').lineJoin('round');
  // Outer receipt zigzag outline approximating the SVG path
  doc.moveTo(X(4), Y(2));
  doc.lineTo(X(4), Y(22));
  // bottom zigzag
  doc.lineTo(X(6), Y(21));
  doc.lineTo(X(8), Y(22));
  doc.lineTo(X(10), Y(21));
  doc.lineTo(X(12), Y(22));
  doc.lineTo(X(14), Y(21));
  doc.lineTo(X(16), Y(22));
  doc.lineTo(X(18), Y(21));
  doc.lineTo(X(20), Y(22));
  doc.lineTo(X(20), Y(2));
  // top zigzag back to start
  doc.lineTo(X(18), Y(3));
  doc.lineTo(X(16), Y(2));
  doc.lineTo(X(14), Y(3));
  doc.lineTo(X(12), Y(2));
  doc.lineTo(X(10), Y(3));
  doc.lineTo(X(8), Y(2));
  doc.lineTo(X(6), Y(3));
  doc.lineTo(X(4), Y(2));
  doc.stroke();
  // Text lines: paths (14 8 to 8), (16 12 to 8), (13 16 to 8)
  doc.moveTo(X(8), Y(8)).lineTo(X(14), Y(8)).stroke();
  doc.moveTo(X(8), Y(12)).lineTo(X(16), Y(12)).stroke();
  doc.moveTo(X(8), Y(16)).lineTo(X(13), Y(16)).stroke();
  doc.restore();
}

// Message-square-quote icon (approximation of provided lucide SVG)
export function drawMessageSquareQuoteIcon(doc: PDFKit.PDFDocument, x: number, y: number, size: number, color: string) {
  const s = size / 24;
  const X = (px: number) => x + px * s;
  const Y = (py: number) => y + py * s;
  const lw = Math.max(1, Math.floor(size / 12));
  doc.save();
  doc.lineWidth(lw).strokeColor(color).lineCap('round').lineJoin('round');
  // Outer rounded rect area (message square)
  doc.roundedRect(X(3), Y(3), 18 * s, 14 * s, 2 * s).stroke();
  // Tail at bottom-right
  doc.moveTo(X(16), Y(17)).lineTo(X(19), Y(17)).lineTo(X(21), Y(21)).lineTo(X(21), Y(17)).stroke();
  // Quote marks (two small hook shapes)
  // Left quote: roughly at (8, 13) with a small hook up to (10, 9)
  doc.moveTo(X(8), Y(13));
  doc.lineTo(X(10), Y(13));
  doc.lineTo(X(10), Y(11));
  doc.moveTo(X(10), Y(11));
  doc.lineTo(X(8), Y(11));
  // Right quote: at (14, 13) similar shape
  doc.moveTo(X(14), Y(13));
  doc.lineTo(X(16), Y(13));
  doc.lineTo(X(16), Y(11));
  doc.moveTo(X(16), Y(11));
  doc.lineTo(X(14), Y(11));
  doc.stroke();
  doc.restore();
}

// Calendar with cog icon based on the provided lucide SVG (24x24 viewBox)
export function drawCalendarCogIcon(doc: PDFKit.PDFDocument, x: number, y: number, size: number, color: string) {
  const s = size / 24;
  const X = (px: number) => x + px * s;
  const Y = (py: number) => y + py * s;
  const lw = Math.max(1, Math.floor(size / 12));

  doc.save();
  doc.lineWidth(lw).strokeColor(color).lineCap('round').lineJoin('round');

  // Calendar outline (rounded rect) - M21 11V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h6
  const calW = 16 * s; // from x=3 to x=19
  const calH = 16 * s; // from y=4 to y=20
  const radius = 2 * s;
  doc.roundedRect(X(3), Y(4), calW, calH, radius).stroke();

  // Top line across calendar - M3 10h18 (but only to x=15 since right side is cut off)
  doc.moveTo(X(3), Y(10)).lineTo(X(15), Y(10)).stroke();

  // Top pegs - M16 2v4 and M8 2v4
  doc.moveTo(X(8), Y(2)).lineTo(X(8), Y(6)).stroke();
  doc.moveTo(X(16), Y(2)).lineTo(X(16), Y(6)).stroke();

  // Cog circle - circle cx="18" cy="18" r="3"
  doc.circle(X(18), Y(18), 3 * s).stroke();

  // Cog spokes/lines around the circle (simplified from the complex paths)
  const cogPaths = [
    [
      [15.228, 16.852],
      [14.305, 16.469],
    ], // m15.228 16.852-.923-.383
    [
      [15.228, 19.148],
      [14.305, 19.531],
    ], // m15.228 19.148-.923.383
    [
      [16.47, 14.305],
      [16.852, 15.228],
    ], // m16.47 14.305.382.923
    [
      [16.852, 20.772],
      [16.469, 21.696],
    ], // m16.852 20.772-.383.924
    [
      [19.148, 15.228],
      [19.531, 14.305],
    ], // m19.148 15.228.383-.923
    [
      [19.53, 21.696],
      [19.148, 20.772],
    ], // m19.53 21.696-.382-.924
    [
      [20.772, 16.852],
      [21.696, 16.469],
    ], // m20.772 16.852.924-.383
    [
      [20.772, 19.148],
      [21.696, 19.531],
    ], // m20.772 19.148.924.383
  ];

  for (const [[startX, startY], [endX, endY]] of cogPaths) {
    doc.moveTo(X(startX), Y(startY)).lineTo(X(endX), Y(endY)).stroke();
  }

  doc.restore();
}

export function drawPictogram(
  doc: PDFKit.PDFDocument,
  x: number,
  y: number,
  type: 'amount' | 'method' | 'paymentType' | 'date' | 'reference' | 'time' | 'receivedDate'
) {
  switch (type) {
    case 'amount': {
      doc.save();
      // Use the earlier receipt + rupee icon for the small left-side pictogram in Payment details
      drawRupeeReceiptIcon(doc, x, y, 16, '#7a234b');
      doc.restore();
      break;
    }
    case 'method': {
      // Use the provided landmark icon for Payment Method row
      drawLandmarkIcon(doc, x, y, 16, '#7a234b');
      break;
    }
    case 'paymentType': {
      // Keep using the banknote icon for Payment Type to distinguish visually
      drawBanknoteArrowDownIcon(doc, x, y, 16, '#7a234b');
      break;
    }
    case 'date': {
      drawCalendarHeartIcon(doc, x, y, 16, '#7a234b');
      break;
    }
    case 'receivedDate': {
      drawCalendarCogIcon(doc, x, y, 16, '#7a234b');
      break;
    }
    case 'time': {
      drawWatchIcon(doc, x, y, 16, '#7a234b');
      break;
    }
    case 'reference': {
      doc.save();
      doc.lineWidth(1).strokeColor('#7a234b');
      doc
        .moveTo(x, y + 4)
        .lineTo(x + 12, y + 4)
        .lineTo(x + 16, y + 8)
        .lineTo(x + 12, y + 12)
        .lineTo(x, y + 12)
        .closePath()
        .stroke();
      doc.circle(x + 12.8, y + 8, 1.2).stroke();
      doc.restore();
      break;
    }
  }
}

function resolveIcon(name: string): string | null {
  // Cache hit
  if (iconCache.has(name)) return iconCache.get(name)!;
  const tryNames = [name, name.toLowerCase(), name.toUpperCase()];
  for (const dir of defaultIconDirs) {
    for (const base of tryNames) {
      for (const ext of iconExts) {
        const p = path.join(dir, base + ext);
        if (fs.existsSync(p)) {
          iconCache.set(name, p);
          return p;
        }
      }
    }
  }
  return null;
}

/**
 * Draw a custom icon by name if found in assets/icons, with built-in vector fallbacks for a few names.
 * Usage: drawIcon(doc, 'logo', 40, 40, 24) -> searches logo.png/jpg in defaultIconDirs.
 */
export function drawIcon(doc: PDFKit.PDFDocument, name: string, x: number, y: number, size: number) {
  const p = resolveIcon(name);
  try {
    if (p) {
      const buf = readCachedBuffer(p, iconBufferCache);
      doc.image(buf || p, x, y, { width: size, height: size });
      return;
    }
  } catch {
    // ignore and try vector fallback
  }
  // Minimal vector fallbacks for a few semantic names
  doc.save();
  doc.lineWidth(Math.max(1, Math.floor(size / 12)));
  if (/rupee|inr/i.test(name)) {
    drawRupee(doc, x, y, size, '#7a234b');
  } else if (/check|tick|ok|success/i.test(name)) {
    doc.strokeColor('#22c55e');
    doc
      .moveTo(x + size * 0.1, y + size * 0.55)
      .lineTo(x + size * 0.4, y + size * 0.85)
      .lineTo(x + size * 0.9, y + size * 0.15)
      .stroke();
  } else if (/card|payment/i.test(name)) {
    doc.strokeColor('#7a234b');
    doc.roundedRect(x, y + size * 0.15, size, size * 0.7, size * 0.08).stroke();
    doc
      .moveTo(x + size * 0.15, y + size * 0.45)
      .lineTo(x + size * 0.85, y + size * 0.45)
      .stroke();
  } else {
    // generic diamond
    doc.strokeColor('#9ca3af');
    const cx = x + size / 2,
      cy = y + size / 2;
    doc
      .moveTo(cx, y)
      .lineTo(x + size, cy)
      .lineTo(cx, y + size)
      .lineTo(x, cy)
      .closePath()
      .stroke();
  }
  doc.restore();
}

// Compute the header height per document type. Quotes get a taller header for emphasis.
export function getHeaderHeight(docType?: string): number {
  const base = 72;
  if (docType === 'quote') return 96;
  return base;
}

export function header(doc: PDFKit.PDFDocument, fonts: Fonts, heading: string, invoice: any) {
  const pageWidth = (doc as any).page.width as number;
  const headerH = getHeaderHeight(invoice?.docType);
  const color = invoice.docType === 'receipt' ? '#ff7fb5' : '#ff7eb3';
  const headerX = 20;
  const headerY = 20;
  const headerW = pageWidth - 40;
  doc.save();
  doc.rect(headerX, headerY, headerW, headerH).fill(color);
  doc.restore();

  doc.save();
  doc.fillColor('#ffffff');
  // Try drawing logo at top-left if available. Prefer mlogo.* then logo.*. PDFKit supports PNG/JPEG;
  // if only WEBP is present we fall back to a simple monogram instead of failing.
  let drewLogo = false;
  try {
    // Allow explicit override via env var MD_LOGO (absolute or relative to cwd/root guesses)
    const envLogo = process.env.MD_LOGO;
    const fromEnv = (() => {
      if (!envLogo) return null;
      const candidates = [envLogo, path.resolve(process.cwd(), envLogo), ...roots.map((r) => path.join(r, envLogo))];
      for (const c of candidates) {
        try {
          if (fs.existsSync(c)) return c;
        } catch {}
      }
      return null;
    })();
    const p = fromEnv || resolveIcon('mlogo') || resolveIcon('logo'); // searches .png/.jpg/.jpeg/.webp (in that order)
    // Place the logo inside a white rounded chip for contrast against the pink header.
    // Make the chip larger for better visibility and center it vertically.
    const chipSize = Math.min(64, headerH - 10); // dynamic, up to 64px
    const chipPad = 3; // small padding, we will zoom the logo to fill
    const chipR = 12; // slightly rounder corners
    const chipX = headerX + 24; // a touch closer to the left while keeping margin
    const chipY = headerY + (headerH - chipSize) / 2;
    if (p) {
      try {
        // Background chip
        doc.save();
        doc.roundedRect(chipX, chipY, chipSize, chipSize, chipR).fill('#ffffff');
        // Clip to chip before placing image so corners are perfectly rounded
        doc.roundedRect(chipX, chipY, chipSize, chipSize, chipR).clip();
        // Draw image: use a zoomed 'cover-like' placement to center and fill the chip
        const inner = chipSize - chipPad * 2;
        // Use a stronger zoom so the artwork fills and reduces internal transparent padding.
        // Allow override via MD_LOGO_ZOOM (e.g., 1.1 .. 1.6)
        const zoomFromEnv = Number(process.env.MD_LOGO_ZOOM);
        const zoom = Number.isFinite(zoomFromEnv) && zoomFromEnv > 0.5 && zoomFromEnv < 3 ? zoomFromEnv : 1;
        const imgW = inner * zoom;
        const imgX = chipX + (chipSize - imgW) / 2;
        // Bias the image slightly upward to compensate for bottom whitespace present in the PNG.
        // Allow override via MD_LOGO_BIAS (pixels; negative moves down).
        // Default to a small downward nudge to compensate for top-heavy artwork.
        const biasFromEnv = Number(process.env.MD_LOGO_BIAS);
        const defaultBias = -Math.max(3, Math.floor(chipSize * 0.1));
        const upwardBias = Number.isFinite(biasFromEnv) ? biasFromEnv : defaultBias;
        const imgY = chipY + (chipSize - imgW) / 1 - upwardBias; // clip ensures no overflow bleed
        const logoBuf = readCachedBuffer(p, iconBufferCache);
        doc.image(logoBuf || p, imgX, imgY, { width: imgW }); // preserve aspect ratio by specifying width only
        doc.restore();
        // Border for definition
        doc.save();
        doc.lineWidth(1).strokeColor('#f7a7c7');
        doc.roundedRect(chipX, chipY, chipSize, chipSize, chipR).stroke();
        doc.restore();
        drewLogo = true;
      } catch {
        drewLogo = false;
      }
    }
  } catch {
    /* ignore */
  }
  if (!drewLogo) {
    // Monogram fallback inside the same white chip (use the same dynamic sizing)
    const chipSize = Math.min(64, headerH - 10);
    const chipR = 12;
    const chipX = headerX + 24;
    const chipY = headerY + (headerH - chipSize) / 2;
    const initial =
      String(invoice.company?.name || 'M')
        .trim()
        .charAt(0)
        .toUpperCase() || 'M';
    doc.save();
    doc.roundedRect(chipX, chipY, chipSize, chipSize, chipR).fill('#ffffff');
    doc.lineWidth(1).strokeColor('#f7a7c7');
    doc.roundedRect(chipX, chipY, chipSize, chipSize, chipR).stroke();
    doc.fillColor('#7a234b');
    // Center the monogram text within the chip
    const monoSize = Math.max(22, Math.floor(chipSize * 0.44));
    doc.font(fonts.fontBold).fontSize(monoSize);
    doc.text(initial, chipX, chipY + (chipSize - monoSize) / 2 - 2, { width: chipSize, align: 'center' });
    doc.restore();
  }
  // Company (left): slightly bolder for brand, but smaller than title
  const chipSizeForText = Math.min(64, headerH - 10);
  const leftTextX = headerX + 24 + chipSizeForText + 14; // chipX + chipSize + gap
  const leftTextY = headerY + 18;
  doc
    .font(fonts.fontBold)
    .fontSize(18)
    .text(invoice.company?.name || 'Company', leftTextX, leftTextY, {
      width: pageWidth / 2 - leftTextX,
      ellipsis: true,
    });
  // Title (right): bold, with optional icon (receipt gets an icon to its left)
  const titleSize = 24;
  doc.font(fonts.fontBold).fontSize(titleSize);
  const title = String(heading || '');
  const titleWidth = doc.widthOfString(title);
  const rightMargin = headerX + headerW - 16; // inner padding at right edge
  const titleLineH = doc.currentLineHeight();
  const titleY = headerY + (headerH - titleLineH) / 2 - 1; // slight optical adjustment
  if (String(invoice.docType) === 'receipt') {
    const iconSize = 24;
    const gap = 8;
    const textX = rightMargin - titleWidth;
    const iconX = textX - gap - iconSize;
    const iconY = headerY + (headerH - iconSize) / 2;
    drawReceiptTextIcon(doc, iconX, iconY, iconSize, '#ffffff');
    // Ensure the title never wraps to the next line by giving it an explicit width >= its measured width
    const safeWidth = titleWidth + 16; // a little breathing room
    doc.fillColor('#ffffff').text(title, textX, titleY, { width: safeWidth, lineBreak: false });
  } else if (String(invoice.docType) === 'quote') {
    const iconSize = 24;
    const gap = 8;
    const textX = rightMargin - titleWidth;
    const iconX = textX - gap - iconSize;
    const iconY = headerY + (headerH - iconSize) / 2;
    drawMessageSquareQuoteIcon(doc, iconX, iconY, iconSize, '#ffffff');
    const safeWidth = titleWidth + 16;
    doc.fillColor('#ffffff').text(title, textX, titleY, { width: safeWidth, lineBreak: false });
  } else {
    // For other types, keep simple right-aligned title
    doc.fillColor('#ffffff').text(title, 0, titleY, { align: 'right', width: pageWidth - 60 });
  }
  const metaX = leftTextX;
  doc.font(fonts.fontBold).fontSize(10).fillColor('#111827');
  doc.text(`${getNumberLabel(invoice.docType)}: ${invoice.invoiceNumber || '-'}`, metaX, headerY + 40);
  doc.font(fonts.fontRegular).fillColor('#4b5563');
  doc.text(`${getDateLabel(invoice.docType)}: ${formatDate(invoice.invoiceDate)}`, metaX, headerY + 54);
  if (invoice.dueDate && invoice.docType !== 'receipt') doc.text(`Valid Till: ${formatDate(invoice.dueDate)}`, metaX, headerY + 68);
  doc.restore();
}

export function border(doc: PDFKit.PDFDocument) {
  const pageWidth = (doc as any).page.width as number;
  const pageHeight = (doc as any).page.height as number;
  doc.save();
  doc.lineWidth(2).strokeColor('#EADCF5');
  doc.roundedRect(20, 20, pageWidth - 40, pageHeight - 40, 12).stroke();
  doc.restore();
}

export function getHeading(docType?: string) {
  switch (docType) {
    case 'quote':
      return 'Quotation';
    case 'receipt':
      return 'Receipt';
    default:
      return 'Invoice';
  }
}
export function getNumberLabel(docType?: string) {
  switch (docType) {
    case 'quote':
      return 'Quote No';
    case 'receipt':
      return 'Receipt No';
    default:
      return 'Invoice No';
  }
}
export function getDateLabel(docType?: string) {
  switch (docType) {
    case 'quote':
      return 'Quote Date';
    case 'receipt':
      return 'Receipt Date';
    default:
      return 'Invoice Date';
  }
}

// Keep some space at the bottom of each page for the footer so main content doesn't push it to a new page
export const PAGE_BOTTOM_RESERVE = 56; // px

// Footer: Thank you note inside the border area at the bottom
export function footer(doc: PDFKit.PDFDocument, invoice: any) {
  const pageWidth = (doc as any).page.width as number;
  const pageHeight = (doc as any).page.height as number;
  // Place footer inside the border (border is 20px margin, so inside is at pageHeight - 40)
  // We'll clamp the baseline so text never overflows and never forces a new page.
  const yBase = pageHeight - 50; // target ~10px above bottom border
  const centerX = pageWidth / 2;

  const text = 'Thank you for business!';
  doc.save();
  // Save current cursor position to restore after drawing footer
  const currentY = (doc as any).y;

  doc.fontSize(10).fillColor('#6b7280');
  const textW = doc.widthOfString(text);
  const lineH = (doc as any).currentLineHeight ? (doc as any).currentLineHeight() : 12;
  // Keep inside bottom border (20px) and ensure full line fits without page break
  const maxBaseline = pageHeight - 40 - lineH; // bottom border top minus line height
  const y = Math.min(yBase, maxBaseline);
  const textX = centerX - textW / 2;

  // Set cursor to footer position manually and draw without flowing text
  (doc as any).y = y;
  doc.text(text, textX, y, { width: textW + 2, lineBreak: false, continued: false });

  // Restore original cursor position so footer doesn't affect document flow
  (doc as any).y = currentY;
  doc.restore();
}
