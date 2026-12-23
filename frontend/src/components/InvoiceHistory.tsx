import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpDown,
  Calendar,
  ChevronDown,
  CopyPlus,
  Database,
  Download,
  FileCheck,
  FileOutput,
  FileSpreadsheet,
  FileText,
  Layers,
  Phone,
  RefreshCw,
  Search,
  Share2,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { EVENT_META, type EventType } from '@m-decorator/shared';
import { auth } from '../auth/firebase';
import { API_BASE } from '../config';
import {
  PDF_REQUEST_TIMEOUT_MS,
  base64ToPdfBlob,
  closePdfPlaceholder,
  detectPlatform,
  openPdfPlaceholder,
  triggerPdfDownload,
  trySharePdfFile,
} from '../utils/pdfDelivery';
import {
  DEFAULT_HISTORY_FILTERS,
  countDetailedFilters,
  describeActiveFilters,
  exportHistoryToCsv,
  formatCurrencyIN,
  formatDateSafe,
  formatRelativeAge,
  getClientDisplayName,
  getDatePresetRange,
  getEffectiveDocType,
  getEventLabel,
  getRecordSummaryLine,
  getRecordValue,
  getThemeKey,
  getThemeLabel,
  getTypeBadgeClass,
  getTypeLabel,
  matchesNonTabFilters,
  matchesTabFilter,
  resolveEffectiveDateBounds,
  sortHistoryRecords,
  type HistoryDateField,
  type HistoryDatePreset,
  type HistoryFilterState,
  type HistoryFormatFilter,
  type HistoryRecord,
  type HistorySortBy,
  type HistoryTabFilter,
} from '../utils/historyUtils';
import ConfirmDialog from './ConfirmDialog';
import DatePicker from './DatePicker';
import HistoryRecordDetails, { type HistoryLoadMode } from './HistoryRecordDetails';
import ShareReadyModal from './ShareReadyModal';

interface InvoiceHistoryProps {
  showSnack: (message: string, variant?: 'success' | 'error' | 'info' | 'warning') => void;
  onReuseDocument?: (record: HistoryRecord) => void;
  onLoadDocument?: (record: HistoryRecord, mode: HistoryLoadMode) => void;
  onStartNew?: () => void;
}

const EVENT_TYPE_KEYS = Object.keys(EVENT_META) as EventType[];

