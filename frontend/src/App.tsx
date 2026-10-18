import { createContext, Fragment, useEffect, useState } from 'react';
import { Controller, useFieldArray, useForm, FormProvider, useWatch } from 'react-hook-form';
import { Plus, Trash2, FileClock, ChevronLeft, Share2, WifiOff, X } from 'lucide-react';
import { auth } from './auth/firebase';
import InvoiceHistory from './components/InvoiceHistory';
import DatePicker from './components/DatePicker';
import DecoratorTemplateAccordion from './components/DecoratorTemplateAccordion';
import InvoiceItemsTable from './components/InvoiceItemsTable';
import Loader from './components/Loader';
import Snackbar from './components/Snackbar';
import { API_BASE, VENDOR } from './config';
import { useDraftAutosave } from './hooks/useDraftAutosave';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { EVENT_META } from '@m-decorator/shared';
import type { DocType, Invoice, DesignStyle, EventType } from '@m-decorator/shared';
const logo = typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL ? import.meta.env.BASE_URL + 'mlogo.png' : '/mlogo.png';
import './styles/mystyle.css';
export const FieldArrayContext = createContext<{
  fields: any[];
  append: (value: any | any[]) => void;
  remove: (index?: number | number[]) => void;
  replace: (value: any | any[]) => void;
} | null>(null);

type InvoiceForm = Invoice;

const generateInvoiceNumber = () => {
  const d = new Date();
  return `INV-${d.getFullYear()}-${String(Math.floor(Math.random() * 10000)).padStart(4, '0')}`;
};

const defaultValues: InvoiceForm = {
  invoiceNumber: generateInvoiceNumber(),
  invoiceDate: new Date().toISOString().slice(0, 10),
  dueDate: '',
  docType: 'quote',
  designStyle: 'legacy',
  company: { name: VENDOR.name, address: VENDOR.address, phone: VENDOR.phone, email: VENDOR.email },
  client: { title: undefined, name: '', address: '', phone: '', email: '' },
  items: [{ description: '', quantity: 1, unitPrice: 0 }],
  notes: '',
  taxRate: 0,
};

// Stable "Brass & Ivory" luxury app theme.
const MONTH_THEMES: Array<{ name: string; accent: string; accent2: string }> = [
  { name: 'App Theme', accent: '#C9A227', accent2: '#6E7B45' },
];

// All PDF design styles (backend/src/pdf_parts/premium/theme.ts for the 12 premium
// ones). Accent colors here mirror the theme configs there, just for the picker's
// swatch dots.
const THEME_OPTIONS: Array<{ id: DesignStyle; label: string; accent: string }> = [
  { id: 'legacy', label: 'Legacy', accent: '#ff7eb3' },
  { id: 'modern', label: 'Modern', accent: '#111827' },
  { id: 'luxury', label: 'Premium Luxury', accent: '#C9A227' },
  { id: 'wedding', label: 'Indian Wedding', accent: '#7A234B' },
  { id: 'weddingReception', label: 'Wedding Reception', accent: '#C2185B' },
  { id: 'weddingAndReception', label: 'Wedding & Reception', accent: '#6B1A3F' },
  { id: 'corporate', label: 'Corporate', accent: '#1E3A5F' },
  { id: 'modernMinimal', label: 'Modern Minimal', accent: '#4B5563' },
  { id: 'elegantClassic', label: 'Elegant Classic', accent: '#2F4F3E' },
  { id: 'southIndianTraditional', label: 'South Indian Traditional', accent: '#9B1B30' },
  { id: 'mandapPandal', label: 'Mandap / Pandal', accent: '#8C3B2E' },
  { id: 'floral', label: 'Floral', accent: '#4F6F52' },
  { id: 'royalHeritage', label: 'Royal Heritage', accent: '#3B1F2B' },
  { id: 'festiveCelebration', label: 'Festive Celebration', accent: '#D7263D' },
  { id: 'contemporaryEvent', label: 'Contemporary Event', accent: '#26272B' },
];

// Event-type picker options + which theme each occasion suggests as a smart default
// (backend/shared EVENT_META is the source of truth for tagline/greeting text).
const EVENT_TYPE_OPTIONS: Array<{ id: EventType; label: string }> = (Object.keys(EVENT_META) as EventType[]).map((id) => ({
  id,
  label: EVENT_META[id].label,
}));

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const h = hex.replace('#', '');
  const bigint = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return { r: (bigint >> 16) & 255, g: (bigint >> 8) & 255, b: bigint & 255 };
}

