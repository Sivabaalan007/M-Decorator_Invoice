import React, { useEffect, useMemo, useState } from 'react';
import {
  CopyPlus,
  Download,
  FileCheck,
  FileOutput,
  FileText,
  Layers,
  Search,
  Share2,
  X,
} from 'lucide-react';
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
import ShareReadyModal from './ShareReadyModal';

interface InvoiceHistoryProps {
  showSnack: (message: string, variant?: 'success' | 'error' | 'info' | 'warning') => void;
  onReuseDocument?: (record: any) => void;
  onStartNew?: () => void;
}

type HistoryFilter = 'all' | 'quote' | 'invoice' | 'receipt' | 'packages';

const IN_CURRENCY = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });

function formatCurrencyIN(value: unknown): string {
  const n = Number(value);
  return IN_CURRENCY.format(Number.isFinite(n) ? n : 0);
}

function formatDateSafe(iso: unknown): string {
  if (!iso) return '—';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso));
  if (match) {
    const d = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    if (!Number.isNaN(d.getTime())) {
      return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    }
  }
  const d = new Date(String(iso));
  return Number.isNaN(d.getTime())
    ? String(iso)
    : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function getRecordValue(item: any): number {
  if (item.docType === 'receipt') return Number(item.payment?.amount) || 0;
  return Number(item.totalAmount) || 0;
}

function getTypeLabel(item: any): string {
  if (item.isPackageDoc) {
    const tier = item.packageTier === 'premium' ? 'Premium' : 'Elite';
    const doc = item.docType === 'invoice' ? 'Invoice' : item.docType === 'receipt' ? 'Receipt' : 'Quote';
    return `${tier} ${doc}`;
  }
  if (item.docType === 'quote') return 'Quote';
  if (item.docType === 'receipt') return 'Receipt';
  return 'Invoice';
}

function getTypeBadgeClass(item: any): string {
  if (item.isPackageDoc) return item.packageTier === 'premium' ? 'is-pkg-premium' : 'is-pkg-elite';
  if (item.docType === 'quote') return 'is-quote';
  if (item.docType === 'receipt') return 'is-receipt';
  return 'is-invoice';
}

