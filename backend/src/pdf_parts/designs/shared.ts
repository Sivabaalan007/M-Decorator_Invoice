import type { Invoice } from '@m-decorator/shared';
import { formatCurrencyPdf, type Fonts } from '../utils.js';

export type Doc = PDFKit.PDFDocument & { page: { width: number; height: number } };

export interface ParsedLinePart {
  name: string;
  type: string;
  qty: number;
}

export interface GroupedItem {
  raw: Invoice['items'][number];
  text: string;
  name: string;
  type: string;
  qty: number;
}

export function formatDateDMY(iso?: string | null): string {
  if (!iso) return '-';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso));
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  return String(iso);
}

export function formatMoney(n: number, fonts: Fonts): string {
  return formatCurrencyPdf(Number.isFinite(n) ? n : 0, fonts.fontRegular);
}

export function parseItemText(txt: string): ParsedLinePart {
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
  return { name: name || '-', type, qty };
}

export function groupInvoiceItems(invoice: Invoice): Array<{ category: string; items: GroupedItem[] }> {
  const map = new Map<string, GroupedItem[]>();
  const isQuote = invoice.docType === 'quote';
  for (const it of invoice.items || []) {
    const desc = (it.description || (it.showHyphen ? '-' : '')).trim();
    const splitIdx = desc.indexOf(' - ');
    const category = splitIdx > -1 ? desc.slice(0, splitIdx).trim() : 'Services';
    const text = splitIdx > -1 ? desc.slice(splitIdx + 3).trim() : desc;
    const parsed = parseItemText(text);
    const list = map.get(category) || [];
    const candidate: GroupedItem = { raw: it, text, ...parsed };
    // Deduplicate identical quote rows
    if (isQuote && list.some((x) => x.text === candidate.text && x.raw.showHyphen === candidate.raw.showHyphen)) {
      continue;
    }
    list.push(candidate);
    map.set(category, list);
  }
  return Array.from(map.entries()).map(([category, items]) => ({ category, items }));
}

export function computeDocTotals(invoice: Invoice): {
  subtotal: number;
  taxRate: number;
  taxAmount: number;
  total: number;
  visibleSubtotal: number;
  hiddenDiff: number;
} {
  let subtotal = 0;
  let visibleSubtotal = 0;
  for (const it of invoice.items || []) {
    const qty = Number(it.quantity) || 0;
    const price = Number(it.unitPrice) || 0;
    const amt = qty * price;
    subtotal += amt;
    if (!it.hideAmount) visibleSubtotal += amt;
  }
  let taxRate = Number(invoice.taxRate) || 0;
  let taxAmount = subtotal * taxRate;
  let total = subtotal + taxAmount;
  if (invoice.useCustomTotal) {
    taxRate = 0;
    taxAmount = 0;
    total = Number(invoice.customTotal) || 0;
  }
  const totalForHidden = invoice.useCustomTotal ? Number(invoice.customTotal) || 0 : subtotal;
  return { subtotal, taxRate, taxAmount, total, visibleSubtotal, hiddenDiff: totalForHidden - visibleSubtotal };
}

export function getClientDisplayLines(invoice: Invoice): string[] {
  const lines: string[] = [];
  const titleText = invoice.client?.title ? `${invoice.client.title.trim().replace(/\.$/, '')}. ` : '';
  const name = `${titleText}${invoice.client?.name || ''}`.trim();
  if (name) lines.push(name);
  if (invoice.client?.address) lines.push(invoice.client.address);
  if (invoice.client?.phone) lines.push(`Phone: ${invoice.client.phone}`);
  if (invoice.client?.email) lines.push(`Email: ${invoice.client.email}`);
  return lines;
}

export function getCompanyDisplayLines(invoice: Invoice): string[] {
  const lines: string[] = [invoice.company?.name || '-'];
  if (invoice.company?.address) lines.push(invoice.company.address);
  if (invoice.company?.phone) lines.push(`Phone: ${invoice.company.phone}`);
  if (invoice.company?.email) lines.push(`Email: ${invoice.company.email}`);
  return lines;
}

export function getQtyText(item: GroupedItem, isQuote: boolean): string {
  const raw = item.raw;
  if (isQuote) {
    if (raw.quantity === null || raw.quantity === '' || raw.quantity === undefined) {
      return raw.showHyphen ? '-' : String(item.qty);
    }
    return String(item.qty);
  }
  if (raw.quantity === null || raw.quantity === '' || raw.quantity === undefined) {
    return raw.showHyphen ? '-' : '';
  }
  return String(raw.quantity);
}

export function getDocShortHeading(docType?: string): string {
  switch (docType) {
    case 'quote':
      return 'QUOTATION';
    case 'receipt':
      return 'PAYMENT RECEIPT';
    default:
      return 'INVOICE';
  }
}

export function safeHexContrast(hex: string): string {
  const clean = hex.replace('#', '').slice(0, 6);
  if (clean.length !== 6) return '#111827';
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum < 0.45 ? '#F9F7F2' : '#181816';
}