function clamp(n: number, min = 0, max = 255) { return Math.max(min, Math.min(max, n)); }
function lighten(hex: string, amount: number) {
  // amount 0..1 -> mix with white
  const { r, g, b } = hexToRgb(hex);
  const R = clamp(Math.round(r + (255 - r) * amount));
  const G = clamp(Math.round(g + (255 - g) * amount));
  const B = clamp(Math.round(b + (255 - b) * amount));
  return '#' + [R, G, B].map((v) => v.toString(16).padStart(2, '0')).join('');
}

function applyMonthlyTheme() {
  const { accent, accent2 } = MONTH_THEMES[0];
  const docEl = document.documentElement;
  docEl.style.setProperty('--accent', accent);
  docEl.style.setProperty('--accent-2', accent2);
  docEl.style.setProperty('--accent-3', '#C97C2B');
  docEl.style.setProperty('--bg', 'linear-gradient(180deg, #f5efe3 0%, #fdfbf8 100%)');
  docEl.style.setProperty('--border', '#ddd0bc');
  docEl.style.setProperty('--shadow', '0 20px 50px rgba(43,34,26,0.12), 0 2px 10px rgba(43,34,26,0.05)');
}

// Isolated component for totals to prevent global re-renders when typing line items
const InvoiceTotals = ({ control, register, taxRate }: { control: any, register: any, taxRate: number }) => {
  const items = useWatch({ control, name: 'items' });
  const useCustomTotal = useWatch({ control, name: 'useCustomTotal' });
  const customTotal = useWatch({ control, name: 'customTotal' });
  const subtotal = (items || []).reduce((sum: number, it: any) => sum + (Number(it.quantity)||0) * (Number(it.unitPrice)||0), 0);
  const tax = subtotal * taxRate;
  const total = subtotal + tax;
  
  return (
    <section className="totals">
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '8px' }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px', cursor: 'pointer' }}>
          <input type="checkbox" {...register('useCustomTotal')} style={{ margin: 0, width: 'auto', minHeight: 'auto' }} />
          Use Custom Total
        </label>
        {useCustomTotal ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span>Total: </span>
            <input type="number" step="0.01" {...register('customTotal', { valueAsNumber: true })} style={{ width: '120px' }} />
          </div>
        ) : (
          <>
            {taxRate > 0 && <div>Tax: <strong>{currency(tax)}</strong></div>}
            <div>Total: <strong>{currency(total)}</strong></div>
          </>
        )}
      </div>
    </section>
  );
};

