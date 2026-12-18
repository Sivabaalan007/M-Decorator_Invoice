// Service icons for the premium line-item table.
// Abstract mode renders the bespoke 66-icon 64x64 vector library from
// m_decorater_icon_library_66_icons.html (with generic stroke fallbacks for
// non-decor items). Image mode uses raster assets in backend/assets/service-icons.

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type { IconStyle } from '@m-decorator/shared';
import { drawLibraryIcon } from './iconLibrary66.js';

const __filenameMaybe = (() => {
  try {
    const m = import.meta as unknown as { url?: string };
    if (m?.url) return fileURLToPath(m.url);
  } catch {
    // CJS / Netlify bundler fallback
  }
  return '';
})();
const __dirnameSafe = __filenameMaybe ? path.dirname(__filenameMaybe) : process.cwd();
const iconSearchRoots = Array.from(
  new Set([
    path.resolve(process.cwd(), 'backend/assets/service-icons'),
    path.resolve(process.cwd(), 'assets/service-icons'),
    path.resolve(__dirnameSafe, '../../../assets/service-icons'),
    path.resolve(__dirnameSafe, '../../assets/service-icons'),
  ])
);
const resolvedIconPaths = new Map<string, string | null>();

function resolveServiceIconPath(filename: string): string | null {
  if (resolvedIconPaths.has(filename)) {
    return resolvedIconPaths.get(filename) ?? null;
  }
  for (const dir of iconSearchRoots) {
    const candidate = path.join(dir, filename);
    if (fs.existsSync(candidate)) {
      resolvedIconPaths.set(filename, candidate);
      return candidate;
    }
  }
  resolvedIconPaths.set(filename, null);
  return null;
}

export type IconDrawFn = (
  doc: PDFKit.PDFDocument,
  x: number,
  y: number,
  size: number,
  color: string,
  accentColor?: string
) => void;

function scaler(x: number, y: number, size: number) {
  const s = size / 24;
  return {
    s,
    X: (px: number) => x + px * s,
    Y: (py: number) => y + py * s,
  };
}

function libraryIcon(id: number): IconDrawFn {
  return (doc, x, y, size, color, accentColor) => {
    drawLibraryIcon(id, doc, x, y, size, color, accentColor ?? color);
  };
}

export function drawCateringIcon(doc: PDFKit.PDFDocument, x: number, y: number, size: number, color: string) {
  const { X, Y, s } = scaler(x, y, size);
  const lw = Math.max(0.7, size / 14);
  doc.save();
  doc.lineWidth(lw).strokeColor(color).lineCap('round').lineJoin('round');
  doc.circle(X(12), Y(13), 8 * s).stroke();
  doc.circle(X(12), Y(13), 3.5 * s).stroke();
  doc.moveTo(X(6), Y(3)).lineTo(X(7), Y(6)).stroke();
  doc.moveTo(X(12), Y(2)).lineTo(X(12), Y(5)).stroke();
  doc.moveTo(X(18), Y(3)).lineTo(X(17), Y(6)).stroke();
  doc.restore();
}

export function drawBalloonIcon(doc: PDFKit.PDFDocument, x: number, y: number, size: number, color: string) {
  const { X, Y, s } = scaler(x, y, size);
  const lw = Math.max(0.7, size / 14);
  doc.save();
  doc.lineWidth(lw).strokeColor(color).lineCap('round').lineJoin('round');
  doc.circle(X(9), Y(8), 4.2 * s).stroke();
  doc.circle(X(16), Y(10), 3.6 * s).stroke();
  doc.moveTo(X(9), Y(12.2)).quadraticCurveTo(X(8), Y(16), X(10), Y(21)).stroke();
  doc.moveTo(X(16), Y(13.6)).quadraticCurveTo(X(17), Y(17), X(15), Y(21)).stroke();
  doc.restore();
}

