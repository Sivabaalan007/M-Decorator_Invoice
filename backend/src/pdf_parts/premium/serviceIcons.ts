// Hand-drawn vector service icons for the premium line-item table, in the same
// 24x24-viewBox / stroke-based style as the existing icons in pdf_parts/utils.ts
// (drawCalendarIcon, drawWatchIcon, etc). No binary image assets required.

import fs from 'fs';

export type IconDrawFn = (doc: PDFKit.PDFDocument, x: number, y: number, size: number, color: string) => void;

function scaler(x: number, y: number, size: number) {
  const s = size / 24;
  return {
    s,
    X: (px: number) => x + px * s,
    Y: (py: number) => y + py * s,
  };
}

export function drawFlowerIcon(doc: PDFKit.PDFDocument, x: number, y: number, size: number, color: string) {
  const { X, Y, s } = scaler(x, y, size);
  const lw = Math.max(1, Math.floor(size / 12));
  doc.save();
  doc.lineWidth(lw).strokeColor(color).lineCap('round').lineJoin('round');
  const petals: Array<[number, number]> = [
    [12, 6],
    [17, 9.5],
    [15, 15.5],
    [9, 15.5],
    [7, 9.5],
  ];
  for (const [px, py] of petals) {
    doc
      .circle(X(px), Y(py), 3.2 * s)
      .stroke();
  }
  doc.circle(X(12), Y(11), 2 * s).stroke();
  doc.moveTo(X(12), Y(15.5)).lineTo(X(12), Y(21)).stroke();
  doc.restore();
}

export function drawGarlandIcon(doc: PDFKit.PDFDocument, x: number, y: number, size: number, color: string) {
  const { X, Y, s } = scaler(x, y, size);
  const lw = Math.max(1, Math.floor(size / 12));
  doc.save();
  doc.lineWidth(lw).strokeColor(color).lineCap('round').lineJoin('round');
  doc.moveTo(X(2), Y(6)).quadraticCurveTo(X(12), Y(16), X(22), Y(6)).stroke();
  const loops = [6, 10.5, 15, 19];
  for (const cx of loops) {
    doc.circle(X(cx), Y(cx === 6 || cx === 19 ? 8 : 12.5), 2 * s).stroke();
  }
  doc.restore();
}

export function drawStageIcon(doc: PDFKit.PDFDocument, x: number, y: number, size: number, color: string) {
  const { X, Y } = scaler(x, y, size);
  const lw = Math.max(1, Math.floor(size / 12));
  doc.save();
  doc.lineWidth(lw).strokeColor(color).lineCap('round').lineJoin('round');
  // Platform
  doc.moveTo(X(3), Y(19)).lineTo(X(21), Y(19)).stroke();
  doc.moveTo(X(4), Y(19)).lineTo(X(4), Y(15)).stroke();
  doc.moveTo(X(20), Y(19)).lineTo(X(20), Y(15)).stroke();
  doc.moveTo(X(4), Y(15)).lineTo(X(20), Y(15)).stroke();
  // Pillars
  doc.moveTo(X(7), Y(15)).lineTo(X(7), Y(6)).stroke();
  doc.moveTo(X(17), Y(15)).lineTo(X(17), Y(6)).stroke();
  // Roof (mandap-style triangular canopy)
  doc.moveTo(X(5.5), Y(6)).lineTo(X(12), Y(2)).lineTo(X(18.5), Y(6)).stroke();
  doc.restore();
}

export function drawEntranceGateIcon(doc: PDFKit.PDFDocument, x: number, y: number, size: number, color: string) {
  const { X, Y } = scaler(x, y, size);
  const lw = Math.max(1, Math.floor(size / 12));
  doc.save();
  doc.lineWidth(lw).strokeColor(color).lineCap('round').lineJoin('round');
  doc.moveTo(X(4), Y(21)).lineTo(X(4), Y(8)).stroke();
  doc.moveTo(X(20), Y(21)).lineTo(X(20), Y(8)).stroke();
  doc.moveTo(X(3), Y(8)).bezierCurveTo(X(3), Y(3), X(21), Y(3), X(21), Y(8)).stroke();
  doc.moveTo(X(4), Y(21)).lineTo(X(2), Y(21)).stroke();
  doc.moveTo(X(20), Y(21)).lineTo(X(22), Y(21)).stroke();
  doc.restore();
}

