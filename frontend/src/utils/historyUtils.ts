import { EVENT_META, type DesignStyle, type DocType, type EventType, type Invoice } from '@m-decorator/shared';
import { computePackageSetSubtotal, normalizeSetEntries } from '../data/packagePresets';
import { WEB_PDF_THEMES } from '../data/pdfThemes';

export interface HistoryRecord extends Omit<Invoice, 'docType'> {
  id: string;
  docType?: DocType;
  createdAt?: string | null;
  updatedAt?: string | null;
  createdBy?: string;
  isLegacyRecord?: boolean;
  storageCategory?: 'quotes' | 'invoices' | 'receipts' | 'packages';
}

export type HistoryTabFilter = 'all' | 'quote' | 'invoice' | 'receipt' | 'packages';
export type HistoryDateField = 'invoiceDate' | 'activityDate' | 'dueDate';
export type HistoryDatePreset = 'all' | 'today' | '7d' | '30d' | 'thisMonth' | 'lastMonth' | 'thisYear' | 'custom';
export type HistoryFormatFilter = 'all' | 'standard' | 'package' | 'elite' | 'premium';
export type HistorySortBy =
  | 'recent'
  | 'dateDesc'
  | 'dateAsc'
  | 'amountDesc'
  | 'amountAsc'
  | 'clientAsc'
  | 'numberAsc';

export interface HistoryFilterState {
  query: string;
  tab: HistoryTabFilter;
  dateField: HistoryDateField;
  datePreset: HistoryDatePreset;
  dateFrom: string | null;
  dateTo: string | null;
  formatFilter: HistoryFormatFilter;
  eventFilter: 'all' | 'unspecified' | EventType;
  themeFilter: string;
  paymentMethod: string;
  paymentType: 'all' | 'Advance' | 'Balance';
  minAmount: string;
  maxAmount: string;
  sortBy: HistorySortBy;
}

export const DEFAULT_HISTORY_FILTERS: HistoryFilterState = {
  query: '',
  tab: 'all',
  dateField: 'invoiceDate',
  datePreset: 'all',
  dateFrom: null,
  dateTo: null,
  formatFilter: 'all',
  eventFilter: 'all',
  themeFilter: 'all',
  paymentMethod: 'all',
  paymentType: 'all',
  minAmount: '',
  maxAmount: '',
  sortBy: 'recent',
};

const IN_CURRENCY = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
});

export function formatCurrencyIN(value: unknown): string {
  const n = Number(value);
  return IN_CURRENCY.format(Number.isFinite(n) ? n : 0);
}

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function toLocalISODate(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function parseTimestampMs(raw: unknown): number | null {
  if (!raw) return null;
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (typeof raw === 'string') {
    const isoDateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw.trim());
    if (isoDateOnly) {
      const d = new Date(Number(isoDateOnly[1]), Number(isoDateOnly[2]) - 1, Number(isoDateOnly[3]));
      return Number.isNaN(d.getTime()) ? null : d.getTime();
    }
    const ms = Date.parse(raw);
    return Number.isNaN(ms) ? null : ms;
  }
  if (typeof raw === 'object') {
    const obj = raw as { toDate?: () => Date; _seconds?: number; seconds?: number };
    if (typeof obj.toDate === 'function') {
      const ms = obj.toDate().getTime();
      return Number.isNaN(ms) ? null : ms;
    }
    const secs = typeof obj._seconds === 'number' ? obj._seconds : obj.seconds;
    if (typeof secs === 'number' && Number.isFinite(secs)) {
      return secs * 1000;
    }
  }
  return null;
}

/**
 * Extracts a YYYY-MM-DD local calendar date string from a date string or timestamp.
 */
export function extractISODate(raw: unknown): string | null {
  if (!raw) return null;
  if (typeof raw === 'string') {
    const dateOnly = /^(\d{4})-(\d{2})-(\d{2})/.exec(raw.trim());
    // Pure YYYY-MM-DD strings stay exact; full ISO timestamps convert to local calendar date.
    if (dateOnly && raw.trim().length === 10) {
      return `${dateOnly[1]}-${dateOnly[2]}-${dateOnly[3]}`;
    }
  }
  const ms = parseTimestampMs(raw);
  if (ms === null) return null;
  return toLocalISODate(new Date(ms));
}