export function drawCanopyIcon(doc: PDFKit.PDFDocument, x: number, y: number, size: number, color: string) {
  const { X, Y } = scaler(x, y, size);
  const lw = Math.max(0.7, size / 14);
  doc.save();
  doc.lineWidth(lw).strokeColor(color).lineCap('round').lineJoin('round');
  doc.moveTo(X(2), Y(10)).lineTo(X(12), Y(3)).lineTo(X(22), Y(10)).closePath().stroke();
  doc.moveTo(X(4), Y(10)).lineTo(X(4), Y(21)).stroke();
  doc.moveTo(X(20), Y(10)).lineTo(X(20), Y(21)).stroke();
  doc.moveTo(X(9), Y(10)).quadraticCurveTo(X(12), Y(14), X(15), Y(10)).stroke();
  doc.restore();
}

export function drawGenericSparkleIcon(doc: PDFKit.PDFDocument, x: number, y: number, size: number, color: string) {
  const { X, Y } = scaler(x, y, size);
  const lw = Math.max(0.7, size / 14);
  doc.save();
  doc.lineWidth(lw).strokeColor(color).lineCap('round').lineJoin('round');
  doc.moveTo(X(12), Y(2)).lineTo(X(12), Y(9)).stroke();
  doc.moveTo(X(12), Y(15)).lineTo(X(12), Y(22)).stroke();
  doc.moveTo(X(2), Y(12)).lineTo(X(9), Y(12)).stroke();
  doc.moveTo(X(15), Y(12)).lineTo(X(22), Y(12)).stroke();
  doc.restore();
}

