// Bespoke 66-icon vector library (64x64 viewBox) extracted from m_decorater_icon_library_66_icons.html
// Rendered directly onto PDFKit documents via a lightweight SVG-subset AST walker.

export interface SvgStyle {
  fill: string;
  fillOpacity: number;
  stroke: string;
  strokeWidth: number;
  strokeLinecap: 'butt' | 'round' | 'square';
  strokeLinejoin: 'miter' | 'round' | 'bevel';
}

type SvgNode =
  | { kind: 'g'; style: Partial<SvgStyle>; children: SvgNode[] }
  | { kind: 'path'; style: Partial<SvgStyle>; d: string }
  | { kind: 'rect'; style: Partial<SvgStyle>; x: number; y: number; width: number; height: number; rx: number }
  | { kind: 'circle'; style: Partial<SvgStyle>; cx: number; cy: number; r: number }
  | { kind: 'ellipse'; style: Partial<SvgStyle>; cx: number; cy: number; rx: number; ry: number }
  | { kind: 'polygon'; style: Partial<SvgStyle>; points: Array<[number, number]> };

const DEFAULT_STYLE: SvgStyle = {
  fill: 'none',
  fillOpacity: 1,
  stroke: 'none',
  strokeWidth: 2,
  strokeLinecap: 'butt',
  strokeLinejoin: 'miter',
};

function parseAttrs(attrStr: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /([a-zA-Z-]+)\s*=\s*"([^"]*)"/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(attrStr)) !== null) {
    attrs[m[1]] = m[2];
  }
  return attrs;
}

function extractStyle(attrs: Record<string, string>): Partial<SvgStyle> {
  const style: Partial<SvgStyle> = {};
  if (attrs.fill !== undefined) style.fill = attrs.fill;
  if (attrs['fill-opacity'] !== undefined) {
    const v = parseFloat(attrs['fill-opacity']);
    if (!Number.isNaN(v)) style.fillOpacity = v;
  }
  if (attrs.stroke !== undefined) style.stroke = attrs.stroke;
  if (attrs['stroke-width'] !== undefined) {
    const v = parseFloat(attrs['stroke-width']);
    if (!Number.isNaN(v)) style.strokeWidth = v;
  }
  if (attrs['stroke-linecap'] === 'round' || attrs['stroke-linecap'] === 'square' || attrs['stroke-linecap'] === 'butt') {
    style.strokeLinecap = attrs['stroke-linecap'];
  }
  if (attrs['stroke-linejoin'] === 'round' || attrs['stroke-linejoin'] === 'bevel' || attrs['stroke-linejoin'] === 'miter') {
    style.strokeLinejoin = attrs['stroke-linejoin'];
  }
  return style;
}

function parsePoints(raw: string): Array<[number, number]> {
  const nums = raw
    .trim()
    .split(/[\s,]+/)
    .map(Number)
    .filter((n) => !Number.isNaN(n));
  const pts: Array<[number, number]> = [];
  for (let i = 0; i + 1 < nums.length; i += 2) {
    pts.push([nums[i], nums[i + 1]]);
  }
  return pts;
}

function parseSvgNodes(svg: string): SvgNode[] {
  const rootChildren: SvgNode[] = [];
  const stack: SvgNode[][] = [rootChildren];
  const tagRe = /<(\/?)([a-zA-Z0-9]+)([^>]*?)(\/?)>/g;
  let m: RegExpExecArray | null;

  while ((m = tagRe.exec(svg)) !== null) {
    const isClose = m[1] === '/';
    const tag = m[2];
    const attrStr = m[3];
    const isSelfClose = m[4] === '/';

    if (tag === 'svg') continue;
    if (isClose) {
      if (tag === 'g' && stack.length > 1) stack.pop();
      continue;
    }

    const attrs = parseAttrs(attrStr);
    const style = extractStyle(attrs);
    const parent = stack[stack.length - 1];

    if (tag === 'g') {
      const groupNode: SvgNode = { kind: 'g', style, children: [] };
      parent.push(groupNode);
      if (!isSelfClose) stack.push(groupNode.children);
    } else if (tag === 'path' && attrs.d) {
      parent.push({ kind: 'path', style, d: attrs.d });
    } else if (tag === 'rect') {
      parent.push({
        kind: 'rect',
        style,
        x: parseFloat(attrs.x || '0') || 0,
        y: parseFloat(attrs.y || '0') || 0,
        width: parseFloat(attrs.width || '0') || 0,
        height: parseFloat(attrs.height || '0') || 0,
        rx: parseFloat(attrs.rx || '0') || 0,
      });
    } else if (tag === 'circle') {
      parent.push({
        kind: 'circle',
        style,
        cx: parseFloat(attrs.cx || '0') || 0,
        cy: parseFloat(attrs.cy || '0') || 0,
        r: parseFloat(attrs.r || '0') || 0,
      });
    } else if (tag === 'ellipse') {
      parent.push({
        kind: 'ellipse',
        style,
        cx: parseFloat(attrs.cx || '0') || 0,
        cy: parseFloat(attrs.cy || '0') || 0,
        rx: parseFloat(attrs.rx || '0') || 0,
        ry: parseFloat(attrs.ry || '0') || 0,
      });
    } else if (tag === 'polygon' && attrs.points) {
      parent.push({ kind: 'polygon', style, points: parsePoints(attrs.points) });
    }
  }

  return rootChildren;
}

