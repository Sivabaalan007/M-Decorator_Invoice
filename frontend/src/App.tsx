import InvoiceItemsTable from './components/InvoiceItemsTable';
import InvoiceItemRow from './components/InvoiceItemRow';
import React, { useEffect, useState } from 'react';
import Loader from './components/Loader';
import { useForm, useFieldArray, Controller } from 'react-hook-form';
import type { Invoice, DocType } from './types';
import { VENDOR, API_BASE } from './config';
import DatePicker from './components/DatePicker';
import DecoratorTemplateAccordion from './components/DecoratorTemplateAccordion';
import Snackbar from './components/Snackbar';
import { auth } from './auth/firebase';
const logo = (import.meta as any)?.env?.BASE_URL ? ((import.meta as any).env.BASE_URL + 'mlogo.png') : '/mlogo.png';

type InvoiceForm = Invoice;

const defaultValues: InvoiceForm = {
  invoiceNumber: '',
  invoiceDate: new Date().toISOString().slice(0, 10),
  dueDate: '',
  docType: 'quote',
  company: { name: VENDOR.name, address: VENDOR.address, phone: VENDOR.phone, email: VENDOR.email },
  client: { title: 'Mr', name: '', address: '', phone: '', email: '' },
  items: [{ description: '', quantity: 1, unitPrice: 0 }],
  notes: '',
  taxRate: 0,
};

// Monthly color palettes (accent & accent-2) applied automatically based on current month
const MONTH_THEMES: Array<{ name: string; accent: string; accent2: string }> = [
  { name: 'January – Maroon & Gold', accent: '#800000', accent2: '#FFD700' },
  { name: 'February – Coral Peach & Cream', accent: '#FF7F50', accent2: '#FFFDD0' },
  { name: 'March – Turmeric Yellow & Green', accent: '#FFD300', accent2: '#228B22' },
  { name: 'April – Royal Blue & Silver', accent: '#4169E1', accent2: '#C0C0C0' },
  { name: 'May – Emerald Green & Gold', accent: '#006A4E', accent2: '#FFD700' },
  { name: 'June – Pink & Off-White', accent: '#FF69B4', accent2: '#F8F8F0' },
  { name: 'July – Saffron Orange & Red', accent: '#FF9933', accent2: '#C21807' },
  { name: 'August – Violet & Gold', accent: '#8A2BE2', accent2: '#FFD700' },
  { name: 'September – Mustard Yellow & Rust', accent: '#E1AD01', accent2: '#B7410E' },
  { name: 'October – Crimson Red & Green', accent: '#DC143C', accent2: '#2E8B57' },
  { name: 'November – Magenta & Beige', accent: '#FF00FF', accent2: '#F5F5DC' },
  { name: 'December – White & Temple Gold', accent: '#FFFFFF', accent2: '#D4AF37' },
];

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

function applyMonthlyTheme(d = new Date()) {
  const month = d.getMonth(); // 0-11
  const { accent, accent2 } = MONTH_THEMES[month] || MONTH_THEMES[0];
  const docEl = document.documentElement;
  // Core brand accents
  docEl.style.setProperty('--accent', accent);
  docEl.style.setProperty('--accent-2', accent2);
  docEl.style.setProperty('--accent-3', accent2);
  // Background gradient derived from accents (soften both)
  const bgA = lighten(accent, 0.92);
  const bgB = lighten(accent2, 0.96);
  docEl.style.setProperty('--bg', `linear-gradient(135deg, ${bgA} 0%, ${bgB} 100%)`);
  // Border as a pastel of accent; fallback if too light
  const border = lighten(accent, 0.75);
  docEl.style.setProperty('--border', border.toLowerCase() === '#ffffff' ? '#e5e7eb' : border);
  // Shadow uses accent tint
  const { r, g, b } = hexToRgb(accent === '#FFFFFF' ? accent2 : accent);
  docEl.style.setProperty('--shadow', `0 10px 30px rgba(${r}, ${g}, ${b}, 0.18), 0 6px 18px rgba(0,0,0,0.08)`);
}