// Ordered keyword -> icon table. First match wins.
// Specific 66-item matches precede broad generic fallbacks so each decor item
// gets its exact bespoke icon from the 66-icon library.
const KEYWORD_TABLE: Array<{ re: RegExp; icon: IconDrawFn; filename?: string }> = [
  // --- Deities & Specific Boards ---
  // Garland / Maalai for deities must come before statue/theme so garlands show a garland
  {
    re: /(?:perum+al|thayar|meenakshi|thirukalyanam|sundares+warar|murug+an|subraman+y?a?m?|karthikey+a?n?|shanmug+a?m?|shiva|sivan|nataraj+a?r?|parvat+i|krishna|radha|lakshmi|amman|devi|durga|saraswat+i|hanuman|anjaney+a?r?|ramar|sita|ayyapp+a?n?).*(garland|m[a]+l[a]+i)/i,
    icon: libraryIcon(55),
    filename: 'garland.jpg',
  },
  { re: /perum+al.*statue|thayar.*statue/i, icon: libraryIcon(54), filename: 'perumal.jpg' },
  {
    re: /\b(perum+al|thayar|vishnu|venkates+wara|balaji|srinivas+a?|andal|namam)\b/i,
    icon: libraryIcon(56),
    filename: 'perumal.jpg',
  },
  { re: /(meenakshi|thirukalyanam|sundares+warar).*statue/i, icon: libraryIcon(54), filename: 'meenakshi.jpg' },
  { re: /meenakshi|thirukalyanam|sundares+warar/i, icon: libraryIcon(56), filename: 'meenakshi.jpg' },
  { re: /entrance.*vinay+a?g?a?r|vinay+a?g?a?r.*with\s*garland/i, icon: libraryIcon(7), filename: 'statue.jpg' },
  { re: /vinay+a?g?a?r\s*garland/i, icon: libraryIcon(66), filename: 'garland.jpg' },
  { re: /vinay+a?g?a?r\s*m[a]+l[a]+i/i, icon: libraryIcon(36), filename: 'garland.jpg' },
  { re: /vinay+a?g?a?r\s*statue|ganesh+a?|ganapath+y?|pillaiyar|vignesh+war+a?/i, icon: libraryIcon(41), filename: 'statue.jpg' },
  { re: /murug+an|subraman+y?a?m?|karthikey+a?n?|shanmug+a?m?|\bvel\b/i, icon: libraryIcon(41), filename: 'murugan.jpg' },
  { re: /shiva|sivan|nataraj+a?r?|lingam|parvat+i/i, icon: libraryIcon(41), filename: 'shiva.jpg' },
  { re: /krishna|radha|kannan|guruvayurappan/i, icon: libraryIcon(41), filename: 'krishna.jpg' },
  { re: /saraswat+i/i, icon: libraryIcon(41), filename: 'saraswati.jpg' },
  { re: /lakshmi|amman|devi|durga|mariamman|\bkali\b/i, icon: libraryIcon(41), filename: 'lakshmi.jpg' },
  { re: /hanuman|anjaney+a?r?|maruti/i, icon: libraryIcon(41), filename: 'hanuman.jpg' },
  { re: /\bram[a]?\b|ramar|\bsita\b/i, icon: libraryIcon(41), filename: 'rama.jpg' },
  { re: /ayyapp+a?n?/i, icon: libraryIcon(41), filename: 'ayyappan.jpg' },
  { re: /bride(?:'?s|s'?)\s*(board|bord|boared)/i, icon: libraryIcon(1), filename: 'bride-board.jpg' },
  { re: /parent(?:'?s|s'?)\s*(board|bord|boared)/i, icon: libraryIcon(2), filename: 'parents-board.jpg' },
  { re: /modern\s*(type\s*)?(board|bord|boared)/i, icon: libraryIcon(3), filename: 'signage.jpg' },

  // --- Entrance & Mugappu Gates ---
  { re: /second\s*gate/i, icon: libraryIcon(6), filename: 'mugappu-second.jpg' },
  { re: /first\s*gate|mugap+u|muhap+u/i, icon: libraryIcon(5), filename: 'entrance.jpg' },
  { re: /main\s*entrance\s*hanging/i, icon: libraryIcon(47), filename: 'main-entrance.jpg' },
  { re: /main\s*entrance/i, icon: libraryIcon(8), filename: 'main-entrance.jpg' },
  { re: /welcome\s*entrance\s*flower/i, icon: libraryIcon(37), filename: 'flower.jpg' },
  { re: /reception.*entrance\s*flower/i, icon: libraryIcon(24), filename: 'flower.jpg' },
  { re: /wedding.*entrance\s*flower|entrance\s*flower/i, icon: libraryIcon(43), filename: 'flower.jpg' },
  { re: /welcome\s*table|\btable\b|centerpiece/i, icon: libraryIcon(53), filename: 'table.jpg' },
  { re: /welcome\s*entry/i, icon: libraryIcon(57), filename: 'flower.jpg' },

  // --- Selfie Booth (specific sub-items before generic Selfie Booth) ---
  { re: /selfie\s*booth\s*floor\s*mat/i, icon: libraryIcon(13), filename: 'red-carpet.jpg' },
  { re: /selfie\s*booth\s*flower/i, icon: libraryIcon(30), filename: 'photography.jpg' },
  { re: /selfie\s*booth\s*light/i, icon: libraryIcon(31), filename: 'lighting.jpg' },
  { re: /selfie\s*booth\s*props/i, icon: libraryIcon(35), filename: 'photography.jpg' },
  { re: /selfie\s*booth/i, icon: libraryIcon(26), filename: 'photography.jpg' },

  // --- Music Stage (specific sub-items before generic Music Stage) ---
  { re: /music\s*stage\s*flower/i, icon: libraryIcon(28), filename: 'music.jpg' },
  { re: /music\s*stage\s*floor\s*mat/i, icon: libraryIcon(29), filename: 'red-carpet.jpg' },
  { re: /music\s*stage/i, icon: libraryIcon(27), filename: 'music.jpg' },

  // --- Floor Mats ---
  { re: /reception\s*stage\s*floor\s*mat|stage\s*floor\s*mat/i, icon: libraryIcon(20), filename: 'stage-mat.jpg' },
  { re: /reception\s*floor\s*mat/i, icon: libraryIcon(18), filename: 'red-carpet.jpg' },

  // --- Stage & Props ---
  { re: /led\s*bird|bird\s*prop|\bbird\b/i, icon: libraryIcon(15), filename: 'parrot.jpg' },
  { re: /green\s*leaf|foliage|\bleaf\b|leaves/i, icon: libraryIcon(16), filename: 'leaf.jpg' },
  { re: /stage\s*flower\s*garden|flower\s*garden/i, icon: libraryIcon(10), filename: 'flower.jpg' },
  { re: /stage\s*props/i, icon: libraryIcon(14), filename: 'stage-props.jpg' },
  { re: /center\s*hanging\s*lotus|hanging\s*lotus/i, icon: libraryIcon(48), filename: 'lotus.jpg' },
  { re: /lotus/i, icon: libraryIcon(52), filename: 'lotus.jpg' },
  { re: /parrot|peacock/i, icon: libraryIcon(49), filename: 'parrot.jpg' },

  // --- Backdrops, Cloths & Structures ---
  { re: /backdrop\s*cloth/i, icon: libraryIcon(17), filename: 'backdrop.jpg' },
  { re: /reception\s*backdrop/i, icon: libraryIcon(9), filename: 'reception-backdrop.jpg' },
  { re: /scallop/i, icon: libraryIcon(19), filename: 'scallop.jpg' },
  { re: /staircase/i, icon: libraryIcon(22), filename: 'staircase.jpg' },
  { re: /garden\s*cloth/i, icon: libraryIcon(33), filename: 'backdrop.jpg' },
  { re: /square\s*panel|\bpanel\b/i, icon: libraryIcon(32), filename: 'panel.jpg' },
  { re: /mandapam\s*pillar|\bpillar/i, icon: libraryIcon(46), filename: 'stage.jpg' },
  { re: /mandapam\s*flower/i, icon: libraryIcon(50), filename: 'flower.jpg' },
  { re: /muhurtham\s*mandapam|mandapam/i, icon: libraryIcon(45), filename: 'stage.jpg' },

  // --- Lights ---
  { re: /stick\s*light/i, icon: libraryIcon(11), filename: 'lighting.jpg' },
  { re: /crystal\s*light|hanging\s*crystal/i, icon: libraryIcon(25), filename: 'chandelier.jpg' },
  { re: /chandelier/i, icon: libraryIcon(40), filename: 'chandelier.jpg' },

  // --- Objects & Foliage ---
  { re: /plant+a?i?n|plann\s*tain|tree|vaz+h+a?i?m?a?r?a?m|maram/i, icon: libraryIcon(4), filename: 'plantain.jpg' },
  { re: /\bsofa\b|seating|chair/i, icon: libraryIcon(21), filename: 'sofa.jpg' },
  { re: /b[o]+u?q[u]+e?t/i, icon: libraryIcon(23), filename: 'bouquet.jpg' },
  { re: /flower\s*pot|\bpot\b|\bpots\b/i, icon: libraryIcon(38), filename: 'pot.jpg' },
  { re: /\bcar\b|vehicle/i, icon: libraryIcon(39), filename: 'car.jpg' },

  // --- Hanging Flowers ---
  { re: /wedding\s+hanging\s*flower/i, icon: libraryIcon(51), filename: 'hanging-flowers.jpg' },
  { re: /hanging\s*flower\s*decor/i, icon: libraryIcon(44), filename: 'hanging-flowers.jpg' },
  { re: /hanging\s*flowers/i, icon: libraryIcon(12), filename: 'hanging-flowers.jpg' },

  // --- Maalai, Veni & Ceremonial Flowers ---
  { re: /wedding.*mozham/i, icon: libraryIcon(62), filename: 'garland.jpg' },
  { re: /mozham/i, icon: libraryIcon(34), filename: 'garland.jpg' },
  { re: /reception\s*m[a]+l[a]+i/i, icon: libraryIcon(42), filename: 'garland.jpg' },
  { re: /muhurtham\s*m[a]+l[a]+i/i, icon: libraryIcon(58), filename: 'garland.jpg' },
  { re: /maatru\s*m[a]+l[a]+i/i, icon: libraryIcon(59), filename: 'garland.jpg' },
  { re: /sambandhi\s*m[a]+l[a]+i/i, icon: libraryIcon(60), filename: 'garland.jpg' },
  { re: /thozhan|mappillai/i, icon: libraryIcon(61), filename: 'garland.jpg' },
  { re: /veni|jadai|hair/i, icon: libraryIcon(63), filename: 'veni.jpg' },
  { re: /kai\s*sendu|sendu/i, icon: libraryIcon(64), filename: 'garland.jpg' },
  { re: /pooja|kalash|diya|lamp|vilak+u|aarthi/i, icon: libraryIcon(65), filename: 'diya.jpg' },

  // --- Generic Fallbacks for Custom Invoice / Quote Items ---
  { re: /catering|food|menu|dinner|lunch/i, icon: drawCateringIcon, filename: 'catering.jpg' },
  { re: /balloon|confetti|ribbon/i, icon: drawBalloonIcon, filename: 'balloon.jpg' },
  { re: /shamiana|tent|canopy/i, icon: drawCanopyIcon, filename: 'canopy.jpg' },
  { re: /light|led/i, icon: libraryIcon(11), filename: 'lighting.jpg' },
  { re: /selfie|photo|camera/i, icon: libraryIcon(26), filename: 'photography.jpg' },
  { re: /music|dj|sound|orchestra/i, icon: libraryIcon(27), filename: 'music.jpg' },
  { re: /backdrop|cloth|drape/i, icon: libraryIcon(17), filename: 'backdrop.jpg' },
  { re: /\bmat\b|floor\s*mat|carpet|runner|red\s*carpet/i, icon: libraryIcon(18), filename: 'red-carpet.jpg' },
  { re: /m[a]+l[a]+i|garland/i, icon: libraryIcon(58), filename: 'garland.jpg' },
  { re: /flower|floral|garden|rose|petal/i, icon: libraryIcon(10), filename: 'flower.jpg' },
  { re: /sign|board|bord|boared/i, icon: libraryIcon(1), filename: 'signage.jpg' },
  { re: /frame|arch/i, icon: libraryIcon(32), filename: 'panel.jpg' },
  { re: /gate|entrance/i, icon: libraryIcon(8), filename: 'entrance.jpg' },
  { re: /mandap|stage|pandal|theme/i, icon: libraryIcon(45), filename: 'stage.jpg' },
  { re: /vinay+a?g?a?r|ganesha|pillaiyar|statue|idol/i, icon: libraryIcon(41), filename: 'statue.jpg' },
];

