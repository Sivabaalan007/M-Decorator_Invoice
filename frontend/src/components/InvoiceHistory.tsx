import React, { useEffect, useState } from 'react';
import { Download, FileText, FileCheck, FileOutput, Share2 } from 'lucide-react';
import { auth } from '../auth/firebase';
import { API_BASE } from '../config';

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

  useEffect(() => {
    const fetchHistory = async () => {
      if (!auth.currentUser) {
        setLoading(false);
        return;
      }
      try {
        const token = await auth.currentUser.getIdToken();
        const res = await fetch(`${API_BASE.replace(/\/$/, '')}/api/invoices`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (!res.ok) throw new Error('Failed to fetch history from API');
        
        const data = await res.json();
        
        // Sort in JS to avoid requiring a custom Firestore composite index
        data.sort((a: any, b: any) => {
          const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
          const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
          return timeB - timeA;
        });

        setHistory(data);
      } catch (err) {
        console.error('Error fetching history:', err);
        showSnack('Failed to load history from database.', 'error');
      } finally {
        setLoading(false);
      }
    };
    fetchHistory();
  }, [showSnack]);

  const downloadPdf = async (item: any) => {
    setDownloading(item.id);
    try {
      const token = await auth.currentUser?.getIdToken?.();
      const encodedPayload = btoa(encodeURIComponent(JSON.stringify(item)));
      const res = await fetch(`${API_BASE.replace(/\/$/, '')}/api/generate-pdf`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ encodedPayload, skipSave: true })
      });
      if (!res.ok) throw new Error('Download failed');
      
      const json = await res.json();
      if (!json.ok) throw new Error('Download failed');
      const byteCharacters = atob(json.data);
      const byteNumbers = new Array(byteCharacters.length);
      for (let i = 0; i < byteCharacters.length; i++) byteNumbers[i] = byteCharacters.charCodeAt(i);
      const blob = new Blob([new Uint8Array(byteNumbers)], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = json.filename || `${item.docType || 'invoice'}-${(item.invoiceNumber || 'download').replace(/-tn$/i, '-TN')}.pdf`;
      document.body.appendChild(a);
      a.click();
      
      setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1500);
      showSnack('PDF downloaded successfully.', 'success');
    } catch (err) {
      showSnack('Failed to download PDF.', 'error');
    } finally {
      setDownloading(null);
    }
  };

  const sharePdf = async (item: any) => {
    setSharing(item.id);
    try {
      const token = await auth.currentUser?.getIdToken?.();
      const encodedPayload = btoa(encodeURIComponent(JSON.stringify(item)));
      const res = await fetch(`${API_BASE.replace(/\/$/, '')}/api/generate-pdf`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ encodedPayload, skipSave: true })
      });
      if (!res.ok) throw new Error('Generation failed');
      
      const json = await res.json();
      if (!json.ok) throw new Error('Generation failed');
      const byteCharacters = atob(json.data);
      const byteNumbers = new Array(byteCharacters.length);
      for (let i = 0; i < byteCharacters.length; i++) byteNumbers[i] = byteCharacters.charCodeAt(i);
      const blob = new Blob([new Uint8Array(byteNumbers)], { type: 'application/pdf' });
      
      const filename = json.filename || `${item.docType || 'invoice'}-${(item.invoiceNumber || 'download').replace(/-tn$/i, '-TN')}.pdf`;
      const file = new File([blob], filename, { type: 'application/pdf' });

      let shared = false;
      if (navigator.share) {
        const canShareFile = navigator.canShare ? navigator.canShare({ files: [file] }) : true;
        if (canShareFile) {
          try {
            await navigator.share({
              files: [file],
              title: filename,
              text: `Please find attached your ${item.docType || 'document'} from M DECORATOR. Kindly review and let us know if you have any questions.`
            });
            showSnack('Shared successfully.', 'success');
            shared = true;
          } catch (e: any) {
            if (e.name !== 'AbortError') {
              setReadyShareFile(file);
              return;
            } else {
              return;
            }
          }
        } else {
          showSnack('Direct file sharing is not supported on this device. Downloading instead...', 'warning');
        }
      } else {
        showSnack('Direct file sharing is not supported on this device. Downloading instead...', 'warning');
      }

      if (!shared) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1500);
      }
    } catch (err) {
      showSnack('Failed to share PDF.', 'error');
    } finally {
      setSharing(null);
    }
  };

  if (loading) {
    return (
      <div style={{ padding: '60px 20px', textAlign: 'center', color: 'var(--muted)' }}>
        <div style={{ display: 'inline-block', width: '32px', height: '32px', border: '3px solid var(--border)', borderTopColor: 'var(--accent)', borderRadius: '50%', animation: 'spin 1s linear infinite', marginBottom: '16px' }} />
        <div>Loading history...</div>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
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
      <h2 style={{ marginBottom: '16px', fontSize: 'clamp(16px, 4vw, 18px)', color: 'var(--fg)' }}>Your Document History</h2>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {history.map(item => (
          <div key={item.id} style={{
            display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px',
            padding: '16px', background: 'var(--surface)', border: '1px solid var(--border)',
            borderRadius: '12px', boxShadow: '0 2px 10px oklch(23% 0.025 50 / 0.06)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', minWidth: 0, flex: '1 1 220px' }}>
              <div style={{ padding: '12px', background: 'var(--accent-soft)', border: '1px solid var(--border)', borderRadius: '10px', color: 'var(--fg)', flexShrink: 0 }}>
                {item.docType === 'quote' ? <FileText size={24} aria-hidden /> : item.docType === 'receipt' ? <FileCheck size={24} aria-hidden /> : <FileOutput size={24} aria-hidden />}
              </div>
              <div>
                <div style={{ fontWeight: 600, fontSize: 'clamp(14px, 3.5vw, 15px)', color: 'var(--fg)' }}>
                  {item.client?.name || 'Unknown Client'} <span style={{ color: 'var(--subtle)', fontWeight: 400, marginLeft: '6px' }}>({item.invoiceNumber})</span>
                </div>
                <div style={{ fontSize: 'clamp(12px, 3vw, 13px)', color: 'var(--muted)', marginTop: '6px', fontVariantNumeric: 'tabular-nums' }}>
                  {formatDateSafe(item.invoiceDate)} &middot; {item.docType?.toUpperCase()}
                  {item.docType !== 'receipt' && item.items && ` · ${item.items.length} items`}
                  {item.docType !== 'receipt' && item.totalAmount !== undefined && ` · ${formatCurrencyIN(item.totalAmount)}`}
                  {item.docType === 'receipt' && item.payment && ` · ${formatCurrencyIN(item.payment.amount)}`}
                </div>
              </div>
            </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
            <button onClick={() => sharePdf(item)} disabled={sharing === item.id || downloading === item.id} className="secondary-btn" style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 12px' }} title="Share Directly">
              <Share2 size={16} />
              <span style={{ fontSize: 'clamp(12px, 3vw, 13px)' }}>{sharing === item.id ? '...' : 'Share'}</span>
            </button>
            <button onClick={() => downloadPdf(item)} disabled={downloading === item.id || sharing === item.id} className="secondary-btn" style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 12px' }}>
              <Download size={16} />
              <span style={{ fontSize: 'clamp(12px, 3vw, 13px)' }}>{downloading === item.id ? '...' : 'Save'}</span>
            </button>
          </div>
          </div>
        ))}
      </div>
      {readyShareFile && (
        <div className="modal-overlay">
          <div className="modal-dialog" style={{ textAlign: 'center', padding: '24px' }}>
            <h3 style={{ marginBottom: '12px', fontSize: '18px', color: 'var(--fg)' }}>Document Ready to Share</h3>
            <p style={{ marginBottom: '20px', color: 'var(--muted)', fontSize: '14px' }}>
              The PDF has been generated successfully. Tap below to share it directly via WhatsApp, Email, etc.
            </p>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
              <button type="button" className="secondary-btn" onClick={() => setReadyShareFile(null)}>Cancel</button>
              <button 
                type="button" 
                style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'var(--fg)', color: 'var(--accent)', border: 'none', padding: '8px 16px', borderRadius: '8px', cursor: 'pointer', fontWeight: 600 }}
                onClick={() => {
                if (navigator.share) {
                  navigator.share({
                    files: [readyShareFile],
                    title: readyShareFile.name,
                    text: `Please find attached your document from M DECORATOR. Kindly review and let us know if you have any questions.`
                  }).catch(() => {});
                }
                setReadyShareFile(null);
              }}>
                <Share2 size={16} /> Share Now
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}