export default function App() {
  useEffect(() => {
    applyMonthlyTheme();
  }, []);
  const [showLoader, setShowLoader] = useState(false);
  const { register, handleSubmit, control, watch, setValue, setFocus, formState: { errors, isSubmitting } } = useForm<InvoiceForm>({ defaultValues });
  const { fields, append, remove } = useFieldArray({ control, name: 'items' });

  // Snackbar state
  const [snackOpen, setSnackOpen] = useState(false);
  const [snackMsg, setSnackMsg] = useState('');
  const [snackVariant, setSnackVariant] = useState<'success' | 'error' | 'info' | 'warning'>('info');
  const showSnack = (message: string, variant: 'success' | 'error' | 'info' | 'warning' = 'info') => {
    setSnackMsg(message);
    setSnackVariant(variant);
    setSnackOpen(true);
  };

  const items = watch('items');
  const docType = watch('docType') as DocType | undefined;
  const taxRate = watch('taxRate') || 0;
  const subtotal = (items || []).reduce((sum: number, it) => sum + (Number(it.quantity)||0) * (Number(it.unitPrice)||0), 0);
  const tax = subtotal * taxRate;
  const total = subtotal + tax;

  // When switching to Receipt tab, ensure payment has sensible defaults
  useEffect(() => {
    if (docType === 'receipt') {
      const today = new Date().toISOString().slice(0, 10);
      const payment = watch('payment');
      if (!payment) {
        setValue('payment', { amount: total, date: today, method: 'UPI', type: 'Advance', reference: '' });
      } else if (!payment.method) {
        setValue('payment.method', 'UPI');
      }
      if (!payment?.type) {
        setValue('payment.type', 'Advance');
      }
    }
  }, [docType, total]);

  // Auto-generate document number: IN-YYYYMMDD-HHmmss-tn
  function generateDocNumber(d = new Date()) {
    const pad = (n: number) => String(n).padStart(2, '0');
    const yyyy = d.getFullYear();
    const mm = pad(d.getMonth() + 1);
    const dd = pad(d.getDate());
    const hh = pad(d.getHours());
    const mi = pad(d.getMinutes());
    const ss = pad(d.getSeconds());
  return `IN-${yyyy}${mm}${dd}-${hh}${mi}${ss}-TN`;
  }

  // Ensure invoiceNumber is always set but hidden from UI
  useEffect(() => {
    const num = watch('invoiceNumber');
    if (!num) setValue('invoiceNumber', generateDocNumber());
    // Also refresh on doc type change if empty (numbers are not shown/edited)
  }, [docType]);

  // Reentrancy guard for very fast double-taps on mobile
  const [submitting, setSubmitting] = useState(false);
  const onSubmit = async (data: InvoiceForm) => {
  if (submitting) return;
  setSubmitting(true);
  setShowLoader(true);
    try {
      // Detect platform upfront and, for iOS Safari, open a placeholder tab immediately
      // so it's created within the original user gesture. We'll navigate it later.
      const isIOS = /iP(ad|hone|od)/i.test(navigator.userAgent);
      const isSafari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent) || /CriOS|FxiOS|EdgiOS/i.test(navigator.userAgent);
      const popupRef = (isIOS && isSafari) ? window.open('', '_blank') : null;
      if (popupRef) {
        try {
          popupRef.document.title = 'Preparing PDF…';
          popupRef.document.body.innerHTML = `
            <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100vh;background:rgba(255,255,255,0.9);">
              <div style="border:8px solid #f3f3f3;border-top:8px solid #3498db;border-radius:50%;width:60px;height:60px;animation:spin 1s linear infinite;"></div>
              <div style="margin-top:20px;font-size:1.2rem;color:#333;">Generating PDF, please wait...</div>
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
  let invNo = data.invoiceNumber || generateDocNumber();
  invNo = invNo.replace(/-tn$/i, '-TN');
  const payload: InvoiceForm = { ...data, invoiceNumber: invNo };
      if ((payload as any).payment && typeof (payload as any).payment.amount !== 'number') {
        (payload as any).payment.amount = Number((payload as any).payment.amount || 0);
      }
  const token = await auth.currentUser?.getIdToken?.();
  const res = await fetch(`${API_BASE.replace(/\/$/, '')}/api/generate-pdf`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify(payload)
      });
      if (!res.ok) {
        const text = await res.text();
        // Avoid native alert; show inline error
        showSnack(`Failed to generate PDF (${res.status}). ${text || 'Please try again.'}`, 'error');
        return;
      }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  // Prefer server filename from Content-Disposition
  const cd = res.headers.get('Content-Disposition') || '';
  const m = /filename="?([^";]+)"?/i.exec(cd);
  const serverName = m ? m[1] : undefined;
  const prefix = getDocPrefix(payload.docType);
  const normalizedNo = (payload.invoiceNumber || 'download').replace(/-tn$/i, '-TN');
  const filename = serverName || `${prefix}-${normalizedNo}.pdf`;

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
  showSnack('PDF downloaded successfully.', 'success');
    } catch (err: any) {
  showSnack('Failed to generate PDF. ' + (err?.message || 'Please try again.'), 'error');
    } finally {
  setSubmitting(false);
  setShowLoader(false);
    }
  };

  // Show a concise popup message if required fields are missing
  const onInvalid = (errs: any) => {
    // Figure out the first field to focus
    if (errs?.client?.name) {
      setFocus('client.name');
    } else if (Array.isArray(errs?.items) && errs.items[0]?.description) {
      setFocus('items.0.description');
    } else if (errs?.invoiceDate) {
      setFocus('invoiceDate' as any);
    } else if (docType === 'receipt' && errs?.payment?.date) {
      setFocus('payment.date' as any);
    }

    // Build a human readable list of missing fields
    const missing: string[] = [];
  if (errs?.client?.name) { missing.push('Client name'); }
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

  const applyDecoratorTemplate = (templateItems: { description: string; quantity: number; unitPrice: number }[]) => {
    // Replace current items with template items
    setValue('items', templateItems);
  };

  return (
    <>
  {showLoader && <Loader text="Generating PDF, please wait..." />}
    <div className="container">
      <div className="brand">
        <div className="brand-left">
          <img className="brand-logo" src={logo} alt="Logo" />
          <div>
            <h1>Invoice Generator</h1>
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
      <div className="tabs" role="tablist" aria-label="Document Type">
    {(['quote','invoice','receipt'] as DocType[]).map(type => (
          <button
            key={type}
            type="button"
            role="tab"
            aria-selected={docType === type}
            className={docType === type ? 'tab active' : 'tab'}
            onClick={() => setValue('docType', type)}
          >
            <span className="tab-inner">
      <span className="tab-icon" aria-hidden>{getTabIcon(type)}</span>
              {getDocTitle(type)}
            </span>
          </button>
        ))}
      </div>
  <form onSubmit={handleSubmit(onSubmit, onInvalid)}>
        {/* Hidden doc number; autogenerated and not shown/editable */}
        <input type="hidden" {...register('invoiceNumber')} />
        {/* Hidden company fields to include in payload without occupying UI space */}
        <input type="hidden" {...register('company.name')} />
        <input type="hidden" {...register('company.address')} />
        <input type="hidden" {...register('company.phone')} />
        <input type="hidden" {...register('company.email')} />

        <section>
          <h2><span className="h2-icon" aria-hidden><IconUsers/></span> Client</h2>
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
              Name{' '}
              <input {...register('client.name', { required: 'Client name is required' })} />
              {errors.client?.name && <small>{errors.client.name.message}</small>}
            </label>
            <label>
              Phone (optional){' '}
              <input {...register('client.phone')} />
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
                  <input id="method-upi" className="seg-radio" type="radio" value="UPI" {...register('payment.method')} />
                  <label htmlFor="method-upi"><IconUPI /> <span>UPI</span></label>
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
              <DecoratorTemplateAccordion onApplyTemplate={applyDecoratorTemplate} />
            )}
            
            <InvoiceItemsTable
              items={fields.map(f => ({
                description: f.description || '',
                quantity: typeof f.quantity === 'number' ? f.quantity : 1,
                unitPrice: typeof f.unitPrice === 'number' ? f.unitPrice : 0,
              }))}
              onChange={updated => {
                // Update all items in react-hook-form
                setValue('items', updated);
              }}
              onRemove={idx => remove(idx)}
            />
            <button type="button" onClick={() => append({ description: '', quantity: 1, unitPrice: 0 })}>+ Add Item</button>
          </section>
        )}

        {docType === 'invoice' && (
          <section className="totals">
            <div>
              <div>Subtotal: <strong>{currency(subtotal)}</strong></div>
              <div>Tax: <strong>{currency(tax)}</strong></div>
              <div>Total: <strong>{currency(total)}</strong></div>
            </div>
          </section>
        )}

  {/* Notes removed per request */}

        <div className="actions">
          <button type="submit" disabled={isSubmitting || submitting}>Generate PDF</button>
        </div>
      </form>
  </div>
  <Snackbar open={snackOpen} message={snackMsg} variant={snackVariant} onClose={() => setSnackOpen(false)} />
  </>
  );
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

function getDocNumberLabel(docType?: DocType) {
  switch (docType) {
    case 'quote': return 'Quote #';
    case 'invoice': return 'Invoice #';
    case 'receipt': return 'Receipt #';
    default: return 'Invoice #';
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
