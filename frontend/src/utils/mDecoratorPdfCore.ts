export interface ParsedTemplateRow {
  id: string;
  category: string;
  name: string;
  dimensions: string;
  type: string;
  quantity: string;
  unitPrice: string;
}

export interface ParsedMDecoratorPdf {
  fileName: string;
  docType: 'quote' | 'invoice';
  source: 'metadata' | 'text';
  categories: string[];
  rows: ParsedTemplateRow[];
}

export interface PdfDocumentLike {
  numPages: number;
  getMetadata(): Promise<{ info?: unknown } | null>;
  getPage(pageNumber: number): Promise<{
    getTextContent(): Promise<{ items: unknown[] }>;
  }>;
}

interface TextChunk {
  x: number;
  endX: number;
  y: number;
  height: number;
  text: string;
}

interface PageLine {
  y: number;
  cells: TextChunk[];
  fullText: string;
}

type LayoutKind =
  | 'legacy-quote'
  | 'modern-quote'
  | 'premium-quote'
  | 'legacy-invoice'
  | 'modern-invoice'
  | 'premium-invoice';

interface ColumnMap {
  kind: LayoutKind;
  descX: number;
  typeX?: number;
  qtyX: number;
  qtyEndX: number;
  priceX?: number;
  priceEndX?: number;
  amountX?: number;
  amountEndX?: number;
}

const STOP_SECTION_RE =
  /^(?:THANK\s*YOU(?:\s+FOR\s+(?:THE\s+)?BUSINESS!?)?|WHY\s+CHOOSE\s+US|EVENT\s+TIMELINE|WHAT\s+OUR\s+CLIENTS\s+SAY|TERMS\s*&\s*CONDITIONS|NEXT\s+STEPS|Chat\s+with\s+us\s+on\s+WhatsApp)$/i;

const NON_CATEGORY_PREFIX_RE =
  /^(?:Bill\s*to|Billed\s*to|From|Quote\s*No|Quote\s*Date|Invoice\s*No|Invoice\s*Date|Receipt\s*No|Receipt\s*Date|Valid\s*Till|Valid\s*Until|Due\s*Date|Phone:|Email:|Quotation|Invoice|Receipt|M\s*DECORAT(?:ER|OR)|PREPARED\s+EXCLUSIVELY\s+FOR|Item|Description|Service|Type|Qty|Quantity|Unit\s*Price|Amount)/i;

const BRAND_RE = /\bM\s*DECORAT(?:ER|OR)\b/i;

function toDisplayCategory(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ');
  if (!cleaned) return 'Items';
  // Modern & Premium templates render categories in UPPERCASE; normalize back to Title Case
  if (cleaned === cleaned.toUpperCase() && /[A-Z]/.test(cleaned)) {
    return cleaned.toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase());
  }
  return cleaned;
}

function parseDimensionFromName(name: string): { cleanName: string; dimensions: string } {
  let cleanName = name.trim();
  let dimensions = '';
  const dimMatch = /\(([^)]*(?:\d+\s*(?:ft|feet|m|cm|in)|[x×]\s*\d+)[^)]*)\)\s*$/i.exec(cleanName);
  if (dimMatch?.[1]) {
    dimensions = dimMatch[1].trim();
    cleanName = cleanName.slice(0, dimMatch.index).trim();
  }
  cleanName = cleanName
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+\)/g, ')')
    .replace(/\(\s+/g, '(')
    .trim();
  return { cleanName, dimensions };
}