export function drawLightingIcon(doc: PDFKit.PDFDocument, x: number, y: number, size: number, color: string) {
  const { X, Y, s } = scaler(x, y, size);
  const lw = Math.max(1, Math.floor(size / 12));
  doc.save();
  doc.lineWidth(lw).strokeColor(color).lineCap('round').lineJoin('round');
  doc.moveTo(X(2), Y(4)).lineTo(X(22), Y(4)).stroke();
  const bulbs = [6, 12, 18];
  for (const bx of bulbs) {
    doc.moveTo(X(bx), Y(4)).lineTo(X(bx), Y(8)).stroke();
    doc.circle(X(bx), Y(10.5), 2.2 * s).stroke();
  }
  doc.restore();
}

export function drawBackdropIcon(doc: PDFKit.PDFDocument, x: number, y: number, size: number, color: string) {
  const { X, Y } = scaler(x, y, size);
  const lw = Math.max(1, Math.floor(size / 12));
  doc.save();
  doc.lineWidth(lw).strokeColor(color).lineCap('round').lineJoin('round');
  doc.moveTo(X(3), Y(3)).lineTo(X(21), Y(3)).stroke();
  doc.moveTo(X(3), Y(3));
  doc.bezierCurveTo(X(5), Y(12), X(6), Y(16), X(5), Y(21));
  doc.moveTo(X(11), Y(3));
  doc.bezierCurveTo(X(13), Y(12), X(14), Y(16), X(13), Y(21));
  doc.moveTo(X(19), Y(3));
  doc.bezierCurveTo(X(21), Y(12), X(21), Y(16), X(20), Y(21));
  doc.stroke();
  doc.restore();
}

export function drawSeatingIcon(doc: PDFKit.PDFDocument, x: number, y: number, size: number, color: string) {
  const { X, Y, s } = scaler(x, y, size);
  const lw = Math.max(1, Math.floor(size / 12));
  doc.save();
  doc.lineWidth(lw).strokeColor(color).lineCap('round').lineJoin('round');
  doc.roundedRect(X(4), Y(11), 16 * s, 6 * s, 1.5 * s).stroke();
  doc.moveTo(X(5), Y(11)).lineTo(X(5), Y(4)).stroke();
  doc.moveTo(X(19), Y(11)).lineTo(X(19), Y(4)).stroke();
  doc.moveTo(X(5), Y(17)).lineTo(X(5), Y(21)).stroke();
  doc.moveTo(X(19), Y(17)).lineTo(X(19), Y(21)).stroke();
  doc.restore();
}

export function drawPhotographyIcon(doc: PDFKit.PDFDocument, x: number, y: number, size: number, color: string) {
  const { X, Y, s } = scaler(x, y, size);
  const lw = Math.max(1, Math.floor(size / 12));
  doc.save();
  doc.lineWidth(lw).strokeColor(color).lineCap('round').lineJoin('round');
  doc.roundedRect(X(2), Y(7), 20 * s, 13 * s, 2 * s).stroke();
  doc.moveTo(X(8), Y(7)).lineTo(X(9.5), Y(4)).lineTo(X(14.5), Y(4)).lineTo(X(16), Y(7)).stroke();
  doc.circle(X(12), Y(14), 4 * s).stroke();
  doc.restore();
}

export function drawCarIcon(doc: PDFKit.PDFDocument, x: number, y: number, size: number, color: string) {
  const { X, Y, s } = scaler(x, y, size);
  const lw = Math.max(1, Math.floor(size / 12));
  doc.save();
  doc.lineWidth(lw).strokeColor(color).lineCap('round').lineJoin('round');
  doc.moveTo(X(3), Y(16)).lineTo(X(4.5), Y(9)).lineTo(X(19.5), Y(9)).lineTo(X(21), Y(16)).stroke();
  doc.moveTo(X(3), Y(16)).lineTo(X(21), Y(16)).stroke();
  doc.circle(X(7.5), Y(17.5), 1.8 * s).stroke();
  doc.circle(X(16.5), Y(17.5), 1.8 * s).stroke();
  doc.restore();
}