export default function App() {
  useEffect(() => {
    applyMonthlyTheme();
  }, []);
  const [view, setView] = useState<'form' | 'history'>('form');
  const [showLoader, setShowLoader] = useState(false);
  const methods = useForm<InvoiceForm>({ defaultValues });
  const { register, handleSubmit, control, watch, setValue, getValues, setFocus, reset, formState: { errors, isSubmitting } } = methods;
  const { fields, append, remove, replace } = useFieldArray({ control, name: 'items' });
  const { fields: timelineFields, append: appendTimeline, remove: removeTimeline } = useFieldArray({ control, name: 'timeline' });

  const isOnline = useOnlineStatus();
  const { draftAvailable, draftSavedAt, restoreDraft, discardDraft, clearDraft, lastSavedAt } = useDraftAutosave(watch, reset);

  // Snackbar state
  const [snackOpen, setSnackOpen] = useState(false);
  const [snackMsg, setSnackMsg] = useState('');
  const [snackVariant, setSnackVariant] = useState<'success' | 'error' | 'info' | 'warning'>('info');
  const [readyShareFile, setReadyShareFile] = useState<File | null>(null);
  const showSnack = (message: string, variant: 'success' | 'error' | 'info' | 'warning' = 'info') => {
    setSnackMsg(message);
    setSnackVariant(variant);
    setSnackOpen(true);
  };

  const docType = watch('docType') as DocType | undefined;
  const taxRate = watch('taxRate') || 0;

  // Reentrancy guard for very fast double-taps on mobile
  const [submitting, setSubmitting] = useState(false);
  const onSubmit = async (data: InvoiceForm, action: 'download' | 'share' = 'download') => {
  if (submitting) return;
  setSubmitting(true);
  setShowLoader(true);
    try {
      // Detect platform upfront and, for iOS Safari, open a placeholder tab immediately
      // so it's created within the original user gesture. We'll navigate it later.
      const isIOS = /iP(ad|hone|od)/i.test(navigator.userAgent);
      const isSafari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent) || /CriOS|FxiOS|EdgiOS/i.test(navigator.userAgent);
      const popupRef = (isIOS && isSafari && action === 'download') ? window.open('', '_blank') : null;
      if (popupRef) {
        try {
          popupRef.document.title = 'Preparing PDF…';
          popupRef.document.body.innerHTML = `
            <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100dvh;background:rgba(255,255,255,0.9);">
              <div style="border:8px solid #f3f3f3;border-top:8px solid #c9a227;border-radius:50%;width:60px;height:60px;animation:spin 1s linear infinite;"></div>
              <div style="margin-top:20px;font-size:1.2rem;color:#333;">Generating PDF, please wait…</div>
              <style>@keyframes spin {0%{transform:rotate(0deg);}100%{transform:rotate(360deg);}}</style>
            </div>
          `;
        } catch {}
      }
      // Guard: For receipts, Received Date is mandatory; do not call API if missing
      if ((data.docType === 'receipt') && (!data.payment?.date || String(data.payment.date).trim() === '')) {
        showSnack('Please select the Received Date before generating the receipt.', 'error');
        try { setFocus('payment.date' as any); } catch {}
        return;
      }
      if (!navigator.onLine) {
        showSnack('You appear to be offline. Please check your connection and try again.', 'error');
        if (popupRef) { try { popupRef.close(); } catch {} }
        return;
      }
  let invNo = data.invoiceNumber?.trim() || `INV-${new Date().getFullYear()}-001`;
  const payload: InvoiceForm = {
    ...data,
    invoiceNumber: invNo,
    company: {
      name: VENDOR.name,
      address: VENDOR.address,
      phone: VENDOR.phone,
      email: VENDOR.email
    },
    whyChooseUs: VENDOR.whyChooseUs.length ? VENDOR.whyChooseUs : undefined,
    badges: VENDOR.badges.length ? VENDOR.badges : undefined,
    testimonials: VENDOR.testimonials.length ? VENDOR.testimonials : undefined,
  };
      if (payload.payment && typeof payload.payment.amount !== 'number') {
        payload.payment.amount = Number(payload.payment.amount || 0);
      }
      
      // Compute line-item amounts and invoice totals to ensure they are saved to the database
      if (payload.items) {
        payload.items = payload.items.map((item) => {
          const rawQty = item.quantity;
          const rawPrice = item.unitPrice;
          const qty = (rawQty === '' || rawQty === null || typeof rawQty === 'undefined' || Number.isNaN(Number(rawQty))) ? null : Number(rawQty);
          const price = (rawPrice === '' || rawPrice === null || typeof rawPrice === 'undefined' || Number.isNaN(Number(rawPrice))) ? null : Number(rawPrice);
          const amt = (qty !== null && price !== null) ? qty * price : null;
          return {
            ...item,
            quantity: qty,
            unitPrice: price,
            amount: amt
          };
        });
      }
      payload.subtotal = (payload.items || []).reduce((sum, it) => sum + (it.amount || 0), 0) || 0;
      payload.taxAmount = payload.subtotal * (Number(payload.taxRate) || 0) || 0;
      payload.totalAmount = payload.useCustomTotal ? (Number(payload.customTotal) || 0) : (payload.subtotal + payload.taxAmount || 0);
      
      // Encode payload to obscure it in network logs
      const encodedPayload = btoa(encodeURIComponent(JSON.stringify(payload)));
      
  const token = await auth.currentUser?.getIdToken?.();
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 30000);
  let res: Response;
  try {
    res = await fetch(`${API_BASE.replace(/\/$/, '')}/api/generate-pdf`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ encodedPayload }),
      signal: controller.signal,
    });
  } finally {
    window.clearTimeout(timeoutId);
  }
      if (!res.ok) {
        const text = await res.text();
        // Avoid native alert; show inline error
        showSnack(`Failed to generate PDF (${res.status}). ${text || 'Please try again.'}`, 'error');
        return;
      }
  const json = await res.json();
  if (!json.ok) throw new Error(json.error || 'Failed to generate PDF');
  
  // Decode base64 PDF efficiently
  const byteCharacters = atob(json.data);
  const byteNumbers = new Array(byteCharacters.length);
  for (let i = 0; i < byteCharacters.length; i++) byteNumbers[i] = byteCharacters.charCodeAt(i);
  const blob = new Blob([new Uint8Array(byteNumbers)], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const prefix = getDocPrefix(payload.docType);
  const normalizedNo = (payload.invoiceNumber || 'download').replace(/[^a-z0-9-]/gi, '_');
  const filename = json.filename || `${prefix}-${normalizedNo}.pdf`;

  // Handle native sharing if requested
  if (action === 'share' && navigator.share) {
    const file = new File([blob], filename, { type: 'application/pdf' });
    const canShareFile = navigator.canShare ? navigator.canShare({ files: [file] }) : true;
    
    if (canShareFile) {
      try {
        if (popupRef) popupRef.close();
        await navigator.share({
          files: [file],
          title: filename,
          text: `Please find attached your ${payload.docType || 'document'} from M DECORATOR. Kindly review and let us know if you have any questions.`
        });
        clearDraft();
        showSnack('Shared successfully.', 'success');
        return;
      } catch (shareErr: any) {
        if (shareErr.name !== 'AbortError') {
          // Gesture timeout. Show immediate share button popup.
          setReadyShareFile(file);
          return;
        } else {
          return;
        }
      }
    } else {
      showSnack('Direct file sharing is not supported on this browser. Downloading instead...', 'info');
    }
  }

  // iOS Safari has limitations with the download attribute + Blob URLs.
  // Strategy:
  // - On iOS, open a new tab immediately (keeps user gesture), then set its location to the Blob URL.
  // - Elsewhere, append an <a> with download attribute to DOM, click, then revoke after a short delay.
  if (isIOS && isSafari) {
    if (popupRef) {
      // Navigate already-opened tab to the PDF
      popupRef.location.href = url; // opens PDF viewer on iOS
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } else {
      // Fallback if popup blocked: try without new tab
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.rel = 'noopener noreferrer';
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1500);
    }
  } else {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener noreferrer';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1000);
  }
  clearDraft();
  showSnack('PDF downloaded successfully.', 'success');
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        showSnack('The request timed out. Please check your connection and try again.', 'error');
      } else if (err instanceof TypeError) {
        showSnack('Network error — please check your connection and try again.', 'error');
      } else {
        showSnack('Failed to generate PDF. ' + (err?.message || 'Please try again.'), 'error');
      }
    } finally {
  setSubmitting(false);
  setShowLoader(false);
    }
  };

  // Show a concise popup message if required fields are missing
  const onInvalid = (errs: any) => {
    // Figure out the first field to focus
    if (Array.isArray(errs?.items) && errs.items[0]?.description) {
      setFocus('items.0.description');
    } else if (errs?.invoiceDate) {
      setFocus('invoiceDate' as any);
    } else if (docType === 'receipt' && errs?.payment?.date) {
      setFocus('payment.date' as any);
    }

    // Build a human readable list of missing fields
    const missing: string[] = [];
  if (errs?.invoiceDate) { missing.push('Invoice date'); }
  if (docType === 'receipt' && errs?.payment?.date) { missing.push('Received date'); }
    if (Array.isArray(errs?.items)) {
      const hasDescErr = errs.items.some((e: any) => e?.description);
      if (hasDescErr) missing.push('at least one Line item description');
    }

    const msg = missing.length
      ? `Please fill required fields: ${missing.join(', ')}.`
      : 'Please fill the required fields before generating the PDF.';
    showSnack(msg, 'error');
  };

  return (
    <>
      <style>{`
        :root {
          font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Segoe UI", Roboto, Helvetica, Arial, sans-serif, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol";
        }
        body, input, button, select, textarea {
          font-family: inherit;
          font-size: clamp(14px, 2.5vw, 16px);
        }
        .status-banner {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          padding: 10px 14px;
          border-radius: 10px;
          margin-bottom: 14px;
          font-size: 13.5px;
        }
        .status-banner.offline-banner {
          background: rgba(201, 124, 43, 0.14);
          border: 1px solid rgba(201, 124, 43, 0.4);
          color: #6b4518;
        }
        .status-banner.offline-banner .status-banner-msg {
          display: inline-flex;
          align-items: center;
          gap: 8px;
        }
        .status-banner.draft-banner {
          background: rgba(201, 162, 39, 0.12);
          border: 1px solid rgba(201, 162, 39, 0.35);
          color: var(--fg);
        }
        .status-banner-actions {
          display: flex;
          gap: 8px;
        }
        .status-banner-actions button {
          min-height: 32px;
          padding: 6px 12px;
          font-size: 12.5px;
        }
        .draft-saved-indicator {
          font-size: 12px;
          color: var(--subtle, #8a7d6e);
          align-self: center;
        }
      `}</style>
  {showLoader && <Loader text="Generating PDF, please wait..." />}
    <div className="container">
      {!isOnline && (
        <div className="status-banner offline-banner" role="status">
          <span className="status-banner-msg"><WifiOff size={15} aria-hidden /> You're offline. Your edits are saved locally, but generating a PDF requires a connection.</span>
        </div>
      )}
      {draftAvailable && (
        <div className="status-banner draft-banner" role="status">
          <span>We found a saved draft from {formatRelativeTime(draftSavedAt)}. Restore it?</span>
          <div className="status-banner-actions">
            <button type="button" className="secondary-btn" onClick={discardDraft}>Discard</button>
            <button type="button" onClick={restoreDraft}>Restore Draft</button>
          </div>
        </div>
      )}
      <div className="brand">
        <div className="brand-left">
          <img className="brand-logo" src={logo} alt="Logo" />
          <div>
            <h1>Invoice Generator</h1>
            <button
              type="button"
              className="secondary-btn"
              onClick={() => setView(view === 'form' ? 'history' : 'form')}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', marginTop: '8px', padding: '6px 12px', fontSize: 'clamp(12px, 2.5vw, 13px)' }}
            >
              {view === 'form' ? <><FileClock size={14} /> View History</> : <><ChevronLeft size={14} /> Back to Generator</>}
            </button>
          </div>
        </div>
        <div className="company-card" aria-label="Company details">
          <div className="company-label">Company</div>
          <div className="company-name">{VENDOR.name}</div>
          {VENDOR.address && <div className="company-line">{VENDOR.address}</div>}
          {VENDOR.phone && <div className="company-line">{VENDOR.phone}</div>}
          {VENDOR.email && <div className="company-line">{VENDOR.email}</div>}
        </div>
      </div>
  {/* Theme toolbar removed: theme is auto-set based on month */}
      
      {view === 'history' ? (
        <InvoiceHistory showSnack={showSnack} />
      ) : (
        <>
          <div className="tabs" role="tablist" aria-label="Document Type">
    {(['quote','invoice','receipt'] as DocType[]).map(type => (
          <button
            key={type}
            type="button"
            role="tab"
            aria-selected={docType === type}
            className={docType === type ? 'tab active' : 'tab'}
            onClick={() => {
              // Invoice numbers are only unique per doc type on the backend, so switching
              // types must get a fresh number — otherwise generating an Invoice right after
              // a Quote (same session, same auto-generated number) can overwrite the Quote's
              // saved record. The number field is hidden/auto-generated, never user-edited.
              if (type !== docType) {
                setValue('invoiceNumber', generateInvoiceNumber());
              }
              setValue('docType', type);
              if (type === 'receipt') {
                const currentItems = getValues('items');
                const tRate = getValues('taxRate') || 0;
                const useCustomTotal = getValues('useCustomTotal');
                const customTotal = getValues('customTotal');
                const sub = (currentItems || []).reduce((sum: number, it) => sum + (Number(it.quantity)||0) * (Number(it.unitPrice)||0), 0);
                const tot = useCustomTotal ? (Number(customTotal) || 0) : (sub + sub * tRate);
                const payment = getValues('payment');
                const today = new Date().toISOString().slice(0, 10);
                if (!payment) {
                  setValue('payment', { amount: tot, date: today, method: 'Online', type: 'Advance', reference: '' });
                } else {
                  if (!payment.method) setValue('payment.method', 'Online');
                  if (!payment.type) setValue('payment.type', 'Advance');
                }
              }
            }}
          >
            <span className="tab-inner">
      <span className="tab-icon" aria-hidden>{getTabIcon(type)}</span>
              {getDocTitle(type)}
            </span>
          </button>
        ))}
      </div>
  <FieldArrayContext.Provider value={{ fields, append, remove, replace }}>
    <FormProvider {...methods}>
    <form onSubmit={handleSubmit((d) => onSubmit(d, 'download'), onInvalid)}>
        {/* Hidden company fields to include in payload without occupying UI space */}
        <input type="hidden" {...register('invoiceNumber')} />

        <section>
          <h2><span className="h2-icon" aria-hidden><IconUsers/></span> Client (optional)</h2>
          <div className="grid">
            <label>
              Title
              <div className="segmented segmented-wide" role="radiogroup" aria-label="Client Title">
                <input id="ctitle-mr" className="seg-radio" type="radio" value="Mr" {...register('client.title')} />
                <label htmlFor="ctitle-mr"><IconMr /> Mr</label>
                <input id="ctitle-mrs" className="seg-radio" type="radio" value="Mrs" {...register('client.title')} />
                <label htmlFor="ctitle-mrs"><IconMrs /> Mrs</label>
              </div>
            </label>
            <label>
              Name (optional){' '}
              <input autoComplete="name" spellCheck={false} autoCorrect="off" {...register('client.name')} />
            </label>
            <label>
              Phone (optional){' '}
              <input type="tel" autoComplete="tel" spellCheck={false} autoCorrect="off" {...register('client.phone')} />
            </label>
          </div>
        </section>

        <section>
          <h2><span className="h2-icon" aria-hidden><IconCalendarMini/></span> Details</h2>
          <div className="grid">
          <label>
              <span className="label-icon"><IconCalendarMini/> <span>Date</span></span>
              <Controller
                name="invoiceDate"
                control={control}
                rules={{ required: 'Invoice date is required' }}
                render={({ field }) => (
                  <DatePicker value={field.value} onChange={field.onChange} />
                )}
              />
              {errors.invoiceDate && <small>{errors.invoiceDate.message}</small>}
            </label>
      {docType !== 'receipt' && (
              <label>
                <span className="label-icon"><IconCalendarMini/> <span>{docType === 'quote' ? 'Valid Until' : 'Due Date'}</span></span>
                <Controller
                  name="dueDate"
                  control={control}
                  render={({ field }) => (
                    <DatePicker value={field.value} onChange={field.onChange} />
                  )}
                />
              </label>
            )}
            {docType === 'invoice' && (
              <label>
                Tax Rate (%){' '}
                <input type="number" min={0} step={0.01} value={(taxRate||0)*100} onChange={e => setValue('taxRate', Number(e.target.value)/100)} />
              </label>
            )}
            {docType !== 'receipt' && (
              <label>
                Event Type (optional)
                <Controller
                  name="eventType"
                  control={control}
                  render={({ field }) => (
                    <select
                      value={field.value || ''}
                      onChange={(e) => {
                        const val = (e.target.value || undefined) as EventType | undefined;
                        field.onChange(val);
                        if (val) setValue('designStyle', EVENT_META[val].suggestedTheme);
                      }}
                    >
                      <option value="">Select an occasion&hellip;</option>
                      {EVENT_TYPE_OPTIONS.map((o) => (
                        <option key={o.id} value={o.id}>{o.label}</option>
                      ))}
                    </select>
                  )}
                />
              </label>
            )}
            <label>
              Design Style
              <div className="theme-grid" role="radiogroup" aria-label="Design Style">
                {THEME_OPTIONS.map((t) => (
                  <Fragment key={t.id}>
                    <input id={`style-${t.id}`} className="theme-radio" type="radio" value={t.id} {...register('designStyle')} />
                    <label htmlFor={`style-${t.id}`} className="theme-card">
                      <span className="theme-swatch" style={{ background: t.accent }} aria-hidden />
                      {t.label}
                    </label>
                  </Fragment>
                ))}
              </div>
            </label>
          </div>
        </section>

        {docType === 'receipt' && (
          <section>
            <h2><span className="h2-icon" aria-hidden><IconPayment/></span> Payment</h2>
            <div className="grid">
              <label>
                Amount Received{' '}
                <Controller
                  name="payment.amount"
                  control={control}
                  render={({ field }) => {
                    const n = typeof field.value === 'number' ? field.value : Number(field.value);
                    let display = '' as string;
                    if (Number.isFinite(n) && n !== 0) {
                      display = formatIndianNumber(n);
                    } else if (field.value === 0) {
                      display = '0';
                    } else if (field.value) {
                      display = String(field.value);
                    }
                    return (
                      <input
                        type="text"
                        inputMode="decimal"
                        placeholder="0"
                        value={display}
                        onChange={(e) => {
                          const cleaned = e.target.value.replace(/[,\s]/g, '');
                          if (cleaned === '') { field.onChange(0); return; }
                          const num = Number(cleaned);
                          if (!Number.isNaN(num)) field.onChange(num);
                        }}
                        onBlur={() => {
                          const curr = typeof field.value === 'number' ? field.value : Number(field.value);
                          field.onChange(Number.isNaN(curr) ? 0 : curr);
                        }}
                      />
                    );
                  }}
                />
              </label>
              <label>
                <span className="label-icon"><IconAdvance/> <span>Payment Type</span></span>
                <div className="segmented segmented-wide" role="radiogroup" aria-label="Payment Type">
                  <input id="ptype-adv" className="seg-radio" type="radio" value="Advance" {...register('payment.type')} />
                  <label htmlFor="ptype-adv"><IconAdvance /> <span>Advance</span></label>
                  <input id="ptype-bal" className="seg-radio" type="radio" value="Balance" {...register('payment.type')} />
                  <label htmlFor="ptype-bal"><IconBalance /> <span>Balance</span></label>
                </div>
              </label>
              <label>
                <span className="label-icon"><IconCalendarMini/> <span>Received Date</span></span>
                <Controller
                  name="payment.date"
                  control={control}
                  rules={{ required: docType === 'receipt' ? 'Received date is required' : false as any }}
                  render={({ field }) => (
                    <DatePicker value={field.value as any} onChange={field.onChange} />
                  )}
                />
                {errors.payment?.date && <small>{String(errors.payment.date.message || 'Required')}</small>}
              </label>
              <label>
                <span className="label-icon"><IconCash/> <span>Method</span></span>
                <div className="segmented segmented-wide" role="radiogroup" aria-label="Payment Method">
                  <input id="method-upi" className="seg-radio" type="radio" value="Online" {...register('payment.method')} />
                  <label htmlFor="method-upi"><IconUPI /> <span>Online</span></label>
                  <input id="method-cash" className="seg-radio" type="radio" value="Cash" {...register('payment.method')} />
                  <label htmlFor="method-cash"><IconCash /> <span>Cash</span></label>
                </div>
              </label>
            </div>
          </section>
        )}

        {docType !== 'receipt' && (
          <section>
            <h2><span className="h2-icon" aria-hidden><IconList/></span> Line Items</h2>
            
            {docType === 'quote' && (
              <DecoratorTemplateAccordion />
            )}
            
            <InvoiceItemsTable
              fields={fields}
              register={register}
              remove={remove}
            />
            <div className="item-actions-row">
              <button type="button" className="secondary-btn" onClick={() => append({ description: '', quantity: 1, unitPrice: 0 })}>
                <Plus size={17} aria-hidden /> Add Item
              </button>
              <button type="button" className="outline-btn" onClick={() => remove()} disabled={fields.length === 0}>
                <Trash2 size={17} aria-hidden /> Clear All Items
              </button>
            </div>
          </section>
        )}

        {docType === 'invoice' && (
          <InvoiceTotals control={control} register={register} taxRate={taxRate} />
        )}

        {docType !== 'receipt' && (
          <section>
            <h2><span className="h2-icon" aria-hidden><IconCalendarMini/></span> Event Timeline (optional)</h2>
            {timelineFields.map((f, idx) => (
              <div key={f.id} style={{ display: 'flex', gap: '8px', marginBottom: '8px', alignItems: 'center' }}>
                <input placeholder="e.g. 9:00 AM" style={{ width: '120px' }} {...register(`timeline.${idx}.time` as const)} />
                <input lang="en-IN" spellCheck={true} autoCorrect="on" autoCapitalize="sentences" placeholder="e.g. Entrance setup begins" style={{ flex: 1 }} {...register(`timeline.${idx}.label` as const)} />
                <button type="button" className="danger row-remove-btn" onClick={() => removeTimeline(idx)} aria-label="Remove timeline entry">
                  <X size={16} aria-hidden />
                </button>
              </div>
            ))}
            <button type="button" className="secondary-btn" onClick={() => appendTimeline({ time: '', label: '' })}>
              <Plus size={17} aria-hidden /> Add Timeline Entry
            </button>
          </section>
        )}

        {docType !== 'receipt' && (
          <section>
            <h2><span className="h2-icon" aria-hidden><IconList/></span> Terms &amp; Conditions (optional)</h2>
            <textarea
              lang="en-IN"
              spellCheck={true}
              autoCorrect="on"
              autoCapitalize="sentences"
              rows={3}
              placeholder="e.g. 50% advance required to confirm booking. Balance due on the day of the event."
              style={{ width: '100%', resize: 'vertical' }}
              {...register('terms')}
            />
          </section>
        )}

  {/* Notes removed per request */}

        {lastSavedAt && (
          <div className="draft-saved-indicator" style={{ textAlign: 'right', marginBottom: '6px' }}>
            Draft saved {formatRelativeTime(lastSavedAt.toISOString())}
          </div>
        )}
        <div className="actions" style={{ display: 'flex', gap: '12px' }}>
          <button type="button" onClick={handleSubmit((d) => onSubmit(d, 'share'), onInvalid)} disabled={isSubmitting || submitting} className="secondary-btn" style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
            <Share2 size={18} /> Share Directly
          </button>
          <button type="submit" disabled={isSubmitting || submitting} style={{ flex: 1 }}>
            Generate PDF
          </button>
        </div>
    </form>
  </FormProvider>
  </FieldArrayContext.Provider>
        </>
      )}
  </div>
  <Snackbar open={snackOpen} message={snackMsg} variant={snackVariant} onClose={() => setSnackOpen(false)} />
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
            style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'var(--fg)', color: 'var(--accent, #C9A227)', border: 'none', padding: '8px 16px', borderRadius: '8px', cursor: 'pointer', fontWeight: 600 }}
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
  </>
  );
}