export default function InvoiceHistory({
  showSnack,
  onReuseDocument,
  onLoadDocument,
  onStartNew,
}: InvoiceHistoryProps) {
  const [history, setHistory] = useState<HistoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [downloading, setDownloading] = useState<string | null>(null);
  const [sharing, setSharing] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<HistoryRecord | null>(null);
  const [migrating, setMigrating] = useState(false);
  const [migrateConfirmOpen, setMigrateConfirmOpen] = useState(false);
  const [readyShareFile, setReadyShareFile] = useState<File | null>(null);
  const [readyShareDocType, setReadyShareDocType] = useState<string>('document');
  const [filters, setFilters] = useState<HistoryFilterState>(DEFAULT_HISTORY_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const fetchAbortRef = useRef<AbortController | null>(null);

  const loadHistory = useCallback(
    async (isManualRefresh = false) => {
      fetchAbortRef.current?.abort();
      const controller = new AbortController();
      fetchAbortRef.current = controller;
      let timedOut = false;
      const timeoutId = window.setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, PDF_REQUEST_TIMEOUT_MS);

      if (isManualRefresh) setRefreshing(true);
      else setLoading(true);

      if (!auth.currentUser) {
        setLoading(false);
        setRefreshing(false);
        window.clearTimeout(timeoutId);
        return;
      }

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        showSnack('You appear to be offline. Connect to load document history.', 'warning');
        setLoading(false);
        setRefreshing(false);
        window.clearTimeout(timeoutId);
        return;
      }

      try {
        const token = await auth.currentUser.getIdToken();
        const res = await fetch(`${API_BASE.replace(/\/$/, '')}/api/invoices`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        if (!res.ok) throw new Error('Failed to fetch history from API');

        const data = await res.json();
        const rows: HistoryRecord[] = Array.isArray(data) ? [...data] : [];
        if (!controller.signal.aborted) {
          setHistory(rows);
          if (isManualRefresh) showSnack(`Loaded ${rows.length} saved record${rows.length === 1 ? '' : 's'}.`, 'info');
        }
      } catch (err: unknown) {
        if (controller.signal.aborted && !timedOut) return;
        if (err instanceof Error && err.name === 'AbortError' && timedOut) {
          showSnack('History request timed out. Please try again.', 'error');
        } else {
          console.error('Error fetching history:', err);
          showSnack('Failed to load history from database.', 'error');
        }
      } finally {
        window.clearTimeout(timeoutId);
        if (!controller.signal.aborted || timedOut) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [showSnack]
  );

  useEffect(() => {
    void loadHistory(false);
    return () => {
      fetchAbortRef.current?.abort();
    };
  }, [loadHistory]);

  const updateFilters = useCallback((patch: Partial<HistoryFilterState>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetAllFilters = useCallback(() => {
    setFilters(DEFAULT_HISTORY_FILTERS);
  }, []);

  // Derive distinct options present in the loaded dataset
  const availableOptions = useMemo(() => {
    const themeMap = new Map<string, string>();
    const methodSet = new Set<string>();
    const eventCounts = new Map<EventType | 'unspecified', number>();
    const clientKeys = new Set<string>();

    for (const item of history) {
      themeMap.set(getThemeKey(item), getThemeLabel(item));
      const method = (item.payment?.method || '').trim();
      if (method) methodSet.add(method);

      if (item.eventType) {
        eventCounts.set(item.eventType, (eventCounts.get(item.eventType) || 0) + 1);
      } else {
        eventCounts.set('unspecified', (eventCounts.get('unspecified') || 0) + 1);
      }

      const clientId = (item.client?.phone || item.client?.name || '').trim().toLowerCase();
      if (clientId) clientKeys.add(clientId);
    }

    const themes = Array.from(themeMap.entries())
      .map(([id, label]) => ({ id, label }))
      .sort((a, b) => a.label.localeCompare(b.label));

    const paymentMethods = Array.from(methodSet).sort((a, b) => a.localeCompare(b));

    return { themes, paymentMethods, eventCounts, uniqueClients: clientKeys.size };
  }, [history]);

  // Overall dataset stats
  const stats = useMemo(() => {
    let quotes = 0;
    let invoices = 0;
    let receipts = 0;
    let packages = 0;
    let invoicedTotal = 0;
    let receiptTotal = 0;

    for (const item of history) {
      if (item.isPackageDoc) packages += 1;
      const doc = getEffectiveDocType(item);
      if (doc === 'quote') quotes += 1;
      else if (doc === 'receipt') {
        receipts += 1;
        receiptTotal += getRecordValue(item);
      } else {
        invoices += 1;
        invoicedTotal += getRecordValue(item);
      }
    }

    return {
      total: history.length,
      quotes,
      invoices,
      receipts,
      packages,
      standard: history.length - packages,
      invoicedTotal,
      receiptTotal,
    };
  }, [history]);

  const legacyCount = useMemo(() => history.filter((r) => r.isLegacyRecord).length, [history]);

  // Records matching search + date + detailed filters (used for dynamic tab counts)
  const nonTabMatched = useMemo(
    () => history.filter((item) => matchesNonTabFilters(item, filters)),
    [history, filters]
  );

  const tabCounts = useMemo(() => {
    let quotes = 0;
    let invoices = 0;
    let receipts = 0;
    let packages = 0;
    for (const item of nonTabMatched) {
      if (item.isPackageDoc) packages += 1;
      const doc = getEffectiveDocType(item);
      if (doc === 'quote') quotes += 1;
      else if (doc === 'receipt') receipts += 1;
      else invoices += 1;
    }
    return {
      all: nonTabMatched.length,
      quote: quotes,
      invoice: invoices,
      receipt: receipts,
      packages,
    };
  }, [nonTabMatched]);

  const filtered = useMemo(() => {
    const tabMatched = nonTabMatched.filter((item) => matchesTabFilter(item, filters.tab));
    return sortHistoryRecords(tabMatched, filters.sortBy);
  }, [nonTabMatched, filters.tab, filters.sortBy]);

  const filteredTotals = useMemo(() => {
    let invoiced = 0;
    let receipts = 0;
    for (const item of filtered) {
      const doc = getEffectiveDocType(item);
      if (doc === 'receipt') receipts += getRecordValue(item);
      else if (doc === 'invoice') invoiced += getRecordValue(item);
    }
    return { invoiced, receipts };
  }, [filtered]);

  const detailedFilterCount = useMemo(() => countDetailedFilters(filters), [filters]);
  const activeChips = useMemo(() => describeActiveFilters(filters), [filters]);
  const effectiveBounds = useMemo(() => resolveEffectiveDateBounds(filters), [filters]);

  const handleDatePresetChange = (nextPreset: HistoryDatePreset) => {
    if (nextPreset === 'custom') {
      const currentBounds = resolveEffectiveDateBounds(filters);
      updateFilters({
        datePreset: 'custom',
        dateFrom: currentBounds.from,
        dateTo: currentBounds.to,
      });
      setFiltersOpen(true);
      return;
    }
    updateFilters({
      datePreset: nextPreset,
      dateFrom: null,
      dateTo: null,
    });
  };

  const handleCustomDatePick = (bound: 'dateFrom' | 'dateTo', iso: string | null) => {
    const currentBounds = resolveEffectiveDateBounds(filters);
    const nextFrom = bound === 'dateFrom' ? iso : (filters.datePreset === 'custom' ? filters.dateFrom : currentBounds.from);
    const nextTo = bound === 'dateTo' ? iso : (filters.datePreset === 'custom' ? filters.dateTo : currentBounds.to);
    if (!nextFrom && !nextTo) {
      updateFilters({ datePreset: 'all', dateFrom: null, dateTo: null });
      return;
    }
    updateFilters({
      datePreset: 'custom',
      dateFrom: nextFrom,
      dateTo: nextTo,
    });
  };

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleRowClick = (e: React.MouseEvent<HTMLTableRowElement>, id: string) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, a, input, select, label')) return;
    toggleExpand(id);
  };

  const handleLoadRecord = (record: HistoryRecord, mode: HistoryLoadMode) => {
    if (onLoadDocument) {
      onLoadDocument(record, mode);
      return;
    }
    onReuseDocument?.(record);
  };

  const fetchItemPdf = async (item: HistoryRecord, signal: AbortSignal) => {
    const token = await auth.currentUser?.getIdToken?.();
    const encodedPayload = btoa(encodeURIComponent(JSON.stringify(item)));
    const res = await fetch(`${API_BASE.replace(/\/$/, '')}/api/generate-pdf`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ encodedPayload, skipSave: true }),
      signal,
    });
    if (!res.ok) throw new Error('Generation failed');

    const json = await res.json();
    if (!json.ok) throw new Error('Generation failed');
    const blob = base64ToPdfBlob(json.data);
    const filename =
      json.filename ||
      `${item.docType || 'invoice'}-${(item.invoiceNumber || 'download').replace(/-tn$/i, '-TN')}.pdf`;
    return { blob, filename };
  };

  const downloadPdf = async (item: HistoryRecord) => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      showSnack('You appear to be offline. Please check your connection and try again.', 'error');
      return;
    }
    const platform = detectPlatform();
    const popupRef = openPdfPlaceholder(platform);
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), PDF_REQUEST_TIMEOUT_MS);

    setDownloading(item.id);
    try {
      const { blob, filename } = await fetchItemPdf(item, controller.signal);
      triggerPdfDownload(blob, filename, popupRef, platform);
      showSnack('PDF downloaded successfully.', 'success');
    } catch (err: unknown) {
      closePdfPlaceholder(popupRef);
      if (err instanceof Error && err.name === 'AbortError') {
        showSnack('The request timed out. Please check your connection and try again.', 'error');
      } else {
        showSnack('Failed to download PDF.', 'error');
      }
    } finally {
      window.clearTimeout(timeoutId);
      setDownloading(null);
    }
  };

  const sharePdf = async (item: HistoryRecord) => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      showSnack('You appear to be offline. Please check your connection and try again.', 'error');
      return;
    }
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), PDF_REQUEST_TIMEOUT_MS);

    setSharing(item.id);
    try {
      const { blob, filename } = await fetchItemPdf(item, controller.signal);
      const file = new File([blob], filename, { type: 'application/pdf' });
      const docLabel = item.docType || 'document';
      const outcome = await trySharePdfFile(
        file,
        `Please find attached your ${docLabel} from M DECORATOR. Kindly review and let us know if you have any questions.`
      );

      if (outcome === 'shared') {
        showSnack('Shared successfully.', 'success');
        return;
      }
      if (outcome === 'cancelled') return;
      if (outcome === 'gesture-expired') {
        setReadyShareDocType(docLabel);
        setReadyShareFile(file);
        return;
      }

      showSnack('Direct file sharing is not supported on this device. Downloading instead…', 'warning');
      triggerPdfDownload(blob, filename);
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') {
        showSnack('The request timed out. Please check your connection and try again.', 'error');
      } else {
        showSnack('Failed to share PDF.', 'error');
      }
    } finally {
      window.clearTimeout(timeoutId);
      setSharing(null);
    }
  };

  const confirmDelete = async () => {
    const target = deleteTarget;
    if (!target) return;
    setDeleteTarget(null);

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      showSnack('You appear to be offline. Connect to delete records.', 'error');
      return;
    }
    if (!auth.currentUser) {
      showSnack('Please sign in to delete saved documents.', 'error');
      return;
    }

    setDeletingId(target.id);
    try {
      const token = await auth.currentUser.getIdToken();
      const res = await fetch(`${API_BASE.replace(/\/$/, '')}/api/invoices?id=${encodeURIComponent(target.id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        let errMsg = 'Failed to delete document.';
        try {
          const errJson = await res.json();
          if (errJson?.error) errMsg = errJson.error;
        } catch {
          // Ignore non-JSON errors
        }
        throw new Error(errMsg);
      }
      setHistory((prev) => prev.filter((row) => row.id !== target.id));
      setExpandedIds((prev) => {
        if (!prev.has(target.id)) return prev;
        const next = new Set(prev);
        next.delete(target.id);
        return next;
      });
      showSnack(`Deleted "${target.invoiceNumber || getClientDisplayName(target)}".`, 'success');
    } catch (err: unknown) {
      showSnack(err instanceof Error && err.message ? err.message : 'Could not delete document.', 'error');
    } finally {
      setDeletingId(null);
    }
  };

  const handleExportCsv = () => {
    if (filtered.length === 0) {
      showSnack('No matching records to export.', 'info');
      return;
    }
    exportHistoryToCsv(filtered);
    showSnack(`Exported ${filtered.length} record${filtered.length === 1 ? '' : 's'} to CSV.`, 'success');
  };

  const confirmMigrateDatabase = async () => {
    setMigrateConfirmOpen(false);
    if (migrating) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      showSnack('You appear to be offline. Connect to organize your database.', 'error');
      return;
    }
    if (!auth.currentUser) {
      showSnack('Please sign in to organize your database.', 'error');
      return;
    }

    setMigrating(true);
    try {
      const token = await auth.currentUser.getIdToken();
      const res = await fetch(`${API_BASE.replace(/\/$/, '')}/api/invoices?action=migrate`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        let errMsg = 'Failed to organize database.';
        try {
          const errJson = await res.json();
          if (errJson?.error) errMsg = errJson.error;
        } catch {
          // Ignore non-JSON error body
        }
        throw new Error(errMsg);
      }
      const data = (await res.json()) as {
        accountDocId?: string;
        migratedCount?: number;
        skippedCount?: number;
      };
      const moved = Number(data.migratedCount) || 0;
      const deduped = Number(data.skippedCount) || 0;
      const folderName = data.accountDocId ? ` under accounts/${data.accountDocId}` : '';
      showSnack(
        `Organized ${moved} record${moved === 1 ? '' : 's'}${deduped > 0 ? ` (${deduped} deduplicated)` : ''}${folderName}.`,
        'success'
      );
      await loadHistory(false);
    } catch (err: unknown) {
      showSnack(err instanceof Error && err.message ? err.message : 'Could not organize database.', 'error');
    } finally {
      setMigrating(false);
    }
  };

  if (loading) {
    return (
      <div className="history-state">
        <div className="history-spinner" aria-hidden="true" />
        <p>Loading document history…</p>
      </div>
    );
  }

  if (history.length === 0) {
    return (
      <div className="history-state history-empty">
        <div className="history-empty-icon" aria-hidden="true">
          <FileText size={28} />
        </div>
        <h2>No documents yet</h2>
        <p>Quotes, invoices, receipts, and packages you generate will appear here for quick re-sharing.</p>
        <div className="history-empty-actions">
          <button
            type="button"
            className="secondary-btn"
            onClick={() => loadHistory(true)}
            disabled={refreshing}
          >
            <RefreshCw size={15} aria-hidden="true" />
            <span>{refreshing ? 'Refreshing…' : 'Refresh'}</span>
          </button>
          {onStartNew && (
            <button type="button" className="btn-cta" onClick={onStartNew}>
              Create first document
            </button>
          )}
        </div>
      </div>
    );
  }

  const filterTabs: Array<{ id: HistoryTabFilter; label: string; count: number }> = [
    { id: 'all', label: 'All', count: tabCounts.all },
    { id: 'quote', label: 'Quotes', count: tabCounts.quote },
    { id: 'invoice', label: 'Invoices', count: tabCounts.invoice },
    { id: 'receipt', label: 'Receipts', count: tabCounts.receipt },
    { id: 'packages', label: 'Packages', count: tabCounts.packages },
  ];

  const hasAnyFilter = activeChips.length > 0;

  return (
    <div className="history-console">
      <div className="history-head">
        <div>
          <h1 className="page-title">Document History</h1>
          <p className="page-subtitle">
            Filter by date, occasion, client, payment, or theme, and inspect full saved records.
          </p>
        </div>
        <div className="history-head-actions">
          <button
            type="button"
            className="secondary-btn"
            onClick={() => loadHistory(true)}
            disabled={refreshing}
            title="Reload saved documents"
          >
            <RefreshCw size={15} className={refreshing ? 'is-spinning' : undefined} aria-hidden="true" />
            <span>{refreshing ? 'Refreshing…' : 'Refresh'}</span>
          </button>
          <button
            type="button"
            className="secondary-btn"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            title="Export filtered records as CSV"
          >
            <FileSpreadsheet size={15} aria-hidden="true" />
            <span>Export CSV</span>
          </button>
          {onStartNew && (
            <button type="button" className="btn-cta" onClick={onStartNew}>
              New Document
            </button>
          )}
        </div>
      </div>

      {/* Banner when older flat-collection documents can be moved into organized folders */}
      {legacyCount > 0 && (
        <div className="status-banner draft-banner" role="status">
          <span className="status-banner-msg">
            <Database size={15} aria-hidden="true" />{' '}
            <span>
              {legacyCount} older record{legacyCount === 1 ? '' : 's'} use flat UID-prefixed IDs. Organize them into
              categorized folders (quotes, invoices, receipts, packages) with readable date &amp; client IDs.
            </span>
          </span>
          <div className="status-banner-actions">
            <button
              type="button"
              onClick={() => setMigrateConfirmOpen(true)}
              disabled={migrating}
            >
              <Database size={14} aria-hidden="true" />
              <span>{migrating ? 'Organizing…' : 'Organize DB'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Summary metrics strictly derived from loaded records */}
      <div className="history-stats" aria-label="Document summary">
        <div className="history-stat">
          <span className="history-stat__label">Total Saved</span>
          <strong className="history-stat__value">{stats.total}</strong>
          <span className="history-stat__sub">
            {stats.packages} package{stats.packages === 1 ? '' : 's'} · {stats.standard} standard
          </span>
        </div>
        <div className="history-stat">
          <span className="history-stat__label">Quotes</span>
          <strong className="history-stat__value">{stats.quotes}</strong>
          <span className="history-stat__sub">
            {availableOptions.uniqueClients} unique client{availableOptions.uniqueClients === 1 ? '' : 's'}
          </span>
        </div>
        <div className="history-stat">
          <span className="history-stat__label">Invoiced Value</span>
          <strong className="history-stat__value">{formatCurrencyIN(stats.invoicedTotal)}</strong>
          <span className="history-stat__sub">
            Across {stats.invoices} invoice{stats.invoices === 1 ? '' : 's'}
          </span>
        </div>
        <div className="history-stat">
          <span className="history-stat__label">Receipts Collected</span>
          <strong className="history-stat__value">{formatCurrencyIN(stats.receiptTotal)}</strong>
          <span className="history-stat__sub">
            Across {stats.receipts} receipt{stats.receipts === 1 ? '' : 's'}
          </span>
        </div>
      </div>

      {/* Primary Search, Date Quick-Filter, Sort, and Detailed Filter Trigger */}
      <div className="history-controls-stack">
        <div className="history-toolbar">
          <div className="history-search">
            <Search size={16} className="history-search__icon" aria-hidden="true" />
            <input
              type="text"
              value={filters.query}
              onChange={(e) => updateFilters({ query: e.target.value })}
              placeholder="Search client, phone, doc #, occasion, theme, item…"
              aria-label="Search documents"
            />
            {filters.query && (
              <button
                type="button"
                className="history-search__clear"
                onClick={() => updateFilters({ query: '' })}
                aria-label="Clear search"
              >
                <X size={14} aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="history-toolbar-controls">
            <div className="history-select-wrap">
              <Calendar size={15} className="history-select-icon" aria-hidden="true" />
              <select
                aria-label="Filter by date range"
                value={filters.datePreset}
                onChange={(e) => handleDatePresetChange(e.target.value as HistoryDatePreset)}
              >
                <option value="all">All Dates</option>
                <option value="today">Today</option>
                <option value="7d">Last 7 Days</option>
                <option value="30d">Last 30 Days</option>
                <option value="thisMonth">This Month</option>
                <option value="lastMonth">Last Month</option>
                <option value="thisYear">This Year</option>
                <option value="custom">Custom Range…</option>
              </select>
            </div>

            <div className="history-select-wrap">
              <ArrowUpDown size={15} className="history-select-icon" aria-hidden="true" />
              <select
                aria-label="Sort documents"
                value={filters.sortBy}
                onChange={(e) => updateFilters({ sortBy: e.target.value as HistorySortBy })}
              >
                <option value="recent">Recently Saved</option>
                <option value="dateDesc">Doc Date (Newest)</option>
                <option value="dateAsc">Doc Date (Oldest)</option>
                <option value="amountDesc">Amount (High–Low)</option>
                <option value="amountAsc">Amount (Low–High)</option>
                <option value="clientAsc">Client (A–Z)</option>
                <option value="numberAsc">Doc Number</option>
              </select>
            </div>

            <button
              type="button"
              className={`secondary-btn history-filters-toggle${filtersOpen || detailedFilterCount > 0 ? ' is-active' : ''}`}
              aria-expanded={filtersOpen}
              onClick={() => setFiltersOpen((v) => !v)}
            >
              <SlidersHorizontal size={15} aria-hidden="true" />
              <span>Filters</span>
              {detailedFilterCount > 0 && <span className="history-filter-badge">{detailedFilterCount}</span>}
            </button>
          </div>
        </div>

        {/* Document Type Filter Tabs */}
        <div className="history-filters" role="tablist" aria-label="Filter by document type">
          {filterTabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={filters.tab === t.id}
              className={`history-filter-pill${filters.tab === t.id ? ' active' : ''}`}
              onClick={() => updateFilters({ tab: t.id })}
            >
              <span>{t.label}</span>
              <span className="history-filter-count">{t.count}</span>
            </button>
          ))}
        </div>

        {/* Collapsible Detailed Filter Panel */}
        {filtersOpen && (
          <section className="history-filter-panel" aria-label="Detailed filters">
            <div className="history-filter-panel__head">
              <div>
                <h2>Detailed Filters</h2>
                <p>Narrow records by date field, custom range, format, occasion, theme, payment, or amount.</p>
              </div>
              {filters.datePreset !== 'all' && filters.datePreset !== 'custom' && (
                <span className="optional-pill doc-tabular">
                  {effectiveBounds.from ? formatDateSafe(effectiveBounds.from) : '…'} –{' '}
                  {effectiveBounds.to ? formatDateSafe(effectiveBounds.to) : '…'}
                </span>
              )}
            </div>

            <div className="history-filter-grid">
              <label>
                Date Field
                <select
                  value={filters.dateField}
                  onChange={(e) => updateFilters({ dateField: e.target.value as HistoryDateField })}
                >
                  <option value="invoiceDate">Document Date</option>
                  <option value="activityDate">Saved / Updated Date</option>
                  <option value="dueDate">Due / Valid / Received Date</option>
                </select>
              </label>

              <div className="field-group">
                <label htmlFor="history-filter-from">From Date</label>
                <DatePicker
                  id="history-filter-from"
                  value={effectiveBounds.from}
                  max={filters.datePreset === 'custom' ? filters.dateTo || undefined : undefined}
                  onChange={(iso) => handleCustomDatePick('dateFrom', iso)}
                  placeholder="Start date"
                />
              </div>

              <div className="field-group">
                <label htmlFor="history-filter-to">To Date</label>
                <DatePicker
                  id="history-filter-to"
                  value={effectiveBounds.to}
                  min={filters.datePreset === 'custom' ? filters.dateFrom || undefined : undefined}
                  onChange={(iso) => handleCustomDatePick('dateTo', iso)}
                  placeholder="End date"
                />
              </div>

              <label>
                Document Format
                <select
                  value={filters.formatFilter}
                  onChange={(e) => updateFilters({ formatFilter: e.target.value as HistoryFormatFilter })}
                >
                  <option value="all">All Formats</option>
                  <option value="standard">Standard Documents</option>
                  <option value="package">All Packages</option>
                  <option value="elite">Elite Package</option>
                  <option value="premium">Premium Package</option>
                </select>
              </label>

              <label>
                Event Occasion
                <select
                  value={filters.eventFilter}
                  onChange={(e) =>
                    updateFilters({ eventFilter: e.target.value as HistoryFilterState['eventFilter'] })
                  }
                >
                  <option value="all">All Occasions</option>
                  {EVENT_TYPE_KEYS.map((key) => {
                    const count = availableOptions.eventCounts.get(key) || 0;
                    return (
                      <option key={key} value={key}>
                        {EVENT_META[key].label}
                        {count > 0 ? ` (${count})` : ''}
                      </option>
                    );
                  })}
                  <option value="unspecified">
                    Unspecified ({availableOptions.eventCounts.get('unspecified') || 0})
                  </option>
                </select>
              </label>

              <label>
                Design Theme
                <select
                  value={filters.themeFilter}
                  onChange={(e) => updateFilters({ themeFilter: e.target.value })}
                >
                  <option value="all">All Themes</option>
                  {availableOptions.themes.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Payment Method
                <select
                  value={filters.paymentMethod}
                  onChange={(e) => updateFilters({ paymentMethod: e.target.value })}
                >
                  <option value="all">All Methods</option>
                  {availableOptions.paymentMethods.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                  {!availableOptions.paymentMethods.includes('Online') && <option value="Online">Online</option>}
                  {!availableOptions.paymentMethods.includes('Cash') && <option value="Cash">Cash</option>}
                </select>
              </label>

              <label>
                Payment Type
                <select
                  value={filters.paymentType}
                  onChange={(e) =>
                    updateFilters({ paymentType: e.target.value as HistoryFilterState['paymentType'] })
                  }
                >
                  <option value="all">All Payment Types</option>
                  <option value="Advance">Advance</option>
                  <option value="Balance">Balance</option>
                </select>
              </label>

              <label>
                Min Amount (₹)
                <input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="100"
                  placeholder="e.g. 5000"
                  value={filters.minAmount}
                  onChange={(e) => updateFilters({ minAmount: e.target.value })}
                />
              </label>

              <label>
                Max Amount (₹)
                <input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="100"
                  placeholder="e.g. 150000"
                  value={filters.maxAmount}
                  onChange={(e) => updateFilters({ maxAmount: e.target.value })}
                />
              </label>
            </div>

            <div className="history-filter-panel__foot">
              <div className="history-filter-quick-dates">
                <span>Quick dates:</span>
                {(
                  [
                    ['today', 'Today'],
                    ['7d', '7D'],
                    ['thisMonth', 'This Month'],
                    ['lastMonth', 'Last Month'],
                  ] as Array<[HistoryDatePreset, string]>
                ).map(([presetId, label]) => {
                  const range = getDatePresetRange(presetId);
                  return (
                    <button
                      key={presetId}
                      type="button"
                      className={`history-chip-btn${filters.datePreset === presetId ? ' is-active' : ''}`}
                      onClick={() => handleDatePresetChange(filters.datePreset === presetId ? 'all' : presetId)}
                      title={range.from && range.to ? `${formatDateSafe(range.from)} – ${formatDateSafe(range.to)}` : label}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              <div className="history-filter-panel__actions">
                <button
                  type="button"
                  className="secondary-btn history-action-btn"
                  onClick={resetAllFilters}
                  disabled={!hasAnyFilter}
                >
                  Reset Filters
                </button>
                <button
                  type="button"
                  className="btn-cta history-action-btn"
                  onClick={() => setFiltersOpen(false)}
                >
                  Done
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Active Filter Chips */}
        {activeChips.length > 0 && (
          <div className="history-active-chips" aria-label="Active filters">
            {activeChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                className="history-active-chip"
                onClick={() => updateFilters(chip.patch)}
                title="Remove filter"
              >
                <span>{chip.label}</span>
                <X size={13} aria-hidden="true" />
              </button>
            ))}
            <button type="button" className="history-clear-all" onClick={resetAllFilters}>
              Clear all
            </button>
          </div>
        )}
      </div>

      {/* Results Summary Strip */}
      <div className="history-results-bar">
        <div className="history-results-bar__meta doc-tabular">
          <strong>
            Showing {filtered.length} of {history.length} document{history.length === 1 ? '' : 's'}
          </strong>
          {filtered.length > 0 && (filteredTotals.invoiced > 0 || filteredTotals.receipts > 0) && (
            <span className="history-results-bar__totals">
              {filteredTotals.invoiced > 0 && <> · Invoiced {formatCurrencyIN(filteredTotals.invoiced)}</>}
              {filteredTotals.receipts > 0 && <> · Receipts {formatCurrencyIN(filteredTotals.receipts)}</>}
            </span>
          )}
        </div>
        {expandedIds.size > 0 && (
          <button
            type="button"
            className="secondary-btn history-action-btn"
            onClick={() => setExpandedIds(new Set())}
          >
            Collapse all details
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="history-state history-empty">
          <p>No documents match your current search or filter criteria.</p>
          <button type="button" className="secondary-btn" onClick={resetAllFilters}>
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="history-table-wrap">
          <table className="history-table">
            <thead>
              <tr>
                <th>Client &amp; Contact</th>
                <th>Document &amp; Details</th>
                <th>Dates</th>
                <th className="col-num">Amount</th>
                <th className="col-actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => {
                const isBusy = downloading === item.id || sharing === item.id || deletingId === item.id;
                const isExpanded = expandedIds.has(item.id);
                const docType = getEffectiveDocType(item);
                const amountVal = getRecordValue(item);
                const eventLabel = getEventLabel(item);
                const themeLabel = getThemeLabel(item);
                const summaryLine = getRecordSummaryLine(item);
                const secondaryDateText =
                  docType === 'receipt'
                    ? item.payment?.date
                      ? `Paid ${formatDateSafe(item.payment.date)}`
                      : ''
                    : item.dueDate
                      ? `${docType === 'quote' ? 'Valid' : 'Due'} ${formatDateSafe(item.dueDate)}`
                      : item.updatedAt
                        ? `Updated ${formatRelativeAge(item.updatedAt)}`
                        : item.createdAt
                          ? `Saved ${formatRelativeAge(item.createdAt)}`
                          : '';

                const amountSub =
                  docType === 'receipt'
                    ? [item.payment?.type, item.payment?.method].filter(Boolean).join(' · ')
                    : item.useCustomTotal
                      ? 'Custom total'
                      : docType === 'invoice' && item.taxRate && Number(item.taxRate) > 0
                        ? `incl. ${Math.round(Number(item.taxRate) * 10000) / 100}% tax`
                        : '';

                const contactBits = [item.client?.phone, item.client?.address || item.client?.email].filter(Boolean);

                return (
                  <React.Fragment key={item.id}>
                    <tr
                      className={`history-row${isExpanded ? ' is-expanded' : ''}`}
                      onClick={(e) => handleRowClick(e, item.id)}
                    >
                      <td className="cell-client" data-label="Client">
                        <div className="history-client-wrap">
                          <span className={`history-doc-icon ${getTypeBadgeClass(item)}`} aria-hidden="true">
                            {item.isPackageDoc ? (
                              <Layers size={16} />
                            ) : docType === 'quote' ? (
                              <FileText size={16} />
                            ) : docType === 'receipt' ? (
                              <FileCheck size={16} />
                            ) : (
                              <FileOutput size={16} />
                            )}
                          </span>
                          <div className="history-client-text">
                            <div className="history-client-name">{getClientDisplayName(item)}</div>
                            <div className="history-client-meta">
                              {item.client?.phone ? (
                                <span className="history-meta-phone">
                                  <Phone size={11} aria-hidden="true" />
                                  <span>{item.client.phone}</span>
                                </span>
                              ) : (
                                <span>No phone</span>
                              )}
                              {contactBits.length > 1 && (
                                <span className="history-meta-truncate">
                                  · {item.client?.address || item.client?.email}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="cell-type" data-label="Document">
                        <div className="history-doc-cell">
                          <div className="history-badge-row">
                            <span className={`history-type-badge ${getTypeBadgeClass(item)}`}>
                              {getTypeLabel(item)}
                            </span>
                            {eventLabel && <span className="history-occasion-pill">{eventLabel}</span>}
                          </div>
                          <div className="history-doc-sub doc-tabular">
                            <span>{item.invoiceNumber || '—'}</span>
                            <span>· {themeLabel}</span>
                            <span>· {summaryLine}</span>
                          </div>
                        </div>
                      </td>

                      <td className="cell-date doc-tabular" data-label="Dates">
                        <div className="history-date-primary">{formatDateSafe(item.invoiceDate)}</div>
                        {secondaryDateText && <div className="history-date-sub">{secondaryDateText}</div>}
                      </td>

                      <td className="cell-num col-num doc-tabular" data-label="Amount">
                        <div className="history-amount-primary">
                          {docType === 'quote' && !item.isPackageDoc && amountVal === 0
                            ? '—'
                            : formatCurrencyIN(amountVal)}
                        </div>
                        {amountSub && <div className="history-amount-sub">{amountSub}</div>}
                      </td>

                      <td className="cell-actions col-actions">
                        <div className="history-row-actions">
                          <button
                            type="button"
                            className={`secondary-btn history-action-btn history-expand-btn${isExpanded ? ' is-open' : ''}`}
                            aria-expanded={isExpanded}
                            onClick={() => toggleExpand(item.id)}
                            title={isExpanded ? 'Hide full record details' : 'Show full record details'}
                          >
                            <ChevronDown size={14} className="history-expand-chevron" aria-hidden="true" />
                            <span>Details</span>
                          </button>
                          {(onLoadDocument || onReuseDocument) && (
                            <button
                              type="button"
                              className="secondary-btn history-action-btn"
                              onClick={() => handleLoadRecord(item, 'reuse')}
                              disabled={isBusy}
                              title="Load into editor as a new draft"
                            >
                              <CopyPlus size={14} aria-hidden="true" />
                              <span>Reuse</span>
                            </button>
                          )}
                          <button
                            type="button"
                            className="secondary-btn history-action-btn"
                            onClick={() => sharePdf(item)}
                            disabled={isBusy}
                            title="Share PDF"
                          >
                            <Share2 size={14} aria-hidden="true" />
                            <span>{sharing === item.id ? '…' : 'Share'}</span>
                          </button>
                          <button
                            type="button"
                            className="secondary-btn history-action-btn"
                            onClick={() => downloadPdf(item)}
                            disabled={isBusy}
                            title="Download PDF"
                          >
                            <Download size={14} aria-hidden="true" />
                            <span>{downloading === item.id ? '…' : 'PDF'}</span>
                          </button>
                        </div>
                      </td>
                    </tr>

                    {isExpanded && (
                      <tr className="history-detail-row">
                        <td colSpan={5} className="history-detail-cell">
                          <HistoryRecordDetails
                            item={item}
                            isBusy={isBusy}
                            isDeleting={deletingId === item.id}
                            downloading={downloading === item.id}
                            sharing={sharing === item.id}
                            onLoadDocument={onLoadDocument || onReuseDocument ? handleLoadRecord : undefined}
                            onShare={sharePdf}
                            onDownload={downloadPdf}
                            onRequestDelete={(rec) => setDeleteTarget(rec)}
                            showSnack={showSnack}
                          />
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Saved Document?"
        destructive
        confirmText="Delete"
        cancelText="Cancel"
        message={
          deleteTarget ? (
            <p style={{ margin: 0 }}>
              Permanently remove{' '}
              <strong>{deleteTarget.invoiceNumber || getTypeLabel(deleteTarget)}</strong> for{' '}
              <strong>{getClientDisplayName(deleteTarget)}</strong> from your saved history? This cannot be undone.
            </p>
          ) : (
            ''
          )
        }
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />

      <ConfirmDialog
        open={migrateConfirmOpen}
        title="Organize Database Structure?"
        confirmText="Organize Now"
        cancelText="Cancel"
        message={
          <p style={{ margin: 0 }}>
            Move <strong>{legacyCount}</strong> older document{legacyCount === 1 ? '' : 's'} into categorized
            folders (<code>quotes</code>, <code>invoices</code>, <code>receipts</code>, <code>packages</code>)
            with readable <code>YYYY-MM-DD__DOC-NO__client</code> IDs and searchable index fields. Original dates
            and contents are preserved.
          </p>
        }
        onCancel={() => setMigrateConfirmOpen(false)}
        onConfirm={() => void confirmMigrateDatabase()}
      />

      <ShareReadyModal
        file={readyShareFile}
        docLabel={readyShareDocType}
        onClose={() => setReadyShareFile(null)}
        showSnack={showSnack}
      />
    </div>
  );
}