export function drawStatueIcon(doc: PDFKit.PDFDocument, x: number, y: number, size: number, color: string) {
  const { X, Y, s } = scaler(x, y, size);
  const lw = Math.max(1, Math.floor(size / 12));
  doc.save();
  doc.lineWidth(lw).strokeColor(color).lineCap('round').lineJoin('round');
  doc.circle(X(12), Y(6), 2.6 * s).stroke();
  doc.moveTo(X(8), Y(20)).lineTo(X(10), Y(9)).lineTo(X(14), Y(9)).lineTo(X(16), Y(20)).stroke();
  doc.moveTo(X(7), Y(20)).lineTo(X(17), Y(20)).stroke();
  doc.restore();
}

export function drawCateringIcon(doc: PDFKit.PDFDocument, x: number, y: number, size: number, color: string) {
  const { X, Y, s } = scaler(x, y, size);
  const lw = Math.max(1, Math.floor(size / 12));
  doc.save();
  doc.lineWidth(lw).strokeColor(color).lineCap('round').lineJoin('round');
  doc.circle(X(12), Y(13), 8 * s).stroke();
  doc.circle(X(12), Y(13), 3.5 * s).stroke();
  doc.moveTo(X(6), Y(3)).lineTo(X(7), Y(6)).stroke();
  doc.moveTo(X(12), Y(2)).lineTo(X(12), Y(5)).stroke();
  doc.moveTo(X(18), Y(3)).lineTo(X(17), Y(6)).stroke();
  doc.restore();
}

export function drawMusicIcon(doc: PDFKit.PDFDocument, x: number, y: number, size: number, color: string) {
  const { X, Y, s } = scaler(x, y, size);
  const lw = Math.max(1, Math.floor(size / 12));
  doc.save();
  doc.lineWidth(lw).strokeColor(color).lineCap('round').lineJoin('round');
  doc.moveTo(X(9), Y(18)).lineTo(X(9), Y(5)).lineTo(X(19), Y(3)).lineTo(X(19), Y(15)).stroke();
  doc.circle(X(7), Y(18), 2.2 * s).stroke();
  doc.circle(X(17), Y(15), 2.2 * s).stroke();
  doc.restore();
}

export function drawSignageIcon(doc: PDFKit.PDFDocument, x: number, y: number, size: number, color: string) {
  const { X, Y, s } = scaler(x, y, size);
  const lw = Math.max(1, Math.floor(size / 12));
  doc.save();
  doc.lineWidth(lw).strokeColor(color).lineCap('round').lineJoin('round');
  doc.roundedRect(X(3), Y(4), 18 * s, 11 * s, 1.5 * s).stroke();
  doc.moveTo(X(12), Y(15)).lineTo(X(12), Y(21)).stroke();
  doc.moveTo(X(8), Y(21)).lineTo(X(16), Y(21)).stroke();
  doc.moveTo(X(6.5), Y(9.5)).lineTo(X(17.5), Y(9.5)).stroke();
  doc.restore();
}

export function drawGenericSparkleIcon(doc: PDFKit.PDFDocument, x: number, y: number, size: number, color: string) {
  const { X, Y } = scaler(x, y, size);
  const lw = Math.max(1, Math.floor(size / 12));
  doc.save();
  doc.lineWidth(lw).strokeColor(color).lineCap('round').lineJoin('round');
  doc.moveTo(X(12), Y(2)).lineTo(X(12), Y(9)).stroke();
  doc.moveTo(X(12), Y(15)).lineTo(X(12), Y(22)).stroke();
  doc.moveTo(X(2), Y(12)).lineTo(X(9), Y(12)).stroke();
  doc.moveTo(X(15), Y(12)).lineTo(X(22), Y(12)).stroke();
  doc.restore();
}