export function formatDateSafe(raw: unknown): string {
  const iso = extractISODate(raw);
  if (iso) {
    const [y, m, d] = iso.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    if (!Number.isNaN(dt.getTime())) {
      return dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    }
  }
  return raw ? String(raw) : '—';
}

export function formatDateTimeSafe(raw: unknown): string {
  const ms = parseTimestampMs(raw);
  if (ms === null) return '—';
  const dt = new Date(ms);
  return dt.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatRelativeAge(raw: unknown): string {
  const ms = parseTimestampMs(raw);
  if (ms === null) return '';
  const diffSec = Math.round((Date.now() - ms) / 1000);
  if (diffSec < 60) return 'just now';
  const diffMin = Math.round(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.round(diffHr / 24);
  if (diffDays <= 14) return `${diffDays}d ago`;
  return formatDateSafe(raw);
}

export function getEffectiveDocType(item: HistoryRecord): DocType {
  if (item.docType === 'quote' || item.docType === 'receipt' || item.docType === 'invoice') {
    return item.docType;
  }
  return 'invoice';
}

export function getRecordSubtotal(item: HistoryRecord): number {
  if (typeof item.subtotal === 'number' && Number.isFinite(item.subtotal)) {
    return item.subtotal;
  }
  if (item.isPackageDoc && Array.isArray(item.packageSets)) {
    return item.packageSets.reduce((sum, s) => sum + computePackageSetSubtotal(s), 0);
  }
  if (Array.isArray(item.items)) {
    return item.items.reduce(
      (sum, it) => sum + (Number(it?.quantity) || 0) * (Number(it?.unitPrice) || 0),
      0
    );
  }
  return 0;
}

export function getRecordTaxAmount(item: HistoryRecord): number {
  if (typeof item.taxAmount === 'number' && Number.isFinite(item.taxAmount)) {
    return item.taxAmount;
  }
  const rate = Number(item.taxRate) || 0;
  return rate > 0 ? getRecordSubtotal(item) * rate : 0;
}

export function getRecordValue(item: HistoryRecord): number {
  if (getEffectiveDocType(item) === 'receipt') {
    return Number(item.payment?.amount) || 0;
  }
  if (item.useCustomTotal && typeof item.customTotal === 'number' && Number.isFinite(item.customTotal)) {
    return item.customTotal;
  }
  if (typeof item.totalAmount === 'number' && Number.isFinite(item.totalAmount)) {
    return item.totalAmount;
  }
  return getRecordSubtotal(item) + getRecordTaxAmount(item);
}

export function getClientDisplayName(item: HistoryRecord): string {
  const name = (item.client?.name || '').trim();
  if (!name) return 'Unnamed Client';
  return item.client?.title ? `${item.client.title}. ${name}` : name;
}

export function getTypeLabel(item: HistoryRecord): string {
  const doc = getEffectiveDocType(item);
  const docLabel = doc === 'quote' ? 'Quote' : doc === 'receipt' ? 'Receipt' : 'Invoice';
  if (item.isPackageDoc) {
    const tier = item.packageTier === 'premium' ? 'Premium' : 'Elite';
    return `${tier} ${docLabel}`;
  }
  return docLabel;
}

export function getTypeBadgeClass(item: HistoryRecord): string {
  if (item.isPackageDoc) return item.packageTier === 'premium' ? 'is-pkg-premium' : 'is-pkg-elite';
  const doc = getEffectiveDocType(item);
  if (doc === 'quote') return 'is-quote';
  if (doc === 'receipt') return 'is-receipt';
  return 'is-invoice';
}

export function getThemeKey(item: HistoryRecord): string {
  if (item.isPackageDoc) {
    return item.packageTier === 'premium' ? 'premiumPackage' : 'elitePackage';
  }
  return item.designStyle || 'legacy';
}

export function getThemeLabel(item: HistoryRecord): string {
  if (item.isPackageDoc) {
    return item.packageTier === 'premium' ? 'Premium Package' : 'Elite Package';
  }
  const style = item.designStyle as Exclude<DesignStyle, 'elitePackage' | 'premiumPackage'> | undefined;
  if (style && style in WEB_PDF_THEMES) {
    return WEB_PDF_THEMES[style].label;
  }
  if (item.designStyle === 'elitePackage') return 'Elite Package';
  if (item.designStyle === 'premiumPackage') return 'Premium Package';
  return 'Legacy Rose';
}

export function getEventLabel(item: HistoryRecord): string {
  if (!item.eventType) return '';
  return EVENT_META[item.eventType]?.label || item.eventType;
}

export function getRecordSummaryLine(item: HistoryRecord): string {
  const doc = getEffectiveDocType(item);
  if (doc === 'receipt') {
    const parts = [item.payment?.type, item.payment?.method, item.payment?.reference].filter(Boolean);
    return parts.length > 0 ? parts.join(' · ') : 'Payment Receipt';
  }
  if (item.isPackageDoc && Array.isArray(item.packageSets) && item.packageSets.length > 0) {
    const setCount = item.packageSets.length;
    const entryCount = item.packageSets.reduce((sum, s) => sum + normalizeSetEntries(s).length, 0);
    return `${setCount} set${setCount === 1 ? '' : 's'} · ${entryCount} entr${entryCount === 1 ? 'y' : 'ies'}`;
  }
  const items = Array.isArray(item.items)
    ? item.items.filter((it) => (it?.description || '').trim() !== '' || (Number(it?.unitPrice) || 0) > 0)
    : [];
  if (items.length === 0) return 'No line items';
  return `${items.length} item${items.length === 1 ? '' : 's'}`;
}

export function getDatePresetRange(
  preset: HistoryDatePreset,
  now = new Date()
): { from: string | null; to: string | null } {
  const year = now.getFullYear();
  const month = now.getMonth();
  const today = toLocalISODate(now);

  switch (preset) {
    case 'today':
      return { from: today, to: today };
    case '7d': {
      const start = new Date(year, month, now.getDate() - 6);
      return { from: toLocalISODate(start), to: today };
    }
    case '30d': {
      const start = new Date(year, month, now.getDate() - 29);
      return { from: toLocalISODate(start), to: today };
    }
    case 'thisMonth': {
      const start = new Date(year, month, 1);
      const end = new Date(year, month + 1, 0);
      return { from: toLocalISODate(start), to: toLocalISODate(end) };
    }
    case 'lastMonth': {
      const start = new Date(year, month - 1, 1);
      const end = new Date(year, month, 0);
      return { from: toLocalISODate(start), to: toLocalISODate(end) };
    }
    case 'thisYear':
      return { from: `${year}-01-01`, to: `${year}-12-31` };
    case 'all':
    case 'custom':
    default:
      return { from: null, to: null };
  }
}

export function resolveEffectiveDateBounds(filters: HistoryFilterState): { from: string | null; to: string | null } {
  let rawFrom: string | null = null;
  let rawTo: string | null = null;
  if (filters.datePreset === 'custom') {
    rawFrom = filters.dateFrom || null;
    rawTo = filters.dateTo || null;
  } else if (filters.datePreset !== 'all') {
    const presetRange = getDatePresetRange(filters.datePreset);
    rawFrom = presetRange.from;
    rawTo = presetRange.to;
  }

  if (rawFrom && rawTo && rawFrom > rawTo) {
    return { from: rawTo, to: rawFrom };
  }
  return { from: rawFrom, to: rawTo };
}

export function getTargetDateISO(item: HistoryRecord, field: HistoryDateField): string | null {
  switch (field) {
    case 'activityDate':
      return extractISODate(item.updatedAt) || extractISODate(item.createdAt) || extractISODate(item.invoiceDate);
    case 'dueDate':
      return getEffectiveDocType(item) === 'receipt'
        ? extractISODate(item.payment?.date)
        : extractISODate(item.dueDate);
    case 'invoiceDate':
    default:
      return extractISODate(item.invoiceDate) || extractISODate(item.payment?.date);
  }
}

function buildSearchBlob(item: HistoryRecord): string {
  const tokens: string[] = [
    item.client?.title || '',
    item.client?.name || '',
    item.client?.phone || '',
    item.client?.email || '',
    item.client?.address || '',
    item.invoiceNumber || '',
    item.docType || '',
    getTypeLabel(item),
    getThemeLabel(item),
    getEventLabel(item),
    item.packageBadge || '',
    item.payment?.method || '',
    item.payment?.type || '',
    item.payment?.reference || '',
    item.terms || '',
    item.notes || '',
  ];

  if (Array.isArray(item.items)) {
    for (const it of item.items) {
      if (it?.description) tokens.push(it.description);
    }
  }

  if (Array.isArray(item.packageSets)) {
    for (const s of item.packageSets) {
      if (s.title) tokens.push(s.title);
      for (const entry of normalizeSetEntries(s)) {
        if (entry.kind === 'single') {
          tokens.push(entry.name, entry.subtitle || '');
        } else {
          tokens.push(entry.label);
          for (const sub of entry.items) {
            tokens.push(sub.name, sub.subtitle || '');
          }
        }
      }
    }
  }

  return tokens.join(' ').toLowerCase();
}

export function matchesNonTabFilters(item: HistoryRecord, filters: HistoryFilterState): boolean {
  const q = filters.query.trim().toLowerCase();
  if (q) {
    const terms = q.split(/\s+/).filter(Boolean);
    const blob = buildSearchBlob(item);
    if (!terms.every((t) => blob.includes(t))) return false;
  }

  const { from, to } = resolveEffectiveDateBounds(filters);
  if (from || to) {
    const targetIso = getTargetDateISO(item, filters.dateField);
    if (!targetIso) return false;
    if (from && targetIso < from) return false;
    if (to && targetIso > to) return false;
  }

  if (filters.formatFilter === 'standard' && item.isPackageDoc) return false;
  if (filters.formatFilter === 'package' && !item.isPackageDoc) return false;
  if (filters.formatFilter === 'elite' && (!item.isPackageDoc || item.packageTier === 'premium')) return false;
  if (filters.formatFilter === 'premium' && (!item.isPackageDoc || item.packageTier !== 'premium')) return false;

  if (filters.eventFilter === 'unspecified' && item.eventType) return false;
  if (filters.eventFilter !== 'all' && filters.eventFilter !== 'unspecified' && item.eventType !== filters.eventFilter) {
    return false;
  }

  if (filters.themeFilter !== 'all' && getThemeKey(item) !== filters.themeFilter) {
    return false;
  }

  if (filters.paymentMethod !== 'all') {
    const method = (item.payment?.method || '').trim().toLowerCase();
    if (method !== filters.paymentMethod.trim().toLowerCase()) return false;
  }

  if (filters.paymentType !== 'all') {
    if (item.payment?.type !== filters.paymentType) return false;
  }

  const minTrim = filters.minAmount.trim();
  const maxTrim = filters.maxAmount.trim();
  if (minTrim !== '' || maxTrim !== '') {
    const val = getRecordValue(item);
    if (minTrim !== '') {
      const minNum = Number(minTrim);
      if (Number.isFinite(minNum) && val < minNum) return false;
    }
    if (maxTrim !== '') {
      const maxNum = Number(maxTrim);
      if (Number.isFinite(maxNum) && val > maxNum) return false;
    }
  }

  return true;
}

export function matchesTabFilter(item: HistoryRecord, tab: HistoryTabFilter): boolean {
  const doc = getEffectiveDocType(item);
  if (tab === 'packages') return Boolean(item.isPackageDoc);
  if (tab === 'quote') return doc === 'quote';
  if (tab === 'invoice') return doc === 'invoice';
  if (tab === 'receipt') return doc === 'receipt';
  return true;
}

function getActivityMs(item: HistoryRecord): number {
  return (
    parseTimestampMs(item.updatedAt) ??
    parseTimestampMs(item.createdAt) ??
    parseTimestampMs(item.invoiceDate) ??
    0
  );
}

function getDocDateMs(item: HistoryRecord): number {
  return (
    parseTimestampMs(item.invoiceDate) ??
    parseTimestampMs(item.payment?.date) ??
    parseTimestampMs(item.createdAt) ??
    0
  );
}

export function sortHistoryRecords(records: HistoryRecord[], sortBy: HistorySortBy): HistoryRecord[] {
  const copy = [...records];
  copy.sort((a, b) => {
    switch (sortBy) {
      case 'dateDesc':
        return getDocDateMs(b) - getDocDateMs(a) || getActivityMs(b) - getActivityMs(a);
      case 'dateAsc':
        return getDocDateMs(a) - getDocDateMs(b) || getActivityMs(a) - getActivityMs(b);
      case 'amountDesc':
        return getRecordValue(b) - getRecordValue(a) || getActivityMs(b) - getActivityMs(a);
      case 'amountAsc':
        return getRecordValue(a) - getRecordValue(b) || getActivityMs(b) - getActivityMs(a);
      case 'clientAsc':
        return getClientDisplayName(a).localeCompare(getClientDisplayName(b), 'en-IN', { sensitivity: 'base' });
      case 'numberAsc':
        return String(a.invoiceNumber || '').localeCompare(String(b.invoiceNumber || ''), 'en-IN', {
          numeric: true,
          sensitivity: 'base',
        });
      case 'recent':
      default:
        return getActivityMs(b) - getActivityMs(a);
    }
  });
  return copy;
}

export function countDetailedFilters(filters: HistoryFilterState): number {
  let count = 0;
  if (filters.datePreset !== 'all') count += 1;
  if (filters.formatFilter !== 'all') count += 1;
  if (filters.eventFilter !== 'all') count += 1;
  if (filters.themeFilter !== 'all') count += 1;
  if (filters.paymentMethod !== 'all') count += 1;
  if (filters.paymentType !== 'all') count += 1;
  if (filters.minAmount.trim() !== '' || filters.maxAmount.trim() !== '') count += 1;
  return count;
}

export interface ActiveFilterChip {
  key: string;
  label: string;
  patch: Partial<HistoryFilterState>;
}

const DATE_PRESET_LABELS: Record<HistoryDatePreset, string> = {
  all: 'All Dates',
  today: 'Today',
  '7d': 'Last 7 Days',
  '30d': 'Last 30 Days',
  thisMonth: 'This Month',
  lastMonth: 'Last Month',
  thisYear: 'This Year',
  custom: 'Custom Range',
};

const DATE_FIELD_SHORT: Record<HistoryDateField, string> = {
  invoiceDate: 'Doc Date',
  activityDate: 'Saved Date',
  dueDate: 'Due / Valid',
};

export function describeActiveFilters(filters: HistoryFilterState): ActiveFilterChip[] {
  const chips: ActiveFilterChip[] = [];

  if (filters.query.trim()) {
    chips.push({
      key: 'query',
      label: `Search: "${filters.query.trim()}"`,
      patch: { query: '' },
    });
  }

  if (filters.tab !== 'all') {
    const tabNames: Record<Exclude<HistoryTabFilter, 'all'>, string> = {
      quote: 'Quotes',
      invoice: 'Invoices',
      receipt: 'Receipts',
      packages: 'Packages',
    };
    chips.push({
      key: 'tab',
      label: `Type: ${tabNames[filters.tab]}`,
      patch: { tab: 'all' },
    });
  }

  if (filters.datePreset !== 'all') {
    const { from, to } = resolveEffectiveDateBounds(filters);
    const fieldPrefix = filters.dateField !== 'invoiceDate' ? `${DATE_FIELD_SHORT[filters.dateField]} · ` : '';
    let rangeText = DATE_PRESET_LABELS[filters.datePreset];
    if (filters.datePreset === 'custom') {
      if (from && to) rangeText = `${formatDateSafe(from)} – ${formatDateSafe(to)}`;
      else if (from) rangeText = `From ${formatDateSafe(from)}`;
      else if (to) rangeText = `Until ${formatDateSafe(to)}`;
    }
    chips.push({
      key: 'date',
      label: `${fieldPrefix}${rangeText}`,
      patch: { datePreset: 'all', dateFrom: null, dateTo: null, dateField: 'invoiceDate' },
    });
  }

  if (filters.formatFilter !== 'all') {
    const fmtLabels: Record<Exclude<HistoryFormatFilter, 'all'>, string> = {
      standard: 'Standard Docs',
      package: 'All Packages',
      elite: 'Elite Package',
      premium: 'Premium Package',
    };
    chips.push({
      key: 'format',
      label: `Format: ${fmtLabels[filters.formatFilter]}`,
      patch: { formatFilter: 'all' },
    });
  }

  if (filters.eventFilter !== 'all') {
    const label =
      filters.eventFilter === 'unspecified'
        ? 'Unspecified'
        : EVENT_META[filters.eventFilter]?.label || filters.eventFilter;
    chips.push({
      key: 'event',
      label: `Occasion: ${label}`,
      patch: { eventFilter: 'all' },
    });
  }

  if (filters.themeFilter !== 'all') {
    const themeLabel =
      filters.themeFilter === 'elitePackage'
        ? 'Elite Package'
        : filters.themeFilter === 'premiumPackage'
          ? 'Premium Package'
          : WEB_PDF_THEMES[filters.themeFilter as Exclude<DesignStyle, 'elitePackage' | 'premiumPackage'>]?.label ||
            filters.themeFilter;
    chips.push({
      key: 'theme',
      label: `Theme: ${themeLabel}`,
      patch: { themeFilter: 'all' },
    });
  }

  if (filters.paymentMethod !== 'all') {
    chips.push({
      key: 'paymentMethod',
      label: `Method: ${filters.paymentMethod}`,
      patch: { paymentMethod: 'all' },
    });
  }

  if (filters.paymentType !== 'all') {
    chips.push({
      key: 'paymentType',
      label: `Payment: ${filters.paymentType}`,
      patch: { paymentType: 'all' },
    });
  }

  const minTrim = filters.minAmount.trim();
  const maxTrim = filters.maxAmount.trim();
  if (minTrim !== '' || maxTrim !== '') {
    let label = 'Amount: ';
    if (minTrim && maxTrim) label += `${formatCurrencyIN(minTrim)} – ${formatCurrencyIN(maxTrim)}`;
    else if (minTrim) label += `≥ ${formatCurrencyIN(minTrim)}`;
    else label += `≤ ${formatCurrencyIN(maxTrim)}`;
    chips.push({
      key: 'amount',
      label,
      patch: { minAmount: '', maxAmount: '' },
    });
  }

  return chips;
}

function escapeCsvCell(raw: unknown): string {
  let text = raw === null || raw === undefined ? '' : String(raw);
  // Neutralize spreadsheet formula triggers on untrusted text values
  if (typeof raw === 'string' && /^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function exportHistoryToCsv(records: HistoryRecord[]): void {
  const headers = [
    'Document Number',
    'Document Type',
    'Format',
    'Design Theme',
    'Event Occasion',
    'Client Name',
    'Client Phone',
    'Client Email',
    'Client Address',
    'Document Date',
    'Due / Valid Date',
    'Subtotal (INR)',
    'Tax Rate (%)',
    'Tax Amount (INR)',
    'Total / Paid Amount (INR)',
    'Payment Type',
    'Payment Method',
    'Payment Reference',
    'Received Date',
    'Summary',
    'Saved At',
    'Last Updated',
  ];

  const rows = records.map((item) => {
    const doc = getEffectiveDocType(item);
    const subtotal = doc === 'receipt' ? '' : getRecordSubtotal(item);
    const taxRatePct = doc === 'invoice' && item.taxRate ? Math.round(Number(item.taxRate) * 10000) / 100 : 0;
    const taxAmt = doc === 'invoice' ? getRecordTaxAmount(item) : '';
    const amount = getRecordValue(item);

    return [
      item.invoiceNumber || '',
      getTypeLabel(item),
      item.isPackageDoc ? `${item.packageTier === 'premium' ? 'Premium' : 'Elite'} Package` : 'Standard',
      getThemeLabel(item),
      getEventLabel(item),
      getClientDisplayName(item),
      item.client?.phone || '',
      item.client?.email || '',
      item.client?.address || '',
      extractISODate(item.invoiceDate) || '',
      extractISODate(item.dueDate) || '',
      subtotal,
      doc === 'invoice' ? taxRatePct : '',
      taxAmt,
      amount,
      item.payment?.type || '',
      item.payment?.method || '',
      item.payment?.reference || '',
      extractISODate(item.payment?.date) || '',
      getRecordSummaryLine(item),
      item.createdAt || '',
      item.updatedAt || '',
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  const csvContent = '\uFEFF' + [headers.map(escapeCsvCell).join(','), ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `m-decorator-history-${toLocalISODate(new Date())}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