export function buildTemplateRowFromParts(
  rawDesc: string,
  index: number,
  opts?: {
    category?: string;
    type?: string;
    quantity?: string | number | null;
    unitPrice?: string | number | null;
  }
): ParsedTemplateRow {
  let working = rawDesc.trim();
  let category = opts?.category?.trim() || '';

  if (!category) {
    const splitIdx = working.indexOf(' - ');
    if (splitIdx > -1) {
      category = working.slice(0, splitIdx).trim();
      working = working.slice(splitIdx + 3).trim();
    } else {
      category = 'Items';
    }
  } else {
    const prefix = `${category} - `;
    if (working.toLowerCase().startsWith(prefix.toLowerCase())) {
      working = working.slice(prefix.length).trim();
    }
  }

  let quantity =
    opts?.quantity !== undefined && opts?.quantity !== null && String(opts.quantity).trim() !== ''
      ? String(opts.quantity).trim()
      : '1';
  let type = opts?.type?.trim() || '';

  const qtyMatch = /\(\*(\d+)\)/.exec(working);
  if (qtyMatch?.[1]) {
    if (!opts?.quantity) quantity = qtyMatch[1];
    working = working.replace(qtyMatch[0], '').trim();
  }

  const bracketMatch = /\[([^\]]+)\]/.exec(working);
  if (bracketMatch?.[1]) {
    if (!type) type = bracketMatch[1].trim();
    working = working.replace(bracketMatch[0], '').trim();
  }

  // Premium quote joins "name — type" with an em-dash
  const emDashIdx = working.lastIndexOf(' \u2014 ');
  if (emDashIdx > -1 && !type) {
    type = working.slice(emDashIdx + 3).trim();
    working = working.slice(0, emDashIdx).trim();
  }

  const { cleanName, dimensions } = parseDimensionFromName(working);
  const displayCat = toDisplayCategory(category);
  const priceStr =
    opts?.unitPrice !== undefined && opts?.unitPrice !== null && String(opts.unitPrice).trim() !== ''
      ? String(opts.unitPrice).replace(/[^0-9.]/g, '')
      : '';

  return {
    id: `uploaded-${index}-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    category: displayCat,
    name: cleanName || working || 'Item',
    dimensions,
    type: type === '-' ? '' : type,
    quantity: quantity === '-' || !quantity ? '1' : quantity,
    unitPrice: priceStr,
  };
}

function tryParseEmbeddedMetadata(info: Record<string, unknown> | undefined): {
  isMDecoratorMeta: boolean;
  docType?: 'quote' | 'invoice' | 'receipt';
  items?: Array<{ d: string; q: number | string | null; p: number | string | null }>;
} {
  if (!info) return { isMDecoratorMeta: false };
  const creator = String(info.Creator || '');
  const producer = String(info.Producer || '');
  const author = String(info.Author || '');
  const subject = String(info.Subject || '');
  const keywords = String(info.Keywords || '');

  const isMDecoratorMeta =
    BRAND_RE.test(creator) ||
    BRAND_RE.test(producer) ||
    BRAND_RE.test(author) ||
    subject.includes('M_DECORATOR_PDF') ||
    keywords.includes('MDECORATOR_V1:');

  const kwMatch = /MDECORATOR_V1:([A-Za-z0-9+/=]+)/.exec(keywords);
  if (kwMatch?.[1]) {
    try {
      const bin = atob(kwMatch[1]);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const decoded = JSON.parse(new TextDecoder().decode(bytes)) as {
        v?: number;
        docType?: 'quote' | 'invoice' | 'receipt';
        items?: Array<{ d: string; q: number | string | null; p: number | string | null }>;
      };
      if (decoded?.v === 1 && Array.isArray(decoded.items)) {
        return {
          isMDecoratorMeta: true,
          docType: decoded.docType,
          items: decoded.items,
        };
      }
    } catch {
      // Ignore malformed metadata payload and fall back to text parsing
    }
  }

  let docType: 'quote' | 'invoice' | 'receipt' | undefined;
  if (subject.includes('M_DECORATOR_PDF:receipt')) docType = 'receipt';
  else if (subject.includes('M_DECORATOR_PDF:quote')) docType = 'quote';
  else if (subject.includes('M_DECORATOR_PDF:invoice')) docType = 'invoice';

  return { isMDecoratorMeta, docType };
}

function normalizeTrackedText(raw: string): string {
  const trimmed = raw.trim();
  const tokens = trimmed.split(/\s+/);
  const singleCharCount = tokens.filter((t) => t.length === 1 && /[A-Za-z0-9]/.test(t)).length;
  if (tokens.length >= 3 && singleCharCount >= tokens.length - 1 && singleCharCount / tokens.length >= 0.75) {
    return trimmed
      .split(/\s{2,}/)
      .map((word) => word.replace(/\s+/g, ''))
      .join(' ');
  }
  return trimmed;
}

function groupPageItemsIntoLines(rawItems: any[]): PageLine[] {
  const chunks: TextChunk[] = [];
  for (const item of rawItems) {
    if (!item || typeof item.str !== 'string') continue;
    const text = item.str;
    if (!text.trim()) continue;
    const t = Array.isArray(item.transform) ? item.transform : [1, 0, 0, 1, 0, 0];
    const x = Number(t[4]) || 0;
    const y = Number(t[5]) || 0;
    const width = Number(item.width) || 0;
    const height = Number(item.height) || Math.abs(Number(t[3])) || 10;
    chunks.push({ x, endX: x + width, y, height, text });
  }

  chunks.sort((a, b) => {
    if (Math.abs(a.y - b.y) > 3.5) return b.y - a.y;
    return a.x - b.x;
  });

  const rows: TextChunk[][] = [];
  for (const c of chunks) {
    const lastRow = rows[rows.length - 1];
    if (lastRow && Math.abs(lastRow[0].y - c.y) <= 3.5) {
      lastRow.push(c);
    } else {
      rows.push([c]);
    }
  }

  return rows.map((rowChunks) => {
    rowChunks.sort((a, b) => a.x - b.x);
    const mergedCells: TextChunk[] = [];
    for (const c of rowChunks) {
      const prev = mergedCells[mergedCells.length - 1];
      if (prev && c.x - prev.endX < 12) {
        const gap = c.x - prev.endX;
        const spacer = gap > 3.5 ? '  ' : gap > 1.5 && !prev.text.endsWith(' ') && !c.text.startsWith(' ') ? ' ' : '';
        prev.text = `${prev.text}${spacer}${c.text}`;
        prev.endX = Math.max(prev.endX, c.endX);
        prev.height = Math.max(prev.height, c.height);
      } else {
        mergedCells.push({ ...c, text: c.text.trim() });
      }
    }
    const cleanCells = mergedCells
      .map((c) => ({ ...c, text: normalizeTrackedText(c.text) }))
      .filter((c) => c.text.length > 0);
    const y = cleanCells.reduce((sum, c) => sum + c.y, 0) / Math.max(1, cleanCells.length);
    return {
      y,
      cells: cleanCells,
      fullText: cleanCells.map((c) => c.text).join(' ').trim(),
    };
  });
}

function detectTableHeader(line: PageLine): ColumnMap | null {
  const texts = line.cells.map((c) => c.text.trim());
  const findCell = (re: RegExp) => line.cells.find((c) => re.test(c.text.trim()));

  if (texts.length === 3 && /^Item$/i.test(texts[0]) && /^Type$/i.test(texts[1]) && /^Qty$/i.test(texts[2])) {
    return {
      kind: 'legacy-quote',
      descX: line.cells[0].x,
      typeX: line.cells[1].x,
      qtyX: line.cells[2].x,
      qtyEndX: line.cells[2].endX,
    };
  }

  if (
    texts.length === 3 &&
    /^DESCRIPTION$/i.test(texts[0]) &&
    /^TYPE$/i.test(texts[1]) &&
    /^QTY$/i.test(texts[2])
  ) {
    return {
      kind: 'modern-quote',
      descX: line.cells[0].x,
      typeX: line.cells[1].x,
      qtyX: line.cells[2].x,
      qtyEndX: line.cells[2].endX,
    };
  }

  if (texts.length === 2 && /^SERVICE$/i.test(texts[0]) && /^QUANTITY$/i.test(texts[1])) {
    return {
      kind: 'premium-quote',
      descX: line.cells[0].x,
      qtyX: line.cells[1].x,
      qtyEndX: line.cells[1].endX,
    };
  }

  const descCell = findCell(/^(?:Description|SERVICE)$/i);
  const qtyCell = findCell(/^(?:Qty|QUANTITY)$/i);
  const priceCell = findCell(/^Unit(?:\s*Price)?$/i);
  const amountCell = findCell(/^Amount$/i);

  if (descCell && qtyCell && priceCell && amountCell) {
    const kind: LayoutKind =
      descCell.text === 'SERVICE'
        ? 'premium-invoice'
        : descCell.text === 'DESCRIPTION'
          ? 'modern-invoice'
          : 'legacy-invoice';
    return {
      kind,
      descX: descCell.x,
      qtyX: qtyCell.x,
      qtyEndX: qtyCell.endX,
      priceX: priceCell.x,
      priceEndX: priceCell.endX,
      amountX: amountCell.x,
      amountEndX: amountCell.endX,
    };
  }

  return null;
}

function isLikelyCategoryHeaderLine(line: PageLine, cols: ColumnMap | null): boolean {
  if (line.cells.length !== 1) return false;
  const cell = line.cells[0];
  const txt = cell.text.trim();
  if (!txt || txt.length > 60) return false;
  if (STOP_SECTION_RE.test(txt)) return false;
  if (NON_CATEGORY_PREFIX_RE.test(txt)) return false;
  if (/^\d+$/.test(txt)) return false;
  if (/(?:Rs\.|INR|\d{2}-\d{2}-\d{4})/i.test(txt)) return false;
  if (cell.x > 160) return false;

  if (cols && (cols.kind === 'modern-quote' || cols.kind === 'modern-invoice')) {
    return txt === txt.toUpperCase() && /[A-Z]/.test(txt) && cell.height >= 11.5;
  }

  return true;
}

function parseNumericPrice(raw?: string): string {
  if (!raw) return '';
  const cleaned = raw.replace(/Rs\.?|INR|₹|,|\s/gi, '').trim();
  if (!cleaned || cleaned === '-') return '';
  const n = Number(cleaned);
  return Number.isFinite(n) ? String(n) : '';
}

function verifyMDecoratorPdf(
  fullText: string,
  metaInfo: Record<string, unknown> | undefined
): { valid: boolean; isReceipt: boolean; reason?: string } {
  const meta = tryParseEmbeddedMetadata(metaInfo);

  const hasBrandInText = BRAND_RE.test(fullText);
  const hasStrongContactInText =
    /mdecorater001@gmail\.com/i.test(fullText) ||
    /9841732896/.test(fullText) ||
    /(?:Loganathan\s+Street|Vetri\s+Nagar|Peravallur|Chennai\s*-?\s*(?:6000)?82)/i.test(fullText);
  const hasDocStructureInText =
    /(?:Quotation|QUOTATION|Invoice|INVOICE|Receipt|RECEIPT)/.test(fullText) &&
    /(?:Quote\s*No|Invoice\s*No|Receipt\s*No|QUOTE\s*NO|INVOICE\s*NO|RECEIPT\s*NO)/i.test(fullText) &&
    /(?:Bill\s*to|Billed\s*to|From|FROM|PREPARED\s+EXCLUSIVELY\s+FOR)/i.test(fullText);

  const isMDecorator =
    meta.isMDecoratorMeta || (hasBrandInText && (hasStrongContactInText || hasDocStructureInText));

  if (!isMDecorator) {
    return {
      valid: false,
      isReceipt: false,
      reason: 'Only M Decorator PDF files are accepted. Please upload a PDF generated by M Decorator.',
    };
  }

  const isReceipt =
    meta.docType === 'receipt' ||
    (/\b(?:Receipt\s*No|RECEIPT\s*NO|Payment\s*received|PAYMENT\s*DETAILS)\b/i.test(fullText) &&
      !/\b(?:Item|Description|DESCRIPTION|SERVICE)\b.*\b(?:Qty|QTY|Quantity|QUANTITY)\b/i.test(fullText));

  if (isReceipt) {
    return {
      valid: false,
      isReceipt: true,
      reason: 'This M Decorator PDF is a payment receipt and does not contain decoration template items.',
    };
  }

  return { valid: true, isReceipt: false };
}

const MAX_PDF_BYTES = 15 * 1024 * 1024;
const MAX_PDF_PAGES = 50;

export async function parseMDecoratorPdfBuffer(
  buffer: ArrayBuffer,
  fileName: string,
  loadPdf: (data: Uint8Array) => Promise<PdfDocumentLike>
): Promise<ParsedMDecoratorPdf> {
  if (buffer.byteLength > MAX_PDF_BYTES) {
    throw new Error('PDF file is too large (maximum 15 MB).');
  }
  const bytes = new Uint8Array(buffer);
  const headerStr = String.fromCharCode(...bytes.slice(0, 5));
  if (headerStr !== '%PDF-') {
    throw new Error('The selected file is not a valid PDF document.');
  }

  let pdf: PdfDocumentLike;
  try {
    pdf = await loadPdf(bytes);
  } catch {
    throw new Error('Could not read the PDF file. Please upload a valid M Decorator PDF.');
  }

  const metaResult = await pdf.getMetadata().catch(() => null);
  const metaInfo =
    metaResult?.info && typeof metaResult.info === 'object'
      ? (metaResult.info as Record<string, unknown>)
      : undefined;

  const pageLinesList: PageLine[][] = [];
  const pageTexts: string[] = [];
  const pageCount = Math.min(Math.max(0, Number(pdf.numPages) || 0), MAX_PDF_PAGES);

  for (let p = 1; p <= pageCount; p++) {
    const page = await pdf.getPage(p);
    const textContent = await page.getTextContent();
    const lines = groupPageItemsIntoLines(textContent.items as any[]);
    pageLinesList.push(lines);
    pageTexts.push(lines.map((l) => l.fullText).join('\n'));
  }

  const fullText = pageTexts.join('\n');
  const verification = verifyMDecoratorPdf(fullText, metaInfo);
  if (!verification.valid) {
    throw new Error(verification.reason || 'Only M Decorator PDF files are accepted.');
  }

  const embedded = tryParseEmbeddedMetadata(metaInfo);
  if (embedded.items && embedded.items.length > 0) {
    const rows = embedded.items
      .filter((it) => Boolean(it) && typeof it.d === 'string' && it.d.trim().length > 0)
      .slice(0, 500)
      .map((it, idx) =>
        buildTemplateRowFromParts(it.d, idx, {
          quantity: typeof it.q === 'number' || typeof it.q === 'string' ? it.q : null,
          unitPrice: typeof it.p === 'number' || typeof it.p === 'string' ? it.p : null,
        })
      );
    if (rows.length > 0) {
      const categories = Array.from(new Set(rows.map((r) => r.category)));
      return {
        fileName,
        docType: embedded.docType === 'invoice' ? 'invoice' : 'quote',
        source: 'metadata',
        categories,
        rows,
      };
    }
  }

  const extractedRows: ParsedTemplateRow[] = [];
  let activeCols: ColumnMap | null = null;
  let currentCategory = 'Items';
  let lastRowY: number | null = null;
  let stopped = false;

  for (const lines of pageLinesList) {
    if (stopped) break;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line.fullText) continue;

      if (STOP_SECTION_RE.test(line.fullText)) {
        if (activeCols) {
          stopped = true;
          break;
        }
        continue;
      }

      const detectedCols = detectTableHeader(line);
      if (detectedCols) {
        activeCols = detectedCols;
        lastRowY = null;
        if (detectedCols.kind === 'legacy-quote' || detectedCols.kind === 'premium-quote') {
          for (let back = i - 1; back >= Math.max(0, i - 3); back--) {
            if (isLikelyCategoryHeaderLine(lines[back], null)) {
              currentCategory = toDisplayCategory(lines[back].fullText);
              break;
            }
          }
        }
        continue;
      }

      if (!activeCols) continue;

      // In Legacy Quote & Premium Quote, a category header appears 1-2 lines before the next table header
      if (
        (activeCols.kind === 'legacy-quote' || activeCols.kind === 'premium-quote') &&
        isLikelyCategoryHeaderLine(line, null)
      ) {
        let precedesTableHeader = false;
        for (let ahead = i + 1; ahead <= Math.min(lines.length - 1, i + 2); ahead++) {
          if (detectTableHeader(lines[ahead])) {
            precedesTableHeader = true;
            break;
          }
        }
        if (precedesTableHeader) {
          continue;
        }
      }

      const leftmostX = line.cells[0]?.x ?? 0;
      if (leftmostX > 240 && /^(?:Tax|TAX|Total|TOTAL)\b/i.test(line.fullText)) {
        stopped = true;
        break;
      }

      if (
        (activeCols.kind === 'modern-quote' || activeCols.kind === 'modern-invoice') &&
        isLikelyCategoryHeaderLine(line, activeCols)
      ) {
        currentCategory = toDisplayCategory(line.fullText);
        continue;
      }

      if (NON_CATEGORY_PREFIX_RE.test(line.fullText) && line.cells.length <= 2 && leftmostX < 180) {
        continue;
      }

      let descText = '';
      let typeText = '';
      let qtyText = '';
      let priceText = '';

      const typeBoundary = activeCols.typeX !== undefined ? activeCols.typeX - 20 : activeCols.qtyX - 25;
      const qtyStartBoundary = activeCols.qtyEndX - 45;
      const qtyEndBoundary = activeCols.qtyEndX + 10;
      const priceEndBoundary = activeCols.priceEndX !== undefined ? activeCols.priceEndX + 10 : Infinity;

      for (const cell of line.cells) {
        if (activeCols.typeX !== undefined && cell.x >= typeBoundary && cell.endX < qtyStartBoundary) {
          typeText = typeText ? `${typeText} ${cell.text}` : cell.text;
        } else if (cell.x >= qtyStartBoundary && cell.endX <= qtyEndBoundary) {
          qtyText = qtyText ? `${qtyText} ${cell.text}` : cell.text;
        } else if (activeCols.priceX !== undefined && cell.endX > qtyEndBoundary && cell.endX <= priceEndBoundary) {
          priceText = priceText ? `${priceText} ${cell.text}` : cell.text;
        } else if (activeCols.amountX !== undefined && cell.endX > priceEndBoundary) {
          // Amount column — skip, computed from qty * unitPrice
        } else if (cell.x < typeBoundary) {
          descText = descText ? `${descText} ${cell.text}` : cell.text;
        }
      }

      if (!descText && !qtyText && !typeText && priceText && extractedRows.length > 0) {
        const isCloseToPrevRow = lastRowY !== null && Math.abs(lastRowY - line.y) <= 22;
        const numeric = parseNumericPrice(priceText);
        if (isCloseToPrevRow && numeric) {
          extractedRows[extractedRows.length - 1].unitPrice = numeric;
          lastRowY = line.y;
        }
        continue;
      }

      if (descText && !qtyText && !typeText && !priceText && extractedRows.length > 0) {
        const isCloseToPrevRow = lastRowY !== null && Math.abs(lastRowY - line.y) <= 22;
        const last = extractedRows[extractedRows.length - 1];
        if (isCloseToPrevRow && !/^Page\s+\d+/i.test(descText) && !/^No:\d+/i.test(descText)) {
          const combined = `${last.name}${last.dimensions ? ` (${last.dimensions})` : ''} ${descText}`.trim();
          const reparsed = buildTemplateRowFromParts(combined, extractedRows.length - 1, {
            category: last.category,
            type: last.type,
            quantity: last.quantity,
            unitPrice: last.unitPrice,
          });
          extractedRows[extractedRows.length - 1] = { ...reparsed, id: last.id };
          lastRowY = line.y;
        }
        continue;
      }

      if (!descText && !qtyText) continue;

      const qtyClean = qtyText.trim();
      if (qtyClean && !/^(?:\d+|-)$/.test(qtyClean)) {
        continue;
      }

      const isExplicitCategoryInDesc =
        (activeCols.kind === 'legacy-invoice' || activeCols.kind === 'premium-invoice') &&
        descText.includes(' - ');

      const row = buildTemplateRowFromParts(descText, extractedRows.length, {
        category: isExplicitCategoryInDesc ? undefined : currentCategory,
        type: typeText,
        quantity: qtyClean || '1',
        unitPrice: parseNumericPrice(priceText),
      });
      extractedRows.push(row);
      lastRowY = line.y;
    }
  }

  if (extractedRows.length === 0) {
    throw new Error('No line items could be found in this M Decorator PDF.');
  }

  const categories = Array.from(new Set(extractedRows.map((r) => r.category)));
  const docType: 'quote' | 'invoice' = activeCols?.kind.endsWith('invoice') ? 'invoice' : 'quote';

  return {
    fileName,
    docType,
    source: 'text',
    categories,
    rows: extractedRows,
  };
}