function resolveColorToken(token: string, primaryColor: string, accentColor: string): string {
  if (token === '__G__') return primaryColor;
  if (token === '__C__') return accentColor;
  return token;
}

function renderNodes(
  doc: PDFKit.PDFDocument,
  nodes: SvgNode[],
  parentStyle: SvgStyle,
  primaryColor: string,
  accentColor: string,
  strokeScale: number
) {
  for (const node of nodes) {
    const style: SvgStyle = { ...parentStyle, ...node.style };
    if (node.kind === 'g') {
      renderNodes(doc, node.children, style, primaryColor, accentColor, strokeScale);
      continue;
    }

    const hasFill = style.fill !== 'none';
    const hasStroke = style.stroke !== 'none';
    if (!hasFill && !hasStroke) continue;

    doc.save();
    if (node.kind === 'path') {
      doc.path(node.d);
    } else if (node.kind === 'rect') {
      if (node.rx > 0) doc.roundedRect(node.x, node.y, node.width, node.height, node.rx);
      else doc.rect(node.x, node.y, node.width, node.height);
    } else if (node.kind === 'circle') {
      doc.circle(node.cx, node.cy, node.r);
    } else if (node.kind === 'ellipse') {
      doc.ellipse(node.cx, node.cy, node.rx, node.ry);
    } else if (node.kind === 'polygon' && node.points.length >= 2) {
      doc.polygon(...node.points);
    }

    if (hasFill) {
      doc.fillColor(resolveColorToken(style.fill, primaryColor, accentColor)).fillOpacity(style.fillOpacity);
    }
    if (hasStroke) {
      doc
        .strokeColor(resolveColorToken(style.stroke, primaryColor, accentColor))
        .strokeOpacity(1)
        .lineWidth(style.strokeWidth * strokeScale)
        .lineCap(style.strokeLinecap)
        .lineJoin(style.strokeLinejoin);
    }

    if (hasFill && hasStroke) doc.fillAndStroke();
    else if (hasFill) doc.fill();
    else doc.stroke();
    doc.restore();
  }
}