function drawBadgeFrame(doc: PDFKit.PDFDocument, x: number, y: number, size: number) {
  doc.save();
  doc.circle(x + size / 2, y + size / 2, size / 2).fill('#FFFFFF');
  doc.circle(x + size / 2, y + size / 2, size / 2).lineWidth(0.5).strokeColor('#000000').strokeOpacity(0.15).stroke();
  doc.restore();
}

export function matchServiceIcon(text: string, mode: IconStyle = 'abstract'): IconDrawFn {
  const t = String(text || '');
  for (const { re, icon, filename } of KEYWORD_TABLE) {
    if (re.test(t)) {
      return (doc, x, y, size, color, accentColor) => {
        drawBadgeFrame(doc, x, y, size);

        if (mode === 'image' && filename) {
          const fullPath = resolveServiceIconPath(filename);
          if (fullPath) {
            doc.save();
            const imgSize = size * 0.82;
            const offset = (size - imgSize) / 2;
            doc.circle(x + size / 2, y + size / 2, size / 2).clip();
            doc.image(fullPath, x + offset, y + offset, { width: imgSize, height: imgSize });
            doc.restore();
            return;
          }
        }

        // Abstract vector icon centered inside the badge using the active theme accents
        const inset = size * 0.1;
        icon(doc, x + inset, y + inset, size - inset * 2, color, accentColor);
      };
    }
  }
  return (doc, x, y, size, color) => {
    drawBadgeFrame(doc, x, y, size);
    const inset = size * 0.14;
    drawGenericSparkleIcon(doc, x + inset, y + inset, size - inset * 2, color);
  };
}