function formatRelativeTime(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  const diffSec = Math.round((Date.now() - date.getTime()) / 1000);
  if (diffSec < 5) return 'just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.round(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return date.toLocaleDateString();
}

function currency(n: number) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(n || 0);
}

// Format a plain number using Indian grouping with optional decimals (UI only, no currency symbol)
const IN_NUMBER = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
function formatIndianNumber(n?: number | null) {
  if (n === null || n === undefined || Number.isNaN(n)) return '';
  return IN_NUMBER.format(n);
}

function getDocTitle(docType?: DocType) {
  switch (docType) {
    case 'quote': return 'Quote';
    case 'invoice': return 'Invoice';
    case 'receipt': return 'Payment Receipt';
    default: return 'Invoice';
  }
}

function getDocPrefix(docType?: DocType) {
  switch (docType) {
    case 'quote': return 'quote';
    case 'invoice': return 'invoice';
    case 'receipt': return 'receipt';
    default: return 'invoice';
  }
}

function getTabIcon(type: DocType){
  switch(type){
    case 'quote': return <IconQuote/>;
    case 'invoice': return <IconInvoice/>;
    case 'receipt': return <IconReceipt/>;
  }
}

// --- Inline SVG icons ---
function IconUsers(){
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2"/>
      <circle cx="9" cy="7" r="4"/>
      <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
      <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
    </svg>
  );
}
function IconCalendarMini(){
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2"/>
      <path d="M16 2v4M8 2v4M3 10h18"/>
    </svg>
  );
}
function IconPayment(){
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="6" width="20" height="12" rx="2"/>
      <circle cx="12" cy="12" r="2"/>
    </svg>
  );
}
function IconList(){
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 6h13M8 12h13M8 18h13"/>
      <circle cx="3" cy="6" r="1"/>
      <circle cx="3" cy="12" r="1"/>
      <circle cx="3" cy="18" r="1"/>
    </svg>
  );
}
function IconQuote(){
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 3h18v14a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2z"/>
    </svg>
  );
}
function IconInvoice(){
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="4" y="2" width="16" height="20" rx="2"/>
      <path d="M8 7h8M8 11h8M8 15h5"/>
    </svg>
  );
}
function IconReceipt(){
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15V3l-3 2-3-2-3 2-3-2-3 2v14l3-2 3 2 3-2 3 2 3-2"/>
    </svg>
  );
}
function IconMr(){
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="7" r="3"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/>
    </svg>
  );
}
function IconMrs(){
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="7" r="3"/><path d="M6 21a6 6 0 1 1 12 0"/><path d="M12 14v7"/>
    </svg>
  );
}
function IconAdvance(){
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="7" width="18" height="10" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M12 16v5m-3-3 3 3 3-3"/>
    </svg>
  );
}
function IconBalance(){
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3v18"/><path d="M5 7h14"/><path d="M7 7 4 14h6L7 7z"/><path d="M17 7l-3 7h6l-3-7z"/>
    </svg>
  );
}
function IconUPI(){
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="14" rx="2"/><path d="M8 20h8"/>
    </svg>
  );
}
function IconCash(){
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2"/>
    </svg>
  );
}