export function drawPlantainTreeIcon(doc: PDFKit.PDFDocument, x: number, y: number, size: number, color: string) {
  const X = (val: number) => x + (val / 24) * size;
  const Y = (val: number) => y + (val / 24) * size;
  doc.save().lineWidth(1.2).strokeColor(color);
  
  // Trunk
  doc.moveTo(X(11), Y(22)).lineTo(X(11), Y(12)).stroke();
  doc.moveTo(X(13), Y(22)).lineTo(X(13), Y(12)).stroke();
  
  // Leaves
  doc.moveTo(X(12), Y(12)).quadraticCurveTo(X(4), Y(4), X(2), Y(14)).quadraticCurveTo(X(8), Y(13), X(12), Y(12)).stroke();
  doc.moveTo(X(12), Y(12)).quadraticCurveTo(X(20), Y(4), X(22), Y(14)).quadraticCurveTo(X(16), Y(13), X(12), Y(12)).stroke();
  doc.moveTo(X(12), Y(14)).quadraticCurveTo(X(2), Y(8), X(4), Y(18)).quadraticCurveTo(X(10), Y(17), X(12), Y(14)).stroke();
  doc.moveTo(X(12), Y(14)).quadraticCurveTo(X(22), Y(8), X(20), Y(18)).quadraticCurveTo(X(14), Y(17), X(12), Y(14)).stroke();

  doc.restore();
}

export function drawPerumalIcon(doc: PDFKit.PDFDocument, x: number, y: number, size: number, color: string) {
  const X = (val: number) => x + (val / 24) * size;
  const Y = (val: number) => y + (val / 24) * size;
  doc.save().lineWidth(1.5).strokeColor(color);
  
  // Namam (U shape)
  doc.moveTo(X(7), Y(6)).quadraticCurveTo(X(7), Y(17), X(12), Y(17)).quadraticCurveTo(X(17), Y(17), X(17), Y(6)).stroke();
  
  // Center line (Thiruman)
  doc.moveTo(X(12), Y(7)).lineTo(X(12), Y(15)).stroke();
  
  // Base of Namam
  doc.moveTo(X(10), Y(17)).lineTo(X(14), Y(17)).lineTo(X(12), Y(20)).closePath().stroke();

  doc.restore();
}

export function drawPotIcon(doc: PDFKit.PDFDocument, x: number, y: number, size: number, color: string) {
  const X = (val: number) => x + (val / 24) * size;
  const Y = (val: number) => y + (val / 24) * size;
  doc.save().lineWidth(1.5).strokeColor(color);
  
  // The pot
  doc.moveTo(X(8), Y(20)).lineTo(X(16), Y(20)).lineTo(X(18), Y(12)).lineTo(X(6), Y(12)).closePath().stroke();
  doc.moveTo(X(5), Y(12)).lineTo(X(19), Y(12)).stroke();
  
  // A plant/flower growing out of it
  doc.moveTo(X(12), Y(12)).lineTo(X(12), Y(6)).stroke(); // Stem
  doc.circle(X(12), Y(5), 2).stroke();
  doc.circle(X(12), Y(2), 1).stroke();
  doc.circle(X(9), Y(5), 1).stroke();
  doc.circle(X(15), Y(5), 1).stroke();

  doc.restore();
}

export function drawBouquetIcon(doc: PDFKit.PDFDocument, x: number, y: number, size: number, color: string) {
  const X = (val: number) => x + (val / 24) * size;
  const Y = (val: number) => y + (val / 24) * size;
  doc.save().lineWidth(1.2).strokeColor(color);
  
  // Wrapping paper (cone)
  doc.moveTo(X(12), Y(22)).lineTo(X(6), Y(12)).lineTo(X(18), Y(12)).closePath().stroke();
  // Ribbon
  doc.moveTo(X(9), Y(17)).lineTo(X(15), Y(17)).stroke();
  
  // Flowers bursting out the top
  doc.circle(X(9), Y(10), 2).stroke();
  doc.circle(X(15), Y(10), 2).stroke();
  doc.circle(X(12), Y(7), 2.5).stroke();

  doc.restore();
}