export default function InvoiceHistory({ showSnack, onReuseDocument, onStartNew }: InvoiceHistoryProps) {
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState<string | null>(null);
  const [sharing, setSharing] = useState<string | null>(null);
  const [readyShareFile, setReadyShareFile] = useState<File | null>(null);
  const [readyShareDocType, setReadyShareDocType] = useState<string>('document');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<HistoryFilter>('all');

  useEffect(() => {
    let cancelled = false;
    let timedOut = false;
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, PDF_REQUEST_TIMEOUT_MS);

    const fetchHistory = async () => {
      if (!auth.currentUser) {
        if (!cancelled) setLoading(false);
        return;
      }
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        if (!cancelled) {
          showSnack('You appear to be offline. Connect to load document history.', 'warning');
          setLoading(false);
        }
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
        const rows = Array.isArray(data) ? [...data] : [];
        rows.sort((a: any, b: any) => {
          const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
          const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
          return timeB - timeA;
        });

        if (!cancelled) setHistory(rows);
      } catch (err: any) {
        if (cancelled) return;
        if (err?.name === 'AbortError') {
          if (timedOut) {
            showSnack('History request timed out. Please try again.', 'error');
          }
        } else {
          console.error('Error fetching history:', err);
          showSnack('Failed to load history from database.', 'error');
        }
      } finally {
        window.clearTimeout(timeoutId);
        if (!cancelled) setLoading(false);
      }
    };
    fetchHistory();
    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [showSnack]);

  const stats = useMemo(() => {
    let quotes = 0;
    let invoices = 0;
    let receipts = 0;
    let packages = 0;
    let invoicedTotal = 0;
    for (const item of history) {
      if (item.isPackageDoc) packages += 1;
      if (item.docType === 'quote') quotes += 1;
      else if (item.docType === 'receipt') receipts += 1;
      else {
        invoices += 1;
        invoicedTotal += getRecordValue(item);
      }
    }
    return { total: history.length, quotes, invoices, receipts, packages, invoicedTotal };
  }, [history]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return history.filter((item) => {
      if (filter === 'packages' && !item.isPackageDoc) return false;
      if (filter === 'quote' && item.docType !== 'quote') return false;
      if (filter === 'invoice' && item.docType !== 'invoice') return false;
      if (filter === 'receipt' && item.docType !== 'receipt') return false;
      if (!q) return true;
      const clientName = String(item.client?.name || '').toLowerCase();
      const invNo = String(item.invoiceNumber || '').toLowerCase();
      const docType = String(item.docType || '').toLowerCase();
      const phone = String(item.client?.phone || '').toLowerCase();
      return clientName.includes(q) || invNo.includes(q) || docType.includes(q) || phone.includes(q);
    });
  }, [history, filter, query]);

  const fetchItemPdf = async (item: any, signal: AbortSignal) => {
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

  const downloadPdf = async (item: any) => {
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
    } catch (err: any) {
      closePdfPlaceholder(popupRef);
      if (err?.name === 'AbortError') {
        showSnack('The request timed out. Please check your connection and try again.', 'error');
      } else {
        showSnack('Failed to download PDF.', 'error');
      }
    } finally {
      window.clearTimeout(timeoutId);
      setDownloading(null);
    }
  };

  const sharePdf = async (item: any) => {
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
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        showSnack('The request timed out. Please check your connection and try again.', 'error');
      } else {
        showSnack('Failed to share PDF.', 'error');
      }
    } finally {
      window.clearTimeout(timeoutId);
      setSharing(null);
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
        {onStartNew && (
          <button type="button" className="btn-cta" onClick={onStartNew}>
            Create first document
          </button>
        )}
      </div>
    );
  }

  const filterTabs: Array<{ id: HistoryFilter; label: string; count: number }> = [
    { id: 'all', label: 'All', count: stats.total },
    { id: 'quote', label: 'Quotes', count: stats.quotes },
    { id: 'invoice', label: 'Invoices', count: stats.invoices },
    { id: 'receipt', label: 'Receipts', count: stats.receipts },
    { id: 'packages', label: 'Packages', count: stats.packages },
  ];

  return (
    <div className="history-console">
      <div className="history-head">
        <div>
          <h1 className="page-title">Document History</h1>
          <p className="page-subtitle">Search, download, re-share, or load any saved record back into the editor.</p>
        </div>
        {onStartNew && (
          <button type="button" className="btn-cta" onClick={onStartNew}>
            New Document
          </button>
        )}
      </div>

      {/* Summary metrics strictly derived from loaded records */}
      <div className="history-stats" aria-label="Document summary">
        <div className="history-stat">
          <span className="history-stat__label">Total Saved</span>
          <strong className="history-stat__value">{stats.total}</strong>
        </div>
        <div className="history-stat">
          <span className="history-stat__label">Quotes</span>
          <strong className="history-stat__value">{stats.quotes}</strong>
        </div>
        <div className="history-stat">
          <span className="history-stat__label">Invoices</span>
          <strong className="history-stat__value">{stats.invoices}</strong>
        </div>
        <div className="history-stat">
          <span className="history-stat__label">Invoiced Value</span>
          <strong className="history-stat__value">{formatCurrencyIN(stats.invoicedTotal)}</strong>
        </div>
      </div>

      {/* Search + filter toolbar */}
      <div className="history-toolbar">
        <div className="history-search">
          <Search size={16} className="history-search__icon" aria-hidden="true" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by client name, number, or phone…"
            aria-label="Search documents"
          />
          {query && (
            <button
              type="button"
              className="history-search__clear"
              onClick={() => setQuery('')}
              aria-label="Clear search"
            >
              <X size={14} aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="history-filters" role="tablist" aria-label="Filter by document type">
          {filterTabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={filter === t.id}
              className={`history-filter-pill${filter === t.id ? ' active' : ''}`}
              onClick={() => setFilter(t.id)}
            >
              <span>{t.label}</span>
              <span className="history-filter-count">{t.count}</span>
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="history-state history-empty">
          <p>No documents match your current search or filter.</p>
          <button
            type="button"
            className="secondary-btn"
            onClick={() => {
              setQuery('');
              setFilter('all');
            }}
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="history-table-wrap">
          <table className="history-table">
            <thead>
              <tr>
                <th>Client &amp; Reference</th>
                <th>Type</th>
                <th>Date</th>
                <th className="col-num">Amount</th>
                <th className="col-actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => {
                const isBusy = downloading === item.id || sharing === item.id;
                const amountVal = getRecordValue(item);
                const itemCount = Array.isArray(item.items) ? item.items.length : 0;
                return (
                  <tr key={item.id}>
                    <td className="cell-client" data-label="Client">
                      <div className="history-client-wrap">
                        <span className={`history-doc-icon ${getTypeBadgeClass(item)}`} aria-hidden="true">
                          {item.isPackageDoc ? (
                            <Layers size={16} />
                          ) : item.docType === 'quote' ? (
                            <FileText size={16} />
                          ) : item.docType === 'receipt' ? (
                            <FileCheck size={16} />
                          ) : (
                            <FileOutput size={16} />
                          )}
                        </span>
                        <div className="history-client-text">
                          <div className="history-client-name">
                            {item.client?.name || 'Unnamed Client'}
                          </div>
                          <div className="history-client-meta">
                            <span>{item.invoiceNumber || '—'}</span>
                            {item.docType !== 'receipt' && itemCount > 0 && (
                              <span>· {itemCount} item{itemCount === 1 ? '' : 's'}</span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="cell-type" data-label="Type">
                      <span className={`history-type-badge ${getTypeBadgeClass(item)}`}>{getTypeLabel(item)}</span>
                    </td>
                    <td className="cell-date doc-tabular" data-label="Date">
                      {formatDateSafe(item.invoiceDate)}
                    </td>
                    <td className="cell-num col-num doc-tabular" data-label="Amount">
                      {item.docType === 'quote' && !item.isPackageDoc && amountVal === 0 ? '—' : formatCurrencyIN(amountVal)}
                    </td>
                    <td className="cell-actions col-actions">
                      <div className="history-row-actions">
                        {onReuseDocument && (
                          <button
                            type="button"
                            className="secondary-btn history-action-btn"
                            onClick={() => onReuseDocument(item)}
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
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <ShareReadyModal
        file={readyShareFile}
        docLabel={readyShareDocType}
        onClose={() => setReadyShareFile(null)}
        showSnack={showSnack}
      />
    </div>
  );
}