export const ICON_SVG_66: Record<number, string> = {
  1: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="14" y="12" width="36" height="28" rx="4"/><path d="M22 40l-4 14M42 40l4 14M32 40v12"/><path d="M22 28h20M25 33h14"/></g><path d="M32 23.5c-2.5-2-5-4-5-6.2a2.8 2.8 0 0 1 5-1.7 2.8 2.8 0 0 1 5 1.7c0 2.2-2.5 4.2-5 6.2Z" stroke="__C__" stroke-width="2" fill="__C__" fill-opacity="0.18" stroke-linecap="round" stroke-linejoin="round"/></svg>', // Entrance: Bride\'s Board
  2: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="14" y="12" width="36" height="28" rx="4"/><path d="M22 40l-4 14M42 40l4 14M20 33h24"/><circle cx="27" cy="21" r="2.5"/><circle cx="37" cy="21" r="2.5"/><path d="M22 28a5 5 0 0 1 10 0M32 28a5 5 0 0 1 10 0"/></g><circle cx="46" cy="14" r="3" fill="__C__" fill-opacity="0.2" stroke="__C__" stroke-width="2"/><path d="M44 10l4 8M42 16l8-4" stroke="__C__" stroke-width="1.8" stroke-linecap="round"/></svg>', // Entrance: Parents\' Board
  3: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 52V26a14 14 0 0 1 28 0v26"/><path d="M14 52h36"/><path d="M25 28h14M24 34h16M27 40h10"/></g><g stroke="__C__" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="20" cy="18" r="3" fill="__C__" fill-opacity="0.2"/><circle cx="15" cy="23" r="2.2"/><circle cx="25" cy="14" r="2.2"/><circle cx="45" cy="44" r="3" fill="__C__" fill-opacity="0.2"/><circle cx="49" cy="39" r="2"/></g></svg>', // Entrance: Modern Type Board — with Flower Decoration
  4: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M32 54V26"/><path d="M24 54h16"/><path d="M32 28c-8-10-18-8-22-2 6 3 14 4 22 2Z"/><path d="M32 28c8-10 18-8 22-2-6 3-14 4-22 2Z"/><path d="M32 23c-4-9-11-12-16-10 4 5 9 9 16 10Z"/><path d="M32 23c4-9 11-12 16-10-4 5-9 9-16 10Z"/><path d="M32 20c0-6 0-9 0-11"/></g><path d="M32 30c3 3 4 7 2 10-2-2-3-6-2-10Z" fill="__C__" fill-opacity="0.25" stroke="__C__" stroke-width="2" stroke-linejoin="round"/></svg>', // Entrance: Plantain Tree
  5: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 54V22M18 54V24M46 54V24M52 54V22"/><path d="M8 22h48M10 16c10-6 34-6 44 0"/><path d="M18 32a14 14 0 0 1 28 0"/><path d="M10 54h10M44 54h10"/></g><g stroke="__C__" stroke-width="2" stroke-linecap="round"><path d="M18 22c4 5 10 5 14 0 4 5 10 5 14 0"/><circle cx="32" cy="12" r="2.2" fill="__C__"/></g></svg>', // Entrance: Entrance Mugappu Pandal (22ft) — First Gate
  6: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 54V20M16 54V20M48 54V20M54 54V20"/><path d="M8 20h48M12 14h40"/><path d="M22 14l10-6 10 6"/><path d="M22 54V34a10 10 0 0 1 20 0v20"/><path d="M8 54h10M46 54h10"/></g><g stroke="__C__" stroke-width="2" stroke-linecap="round"><path d="M16 25c5 4 11 4 16 0 5 4 11 4 16 0"/><circle cx="32" cy="28" r="2" fill="__C__"/></g></svg>', // Entrance: Entrance Mugappu Pandal (22ft) — Second Gate
  7: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M26 16l6-6 6 6"/><circle cx="32" cy="24" r="7"/><path d="M25 22c-5 0-7 4-5 8s5 2 5 0M39 22c5 0 7 4 5 8s-5 2-5 0"/><path d="M32 27c0 5 3 7 6 6"/><path d="M21 50c0-8 5-14 11-14s11 6 11 14H21Z"/><path d="M17 54h30"/></g><path d="M23 35c3 6 15 6 18 0" stroke="__C__" stroke-width="2.4" stroke-linecap="round"/><circle cx="32" cy="41" r="2" fill="__C__"/></svg>', // Entrance: Entrance Vinayagar — with Garland
  8: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 54V14h36v40"/><path d="M22 54V22h20v32"/><path d="M14 14c4 10 8 14 8 24M50 14c-4 10-8 14-8 24"/><path d="M10 54h44"/></g><g stroke="__C__" stroke-width="2" stroke-linecap="round"><path d="M22 22c3 4 7 4 10 0 3 4 7 4 10 0"/><circle cx="14" cy="14" r="2.2" fill="__C__"/><circle cx="50" cy="14" r="2.2" fill="__C__"/></g></svg>', // Entrance: Main Entrance Decoration
  9: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="10" y="14" width="44" height="36" rx="2"/><path d="M18 14v36M26 14v36M38 14v36M46 14v36"/><path d="M8 50h48"/></g><g stroke="__C__" stroke-width="2" stroke-linecap="round"><path d="M14 20c6 8 12 8 18 0 6 8 12 8 18 0"/><circle cx="32" cy="20" r="2.5" fill="__C__"/></g></svg>', // Reception: Reception Backdrop — Original + Artificial
  10: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 48h48M12 48v-8c4-6 10-6 14 0v8M26 48V36c4-6 8-6 12 0v12M38 48v-8c4-6 10-6 14 0v8"/></g><g stroke="__C__" stroke-width="2" stroke-linecap="round"><circle cx="16" cy="34" r="3" fill="__C__" fill-opacity="0.2"/><circle cx="32" cy="28" r="3.5" fill="__C__" fill-opacity="0.2"/><circle cx="48" cy="34" r="3" fill="__C__" fill-opacity="0.2"/><circle cx="24" cy="32" r="2"/><circle cx="40" cy="32" r="2"/></g></svg>', // Reception: Stage Flower Garden (22ft) — Original
  11: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 52V20M32 52V14M46 52V22"/><path d="M14 52h8M28 52h8M42 52h8"/></g><g stroke="__C__" stroke-width="2" stroke-linecap="round"><path d="M18 16v-4M13 18l-2-2M23 18l2-2"/><path d="M32 10V6M27 12l-2-2M37 12l2-2"/><path d="M46 18v-4M41 20l-2-2M51 20l2-2"/></g></svg>', // Reception: Stick Lights
  12: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round"><path d="M10 14h44"/><path d="M18 14v28M32 14v36M46 14v26"/></g><g stroke="__C__" stroke-width="2" fill="__C__" fill-opacity="0.2"><circle cx="18" cy="24" r="2.8"/><circle cx="18" cy="36" r="2.8"/><circle cx="32" cy="26" r="3"/><circle cx="32" cy="40" r="3"/><circle cx="32" cy="50" r="2.5"/><circle cx="46" cy="24" r="2.8"/><circle cx="46" cy="36" r="2.8"/></g></svg>', // Reception: Hanging Flowers — Artificial
  13: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="16,22 48,22 54,46 10,46"/><path d="M14 28h36M12 40h40"/></g><rect x="24" y="31" width="16" height="6" rx="2" stroke="__C__" stroke-width="2" fill="__C__" fill-opacity="0.15"/></svg>', // Reception: Selfie Booth Floor Mat
  14: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="14" y="32" width="12" height="20" rx="1"/><rect x="38" y="38" width="12" height="14" rx="1"/><path d="M10 52h44"/><path d="M16 32c0-5 8-5 8 0"/></g><g stroke="__C__" stroke-width="2" stroke-linecap="round"><circle cx="20" cy="22" r="3" fill="__C__" fill-opacity="0.2"/><circle cx="44" cy="31" r="3" fill="__C__" fill-opacity="0.2"/><path d="M44 34v4"/></g></svg>', // Reception: Stage Props
  15: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 42c6 0 12-4 14-12 2-6 8-10 14-8l4 3-4 2c-2 8-8 15-18 15H16Z"/><path d="M22 42l-6 8M26 42l-2 8M14 50h20"/></g><path d="M24 31c4-4 10-4 14 0" stroke="__C__" stroke-width="2.2" stroke-linecap="round"/><circle cx="41" cy="25" r="1.5" fill="__C__"/></svg>', // Reception: Reception Stage LED Bird Props
  16: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M32 52V20"/><path d="M32 42c-12 0-18-8-18-18 10 0 18 8 18 18Z"/><path d="M32 36c12 0 18-8 18-18-10 0-18 8-18 18Z"/><path d="M32 24c-6-6-6-12 0-16 6 4 6 10 0 16Z"/></g><circle cx="24" cy="44" r="3" fill="__C__" fill-opacity="0.25" stroke="__C__" stroke-width="2"/><circle cx="40" cy="44" r="2.5" stroke="__C__" stroke-width="2"/></svg>', // Reception: Reception Stage Green Leaf Decoration
  17: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 12h40"/><path d="M14 12c0 14 4 22 4 38M24 12c0 14-2 22-2 38"/><path d="M50 12c0 14-4 22-4 38M40 12c0 14 2 22 2 38"/><path d="M32 12v38"/></g><path d="M14 32h10M40 32h10" stroke="__C__" stroke-width="2.4" stroke-linecap="round"/></svg>', // Reception: Reception Backdrop Cloth
  18: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="24,14 40,14 50,50 14,50"/><path d="M22 26h20M18 38h28"/></g><path d="M26 14l-8 36M38 14l8 36" stroke="__C__" stroke-width="2" stroke-linecap="round"/></svg>', // Reception: Reception Floor Mat (60ft)
  19: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 16h48"/><path d="M8 16c6 12 18 12 24 0 6 12 18 12 24 0"/><path d="M8 22c6 18 18 18 24 0 6 18 18 18 24 0"/></g><g fill="__C__"><circle cx="8" cy="16" r="2.5"/><circle cx="32" cy="16" r="2.5"/><circle cx="56" cy="16" r="2.5"/></g></svg>', // Reception: Reception Hall Cloth Hanging Scallop (90ft) — Double
  20: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="12" y="18" width="40" height="28" rx="3"/><rect x="18" y="24" width="28" height="16" rx="1"/></g><path d="M28 32l4-4 4 4-4 4-4-4Z" fill="__C__" fill-opacity="0.25" stroke="__C__" stroke-width="2" stroke-linejoin="round"/></svg>', // Reception: Reception Stage Floor Mat (18×20ft)
  21: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 32v-8a8 8 0 0 1 8-8h20a8 8 0 0 1 8 8v8"/><path d="M10 32h44a2 2 0 0 1 2 2v10H8V34a2 2 0 0 1 2-2Z"/><path d="M14 44v6M50 44v6"/></g><rect x="20" y="25" width="8" height="7" rx="2" stroke="__C__" stroke-width="2" fill="__C__" fill-opacity="0.2"/><rect x="36" y="25" width="8" height="7" rx="2" stroke="__C__" stroke-width="2" fill="__C__" fill-opacity="0.2"/></svg>', // Reception: Bride\'s Sofa
  22: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 50h10V40h10V30h10V20h10"/><path d="M12 36L48 12"/></g><path d="M16 33c4 5 8 3 10-2 4 5 8 3 10-2 4 5 8 3 10-2" stroke="__C__" stroke-width="2" stroke-linecap="round"/><circle cx="26" cy="27" r="2" fill="__C__"/><circle cx="36" cy="21" r="2" fill="__C__"/></svg>', // Reception: Staircase Cloth Decoration
  23: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M24 30l8 22 8-22"/><path d="M26 38h12"/><path d="M20 26c-4-4-2-10 4-10M44 26c4-4 2-10-4-10"/></g><g stroke="__C__" stroke-width="2" fill="__C__" fill-opacity="0.2"><circle cx="32" cy="18" r="4.5"/><circle cx="23" cy="23" r="4"/><circle cx="41" cy="23" r="4"/><circle cx="32" cy="27" r="3.5"/></g></svg>', // Reception: Bouquet
  24: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 52V28a14 14 0 0 1 28 0v24"/><path d="M14 52h36"/></g><g stroke="__C__" stroke-width="2" fill="__C__" fill-opacity="0.2"><circle cx="18" cy="34" r="3"/><circle cx="21" cy="22" r="3"/><circle cx="32" cy="14" r="3.5"/><circle cx="43" cy="22" r="3"/><circle cx="46" cy="34" r="3"/></g></svg>', // Reception: Entrance Flower Decoration (10ft) — Original
  25: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 12h40"/><path d="M20 12v18M32 12v26M44 12v18"/><polygon points="20,30 24,36 20,42 16,36"/><polygon points="44,30 48,36 44,42 40,36"/></g><polygon points="32,38 37,45 32,52 27,45" stroke="__C__" stroke-width="2.2" fill="__C__" fill-opacity="0.2" stroke-linejoin="round"/></svg>', // Reception: Hanging Crystal Lights
  26: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="14" y="14" width="36" height="36" rx="4"/><rect x="20" y="20" width="24" height="20" rx="2"/><path d="M24 45h16"/></g><circle cx="32" cy="30" r="5" stroke="__C__" stroke-width="2.2"/><circle cx="40" cy="24" r="1.5" fill="__C__"/></svg>', // Reception: Selfie Booth
  27: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="10" y="38" width="44" height="12" rx="2"/><path d="M24 38V22M20 22h8"/><circle cx="24" cy="18" r="3"/></g><g stroke="__C__" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M38 28V16l10-2v12"/><circle cx="35" cy="28" r="3" fill="__C__" fill-opacity="0.2"/><circle cx="45" cy="26" r="3" fill="__C__" fill-opacity="0.2"/></g></svg>', // Reception: Music Stage (8×16)
  28: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 42h44v8H10z"/><path d="M26 28V14l14-3v14"/><circle cx="23" cy="28" r="3"/><circle cx="37" cy="25" r="3"/></g><g stroke="__C__" stroke-width="2" fill="__C__" fill-opacity="0.2"><circle cx="18" cy="42" r="3"/><circle cx="32" cy="42" r="3.5"/><circle cx="46" cy="42" r="3"/></g></svg>', // Reception: Music Stage Flower Decoration
  29: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="16,22 48,22 54,46 10,46"/><path d="M22 34v-4M27 36v-8M32 38v-12M37 36v-8M42 34v-4"/></g><path d="M14 42h36" stroke="__C__" stroke-width="2" stroke-linecap="round"/></svg>', // Reception: Music Stage Floor Mat
  30: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="14" y="14" width="36" height="36" rx="4"/><rect x="20" y="20" width="24" height="24" rx="2"/></g><g stroke="__C__" stroke-width="2" fill="__C__" fill-opacity="0.2"><circle cx="16" cy="16" r="4"/><circle cx="48" cy="16" r="3.5"/><circle cx="16" cy="48" r="3.5"/><circle cx="48" cy="48" r="4"/></g></svg>', // Reception: Selfie Booth Flower Decoration
  31: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="32" cy="26" r="12"/><circle cx="32" cy="26" r="7"/><path d="M32 38v16M24 54h16"/></g><g stroke="__C__" stroke-width="2" stroke-linecap="round"><path d="M32 8v3M14 26h3M47 26h3M19 13l2 2M45 13l-2 2"/></g></svg>', // Reception: Selfie Booth Lights
  32: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="14" y="14" width="36" height="36" rx="2"/><path d="M26 14v36M38 14v36M14 26h36M14 38h36"/></g><g fill="__C__"><circle cx="14" cy="14" r="2.8"/><circle cx="50" cy="14" r="2.8"/><circle cx="14" cy="50" r="2.8"/><circle cx="50" cy="50" r="2.8"/></g></svg>', // Reception: Square Panel
  33: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 50V14M52 50V14"/><path d="M12 16c12 10 28 10 40 0"/><path d="M12 24c12 10 28 10 40 0"/><path d="M8 50h48"/></g><circle cx="32" cy="24" r="3" fill="__C__" fill-opacity="0.25" stroke="__C__" stroke-width="2"/></svg>', // Reception: Garden Cloth (25ft)
  34: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 32c0-10 8-18 18-18s18 8 18 18-8 18-18 18H14"/><path d="M22 32c0-5.5 4.5-10 10-10s10 4.5 10 10-4.5 10-10 10"/></g><g fill="__C__"><circle cx="32" cy="14" r="2.5"/><circle cx="48" cy="24" r="2.5"/><circle cx="48" cy="40" r="2.5"/><circle cx="32" cy="50" r="2.5"/><circle cx="16" cy="24" r="2.5"/></g></svg>', // Reception: Mozham Flowers
  35: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="12" y="20" width="16" height="10" rx="4"/><rect x="34" y="20" width="16" height="10" rx="4"/><path d="M28 24h6M12 24l-2 26M50 24l2 26"/></g><path d="M32 45c-4-3.5-8-6.5-8-10a4.5 4.5 0 0 1 8-2.5 4.5 4.5 0 0 1 8 2.5c0 3.5-4 6.5-8 10Z" stroke="__C__" stroke-width="2" fill="__C__" fill-opacity="0.2"/></svg>', // Reception: Selfie Booth Props
  36: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 14c-6 10-6 26 10 34 16-8 16-24 10-34"/><path d="M26 14c-4 8-4 20 6 27 10-7 10-19 6-27"/></g><g stroke="__C__" stroke-width="2" fill="__C__" fill-opacity="0.22"><circle cx="32" cy="48" r="3.5"/><circle cx="19" cy="28" r="2.5"/><circle cx="45" cy="28" r="2.5"/></g></svg>', // Reception: Vinayagar Maalai
  37: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="32" cy="28" r="14"/><path d="M32 42v12M24 54h16"/></g><g stroke="__C__" stroke-width="2" fill="__C__" fill-opacity="0.2"><circle cx="32" cy="14" r="3.5"/><circle cx="20" cy="22" r="3"/><circle cx="44" cy="22" r="3"/><circle cx="22" cy="36" r="2.5"/><circle cx="42" cy="36" r="2.5"/></g></svg>', // Reception: Reception Welcome Entrance Flower
  38: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="22,34 42,34 38,52 26,52"/><path d="M19 34h26M32 34V22M32 28c-6 0-9-4-9-8M32 28c6 0 9-4 9-8"/></g><g stroke="__C__" stroke-width="2" fill="__C__" fill-opacity="0.25"><circle cx="32" cy="16" r="3.5"/><circle cx="23" cy="18" r="2.8"/><circle cx="41" cy="18" r="2.8"/></g></svg>', // Reception: Flower Pots
  39: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 34l5-12h26l5 12v12H14V34Z"/><path d="M16 46v4M48 46v4"/><circle cx="21" cy="39" r="2.5"/><circle cx="43" cy="39" r="2.5"/></g><path d="M20 26l12 8 12-8" stroke="__C__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="32" cy="34" r="3" fill="__C__"/></svg>', // Reception: Car Flower Decoration — Original Flowers
  40: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M32 10v14M16 26h32M22 26c0 8 4 12 10 12s10-4 10-12"/><path d="M16 26c0 12 7 18 16 18s16-6 16-18"/></g><g fill="__C__"><circle cx="16" cy="23" r="2.5"/><circle cx="24" cy="23" r="2.5"/><circle cx="40" cy="23" r="2.5"/><circle cx="48" cy="23" r="2.5"/><circle cx="32" cy="49" r="3"/></g></svg>', // Reception: Reception Chandelier Lights
  41: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M28 16l4-6 4 6"/><circle cx="32" cy="23" r="6"/><path d="M26 21c-4 0-5 4-4 7s4 1 4 0M38 21c4 0 5 4 4 7s-4 1-4 0"/><path d="M32 25c0 4 2 6 5 5"/><path d="M22 46c0-7 4-12 10-12s10 5 10 12H22Z"/><rect x="18" y="46" width="28" height="6" rx="1"/></g><circle cx="32" cy="20" r="1.5" fill="__C__"/><path d="M24 49h16" stroke="__C__" stroke-width="2" stroke-linecap="round"/></svg>', // Reception: Vinayagar Statue
  42: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 14c-4 12-4 26 5 34 9-8 9-22 5-34"/><path d="M36 14c-4 12-4 26 5 34 9-8 9-22 5-34"/></g><g stroke="__C__" stroke-width="2" fill="__C__" fill-opacity="0.2"><circle cx="23" cy="48" r="3"/><circle cx="41" cy="48" r="3"/><circle cx="23" cy="30" r="2"/><circle cx="41" cy="30" r="2"/></g></svg>', // Reception: Reception Maalai
  43: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 52V24M48 52V24M14 24h36M12 52h40"/><path d="M20 24c4-6 20-6 24 0"/></g><g stroke="__C__" stroke-width="2" fill="__C__" fill-opacity="0.2"><circle cx="16" cy="24" r="3"/><circle cx="32" cy="18" r="3.5"/><circle cx="48" cy="24" r="3"/><circle cx="16" cy="38" r="2.5"/><circle cx="48" cy="38" r="2.5"/></g></svg>', // Wedding: Entrance Flower Decoration (10ft) — Original
  44: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 14h44"/><path d="M16 14v24M27 14v32M37 14v32M48 14v24"/></g><g stroke="__C__" stroke-width="2" fill="__C__" fill-opacity="0.2"><path d="M13 42h6l-1-4h-4l-1 4Z"/><path d="M24 50h6l-1-4h-4l-1 4Z"/><path d="M34 50h6l-1-4h-4l-1 4Z"/><path d="M45 42h6l-1-4h-4l-1 4Z"/></g></svg>', // Wedding: Hanging Flower Decoration
  45: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 52V24M22 52V24M42 52V24M50 52V24"/><path d="M10 24h44L32 10 10 24Z"/><path d="M10 52h44"/></g><g stroke="__C__" stroke-width="2" stroke-linecap="round"><circle cx="32" cy="18" r="2.5" fill="__C__"/><path d="M22 24c4 6 16 6 20 0"/></g></svg>', // Wedding: Muhurtham Mandapam
  46: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="16" y="14" width="8" height="38" rx="1"/><rect x="40" y="14" width="8" height="38" rx="1"/><path d="M12 14h16M36 14h16M12 52h16M36 52h16"/></g><g stroke="__C__" stroke-width="2" stroke-linecap="round"><path d="M16 24l8 6M16 36l8 6M40 24l8 6M40 36l8 6"/></g></svg>', // Wedding: Muhurtham Mandapam Pillars
  47: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 16c12 8 32 8 44 0"/><path d="M16 20l-2 8 4-2M24 22l-1 8 4-2M32 23v9M40 22l1 8-4-2M48 20l2 8-4-2"/></g><g fill="__C__"><circle cx="16" cy="34" r="2.5"/><circle cx="25" cy="36" r="2.5"/><circle cx="32" cy="38" r="3"/><circle cx="39" cy="36" r="2.5"/><circle cx="48" cy="34" r="2.5"/></g></svg>', // Wedding: Main Entrance Hanging Decoration — Original
  48: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M32 10v16"/><path d="M22 44c4 4 16 4 20 0"/></g><g stroke="__C__" stroke-width="2.2" fill="__C__" fill-opacity="0.18" stroke-linejoin="round"><path d="M32 24c-4 6-4 12 0 18 4-6 4-12 0-18Z"/><path d="M32 42c-8-2-12-8-10-14 5 2 8 8 10 14Z"/><path d="M32 42c8-2 12-8 10-14-5 2-8 8-10 14Z"/></g></svg>', // Wedding: Center Hanging Lotus Props
  49: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M32 10v10"/><circle cx="32" cy="34" r="14"/><path d="M28 32c0-5 4-8 7-6 2 2 2 7-1 11l-6 6v-11Z"/></g><path d="M36 27c2 0 3 2 2 4" stroke="__C__" stroke-width="2.2" stroke-linecap="round"/><circle cx="32" cy="48" r="2.5" fill="__C__"/></svg>', // Wedding: Center Hanging Parrot Props
  50: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22h40M16 22v28M48 22v28M12 50h40"/></g><g stroke="__C__" stroke-width="2" fill="__C__" fill-opacity="0.2"><circle cx="18" cy="22" r="3"/><circle cx="27" cy="24" r="3"/><circle cx="37" cy="24" r="3"/><circle cx="46" cy="22" r="3"/><circle cx="16" cy="34" r="2.5"/><circle cx="48" cy="34" r="2.5"/></g></svg>', // Wedding: Muhurtham Mandapam Flower Decoration
  51: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round"><path d="M12 12h40"/><path d="M20 12v34M32 12v38M44 12v34"/></g><g stroke="__C__" stroke-width="2" fill="__C__" fill-opacity="0.2"><circle cx="20" cy="22" r="2.5"/><circle cx="20" cy="34" r="2.5"/><circle cx="32" cy="20" r="2.5"/><circle cx="32" cy="32" r="2.5"/><circle cx="32" cy="44" r="2.5"/><circle cx="44" cy="22" r="2.5"/><circle cx="44" cy="34" r="2.5"/></g></svg>', // Wedding: Wedding Hanging Flower Decoration
  52: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M32 42v12M22 54h20"/></g><g stroke="__C__" stroke-width="2.2" fill="__C__" fill-opacity="0.2" stroke-linejoin="round"><path d="M32 16c-5 8-5 16 0 24 5-8 5-16 0-24Z"/><path d="M32 40c-9-3-14-10-12-18 6 3 10 10 12 18Z"/><path d="M32 40c9-3 14-10 12-18-6 3-10 10-12 18Z"/></g></svg>', // Wedding: Lotus Props
  53: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 34h40v16H12z"/><path d="M12 38c6 4 14 4 20 0 6 4 14 4 20 0"/><path d="M27 34l2-8h6l2 8"/></g><g stroke="__C__" stroke-width="2" fill="__C__" fill-opacity="0.2"><circle cx="32" cy="18" r="3.5"/><circle cx="25" cy="21" r="2.8"/><circle cx="39" cy="21" r="2.8"/></g></svg>', // Wedding: Welcome Table Flowers
  54: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 48V28a18 18 0 0 1 36 0v20"/><path d="M10 48h44v6H10z"/><circle cx="26" cy="26" r="3.5"/><circle cx="38" cy="27" r="3"/><path d="M21 48v-10a5 5 0 0 1 10 0v10M33 48v-9a5 5 0 0 1 10 0v9"/></g><path d="M26 17v4M38 19v3" stroke="__C__" stroke-width="2.2" stroke-linecap="round"/><circle cx="32" cy="10" r="2" fill="__C__"/></svg>', // Wedding: Perumal Thayar Statue
  55: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 14c-4 14-4 28 14 38 18-10 18-24 14-38"/><path d="M24 14c-3 10-3 20 8 28 11-8 11-18 8-28"/></g><g stroke="__C__" stroke-width="2" fill="__C__" fill-opacity="0.22"><circle cx="32" cy="52" r="3.5"/><circle cx="17" cy="28" r="2.5"/><circle cx="47" cy="28" r="2.5"/></g></svg>', // Wedding: Perumal Thayar Garland
  56: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 52V24a20 20 0 0 1 40 0v28"/><path d="M8 52h48"/><path d="M27 20v6c0 3 5 3 5 0v-6"/></g><path d="M32 21v7" stroke="__C__" stroke-width="2.2" stroke-linecap="round"/><g fill="__C__"><circle cx="14" cy="28" r="2.5"/><circle cx="50" cy="28" r="2.5"/></g></svg>', // Wedding: Perumal Thayar Theme Decoration
  57: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 36h12l-2 16h-8l-2-16ZM38 36h12l-2 16h-8l-2-16Z"/><path d="M20 36v-8M44 36v-8"/></g><g stroke="__C__" stroke-width="2" fill="__C__" fill-opacity="0.2"><circle cx="20" cy="22" r="4"/><circle cx="14" cy="26" r="2.5"/><circle cx="44" cy="22" r="4"/><circle cx="50" cy="26" r="2.5"/></g></svg>', // Wedding: Welcome Entry Flowers
  58: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 14c-3 12-3 24 6 32 9-8 9-20 6-32"/><path d="M36 14c-3 12-3 24 6 32 9-8 9-20 6-32"/></g><g stroke="__C__" stroke-width="2" fill="__C__" fill-opacity="0.2"><circle cx="22" cy="46" r="3.5"/><circle cx="42" cy="46" r="3.5"/><circle cx="16" cy="28" r="2.5"/><circle cx="48" cy="28" r="2.5"/></g></svg>', // Wedding: Muhurtham Maalai
  59: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 14c-5 10-5 24 10 34 15-10 15-24 10-34"/><path d="M22 24h20M23 34h18"/></g><circle cx="32" cy="48" r="3.5" fill="__C__" fill-opacity="0.25" stroke="__C__" stroke-width="2"/></svg>', // Wedding: Maatru Maalai
  60: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="32" cy="30" rx="12" ry="18"/></g><g stroke="__C__" stroke-width="2" fill="__C__" fill-opacity="0.2"><circle cx="32" cy="48" r="4"/><circle cx="20" cy="30" r="2.5"/><circle cx="44" cy="30" r="2.5"/></g></svg>', // Wedding: Sambandhi Maalai
  61: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M24 14c-4 10-4 24 8 34 12-10 12-24 8-34"/></g><g fill="__C__"><circle cx="22" cy="24" r="2.3"/><circle cx="42" cy="24" r="2.3"/><circle cx="23" cy="36" r="2.3"/><circle cx="41" cy="36" r="2.3"/><circle cx="32" cy="48" r="3"/></g></svg>', // Wedding: Thozhan Mappillai Maalai
  62: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 44c0-14 8-26 16-26s16 12 16 26"/><path d="M24 44c0-8 4-16 8-16s8 8 8 16"/></g><g fill="__C__"><circle cx="32" cy="18" r="2.5"/><circle cx="21" cy="26" r="2.5"/><circle cx="43" cy="26" r="2.5"/><circle cx="17" cy="38" r="2.5"/><circle cx="47" cy="38" r="2.5"/></g></svg>', // Wedding: Mozham Flowers
  63: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 26c4 14 32 14 36 0"/><path d="M18 24c4 10 24 10 28 0"/></g><g stroke="__C__" stroke-width="2" fill="__C__" fill-opacity="0.2"><circle cx="20" cy="32" r="2.8"/><circle cx="28" cy="36" r="2.8"/><circle cx="36" cy="36" r="2.8"/><circle cx="44" cy="32" r="2.8"/></g></svg>', // Wedding: Bride Veni
  64: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M32 34v18"/><circle cx="32" cy="24" r="10"/></g><g stroke="__C__" stroke-width="2" fill="__C__" fill-opacity="0.2"><circle cx="32" cy="24" r="4"/><circle cx="26" cy="19" r="2.5"/><circle cx="38" cy="19" r="2.5"/><circle cx="26" cy="29" r="2.5"/><circle cx="38" cy="29" r="2.5"/></g></svg>', // Wedding: Kai Sendu
  65: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="32" cy="40" rx="20" ry="8"/><path d="M16 44c4 4 28 4 32 0"/></g><g stroke="__C__" stroke-width="2" fill="__C__" fill-opacity="0.22"><circle cx="26" cy="34" r="4"/><circle cx="38" cy="34" r="4"/><circle cx="32" cy="28" r="4.5"/></g></svg>', // Wedding: Pooja Flowers
  66: '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="__G__" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14c-6 12-6 26 12 36 18-10 18-24 12-36"/><path d="M26 20l6-4 6 4"/></g><g stroke="__C__" stroke-width="2" fill="__C__" fill-opacity="0.22"><circle cx="32" cy="50" r="3.5"/><circle cx="17" cy="32" r="2.5"/><circle cx="47" cy="32" r="2.5"/></g></svg>', // Wedding: Vinayagar Garland
};

const parsedIconCache = new Map<number, SvgNode[]>();

/**
 * Renders one of the 66 bespoke 64x64 vector decor icons into PDFKit at (x, y) with the given square size.
 */
export function drawLibraryIcon(
  id: number,
  doc: PDFKit.PDFDocument,
  x: number,
  y: number,
  size: number,
  primaryColor: string,
  accentColor: string = primaryColor
): boolean {
  const svg = ICON_SVG_66[id];
  if (!svg) return false;

  let nodes = parsedIconCache.get(id);
  if (!nodes) {
    nodes = parseSvgNodes(svg);
    parsedIconCache.set(id, nodes);
  }

  const scale = size / 64;
  // Slightly boost stroke weight when rendered inside compact table badges so lines stay crisp
  const strokeScale = size < 24 ? 1.35 : 1;

  doc.save();
  doc.translate(x, y);
  doc.scale(scale, scale);
  renderNodes(doc, nodes, DEFAULT_STYLE, primaryColor, accentColor, strokeScale);
  doc.restore();
  return true;
}
