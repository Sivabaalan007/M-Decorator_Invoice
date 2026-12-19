import React, { useEffect, useState } from 'react';
import { Download, FileCheck, FileOutput, FileText, Share2 } from 'lucide-react';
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
}

const IN_CURRENCY = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });
function formatCurrencyIN(value: unknown): string {
  const n = Number(value);
  return IN_CURRENCY.format(Number.isFinite(n) ? n : 0);
}
function formatDateSafe(iso: unknown): string {
  if (!iso) return '-';
  const d = new Date(String(iso));
  return Number.isNaN(d.getTime()) ? String(iso) : d.toLocaleDateString('en-IN');
}

export default function InvoiceHistory({ showSnack }: InvoiceHistoryProps) {
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState<string | null>(null);
  const [sharing, setSharing] = useState<string | null>(null);
  const [readyShareFile, setReadyShareFile] = useState<File | null>(null);
  const [readyShareDocType, setReadyShareDocType] = useState<string>('document');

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

        // Sort in JS to avoid requiring a custom Firestore composite index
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
      if (outcome === 'cancelled') {
        return;
      }
      if (outcome === 'gesture-expired') {
        setReadyShareDocType(docLabel);
        setReadyShareFile(file);
        return;
      }

      showSnack('Direct file sharing is not supported on this device. Downloading instead...', 'warning');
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
      <div style={{ padding: '60px 20px', textAlign: 'center', color: 'var(--muted)' }}>
        <div
          style={{
            display: 'inline-block',
            width: '32px',
            height: '32px',
            border: '3px solid var(--border)',
            borderTopColor: 'var(--accent)',
            borderRadius: '50%',
            animation: 'spin 1s linear infinite',
            marginBottom: '16px',
          }}
        />
        <div>Loading history...</div>
      </div>
    );
  }

  if (history.length === 0) {
    return (
      <div style={{ padding: '60px 20px', textAlign: 'center', color: 'var(--muted)' }}>
        <FileText size={48} style={{ opacity: 0.2, margin: '0 auto 16px' }} />
        <div>No invoices or quotes found.</div>
      </div>
    );
  }

  return (
    <div style={{ marginTop: '20px', animation: 'fadeIn 0.3s' }}>
      <h2 style={{ marginBottom: '16px', fontSize: 'clamp(16px, 4vw, 18px)', color: 'var(--fg)' }}>
        Your Document History
      </h2>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {history.map((item) => (
          <div
            key={item.id}
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              padding: '16px',
              background: 'var(--surface)',
              border: '1px solid var(--border)',
              borderRadius: '12px',
              boxShadow: '0 2px 10px oklch(23% 0.025 50 / 0.06)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', minWidth: 0, flex: '1 1 220px' }}>
              <div
                style={{
                  padding: '12px',
                  background: 'var(--accent-soft)',
                  border: '1px solid var(--border)',
                  borderRadius: '10px',
                  color: 'var(--fg)',
                  flexShrink: 0,
                }}
              >
                {item.docType === 'quote' ? (
                  <FileText size={24} aria-hidden />
                ) : item.docType === 'receipt' ? (
                  <FileCheck size={24} aria-hidden />
                ) : (
                  <FileOutput size={24} aria-hidden />
                )}
              </div>
              <div style={{ minWidth: 0 }}>
                <div
                  style={{
                    fontWeight: 600,
                    fontSize: 'clamp(14px, 3.5vw, 15px)',
                    color: 'var(--fg)',
                    overflowWrap: 'anywhere',
                  }}
                >
                  {item.client?.name || 'Unknown Client'}{' '}
                  <span style={{ color: 'var(--subtle)', fontWeight: 400, marginLeft: '6px' }}>
                    ({item.invoiceNumber})
                  </span>
                </div>
                <div
                  style={{
                    fontSize: 'clamp(12px, 3vw, 13px)',
                    color: 'var(--muted)',
                    marginTop: '6px',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {formatDateSafe(item.invoiceDate)} &middot; {item.docType?.toUpperCase()}
                  {item.docType !== 'receipt' && item.items && ` · ${item.items.length} items`}
                  {item.docType !== 'receipt' && item.totalAmount !== undefined && ` · ${formatCurrencyIN(item.totalAmount)}`}
                  {item.docType === 'receipt' && item.payment && ` · ${formatCurrencyIN(item.payment.amount)}`}
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'flex-end', flex: '0 1 auto' }}>
              <button
                type="button"
                onClick={() => sharePdf(item)}
                disabled={sharing === item.id || downloading === item.id}
                className="secondary-btn"
                style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 14px' }}
                title="Share Directly"
              >
                <Share2 size={16} aria-hidden />
                <span style={{ fontSize: 'clamp(12px, 3vw, 13px)' }}>{sharing === item.id ? '...' : 'Share'}</span>
              </button>
              <button
                type="button"
                onClick={() => downloadPdf(item)}
                disabled={downloading === item.id || sharing === item.id}
                className="secondary-btn"
                style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 14px' }}
              >
                <Download size={16} aria-hidden />
                <span style={{ fontSize: 'clamp(12px, 3vw, 13px)' }}>{downloading === item.id ? '...' : 'Save'}</span>
              </button>
            </div>
          </div>
        ))}
      </div>
      <ShareReadyModal
        file={readyShareFile}
        docLabel={readyShareDocType}
        onClose={() => setReadyShareFile(null)}
        showSnack={showSnack}
      />
    </div>
  );
}