// Ordered keyword -> icon table. First match wins; falls back to the generic
// sparkle so no line item ever renders without an icon.
const KEYWORD_TABLE: Array<{ re: RegExp; icon: IconDrawFn; filename?: string }> = [
  // 1. Deities
  { re: /perum+al|thayar|vishnu|namam/i, icon: drawPerumalIcon },
  { re: /vinay+a?g?a?r|ganesha|pillaiyar|statue|idol/i, icon: drawStatueIcon, filename: 'icon_statue_1784441857972.jpg' },

  // 2. Ultra-Specific Combos (Arch-like flowers)
  { re: /stage flower garden|entrance flower/i, icon: drawFlowerIcon, filename: 'icon_flower_1784441739471.jpg' },

  // 3. Backgrounds / Cloth / Floor / Catering (Move cloth UP so "Garden Cloth" matches Cloth, not garden!)
  { re: /mat|carpet|floor/i, icon: drawSeatingIcon, filename: 'icon_seating_1784441819847.jpg' },
  { re: /backdrop|cloth|drape|scallop|hanging|staircase/i, icon: drawBackdropIcon, filename: 'icon_backdrop_1784441807114.jpg' },
  { re: /catering|food|menu|dinner|lunch/i, icon: drawCateringIcon, filename: 'icon_catering_1784441871572.jpg' },

  // 4. Specific Objects
  { re: /pot|vas/i, icon: drawPotIcon },
  { re: /b[o]+u?q[u]+e?t/i, icon: drawBouquetIcon },
  { re: /plant+a?i?n|plann\s*tain|tree|vaz+h+a?i?m?a?r?a?m|maram/i, icon: drawPlantainTreeIcon },
  { re: /sign|board|bord|boared|welcome/i, icon: drawSignageIcon, filename: 'icon_signage_1784441897118.jpg' },
  { re: /\bcar\b|vehicle/i, icon: drawCarIcon, filename: 'icon_car_1784441844687.jpg' },
  { re: /selfie|photo|camera/i, icon: drawPhotographyIcon, filename: 'icon_photography_1784441832967.jpg' },
  { re: /music|dj|sound|orchestra/i, icon: drawMusicIcon, filename: 'icon_music_1784441884784.jpg' },
  { re: /sofa|seating|chair/i, icon: drawSeatingIcon, filename: 'icon_seating_1784441819847.jpg' },

  // 5. Decorations (Garlands and specific flowers before generic)
  { re: /m[a]+l[a]+i|garland|veni|kai\s*sendu|mozham/i, icon: drawGarlandIcon, filename: 'icon_garland_1784441753492.jpg' },
  { re: /flower|floral|garden|rose|petal|pooja|leaf/i, icon: drawFlowerIcon }, // Vector only, since the image was a massive arch!

  // 6. Props & Lights
  { re: /light|led|chandelier/i, icon: drawLightingIcon, filename: 'icon_light_1784441793728.jpg' },
  { re: /prop|parrot|lotus|bird/i, icon: drawGenericSparkleIcon },

  // 7. Broad Structures/Locations (Lowest priority)
  { re: /gate|entrance|mugap+u|muhap+u/i, icon: drawEntranceGateIcon, filename: 'icon_entrance_1784441780744.jpg' },
  { re: /mandap|stage|panel|pandal|pillar/i, icon: drawStageIcon, filename: 'icon_stage_1784441766861.jpg' },
];

export function matchServiceIcon(text: string): IconDrawFn {
  const t = String(text || '');
  for (const { re, icon, filename } of KEYWORD_TABLE) {
    if (re.test(t)) {
      return (doc, x, y, size, color) => {
        // Uniform circular badge styling for ALL icons (images AND SVGs)
        doc.save();
        doc.circle(x + size / 2, y + size / 2, size / 2).fill('#FFFFFF');
        doc.circle(x + size / 2, y + size / 2, size / 2).lineWidth(0.5).strokeColor('#000000').strokeOpacity(0.15).stroke();
        doc.restore();

        if (filename) {
          const fullPath = `C:/Users/Sivay/.gemini/antigravity-cli/brain/1e3d05e7-349c-460e-806a-9ce716cd6d76/${filename}`;
          if (fs.existsSync(fullPath)) {
            doc.save();
            const imgSize = size * 0.707;
            const offset = (size - imgSize) / 2;
            doc.circle(x + size / 2, y + size / 2, size / 2).clip();
            doc.image(fullPath, x + offset, y + offset, { width: imgSize, height: imgSize });
            doc.restore();
            return;
          }
        }
        
        // Draw the vector fallback centered inside the badge
        icon(doc, x, y, size, color);
      };
    }
  }
  return drawGenericSparkleIcon;
}
