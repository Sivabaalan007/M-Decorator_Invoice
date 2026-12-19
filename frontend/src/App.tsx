import { Suspense, createContext, lazy, useCallback, useMemo, useState } from 'react';
import { Controller, useFieldArray, useForm, FormProvider, useWatch } from 'react-hook-form';
import {
  ArrowDownToLine,
  Banknote,
  Calendar,
  CalendarClock,
  ChevronLeft,
  FileClock,
  FileDown,
  FileText,
  Image as ImageIcon,
  Layers,
  List,
  MessageSquareQuote,
  Palette,
  Percent,
  Phone,
  Plus,
  Receipt,
  RotateCcw,
  Scale,
  ScrollText,
  Shapes,
  Share2,
  Smartphone,
  Sparkles,
  Trash2,
  User,
  UserRound,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { auth } from './auth/firebase';
import DatePicker from './components/DatePicker';
import InvoiceItemsTable from './components/InvoiceItemsTable';
import Loader from './components/Loader';
import Snackbar from './components/Snackbar';
const InvoiceHistory = lazy(() => import('./components/InvoiceHistory'));
const DecoratorTemplateAccordion = lazy(() => import('./components/DecoratorTemplateAccordion'));
const PackagesBuilder = lazy(() => import('./components/PackagesBuilder'));
import { API_BASE, VENDOR } from './config';
import { computePackageSetSubtotal, createElitePresetSets, normalizeSetEntries } from './data/packagePresets';
import { useDraftAutosave } from './hooks/useDraftAutosave';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { EVENT_META } from '@m-decorator/shared';
import type { DocType, Invoice, DesignStyle, EventType, PackageSet, PackageTier } from '@m-decorator/shared';
const logo = typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL ? import.meta.env.BASE_URL + 'mlogo.png' : '/mlogo.png';
import './styles/mystyle.css';
export const FieldArrayContext = createContext<{
  fields: any[];
  append: (value: any | any[]) => void;
  remove: (index?: number | number[]) => void;
  replace: (value: any | any[]) => void;
} | null>(null);

type InvoiceForm = Invoice;

const toLocalISODate = (d = new Date()) => {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const generateInvoiceNumber = () => {
  const d = new Date();
  return `INV-${d.getFullYear()}-${String(Math.floor(Math.random() * 10000)).padStart(4, '0')}`;
};

const defaultValues: InvoiceForm = {
  invoiceNumber: generateInvoiceNumber(),
  invoiceDate: toLocalISODate(),
  dueDate: '',
  docType: 'quote',
  designStyle: 'legacy',
  iconStyle: 'abstract',
  company: { name: VENDOR.name, address: VENDOR.address, phone: VENDOR.phone, email: VENDOR.email },
  client: { title: undefined, name: '', address: '', phone: '', email: '' },
  items: [{ description: '', quantity: 1, unitPrice: 0 }],
  notes: '',
  taxRate: 0,
};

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

// Isolated component for totals to prevent global re-renders when typing line items
const InvoiceTotals = ({ control, register, taxRate }: { control: any, register: any, taxRate: number }) => {
  const items = useWatch({ control, name: 'items' });
  const useCustomTotal = useWatch({ control, name: 'useCustomTotal' });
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
  const [view, setView] = useState<'form' | 'history'>('form');
  const [showLoader, setShowLoader] = useState(false);
  const methods = useForm<InvoiceForm>({ defaultValues });
  const { register, handleSubmit, control, watch, setValue, getValues, setFocus, reset, formState: { errors, isSubmitting } } = methods;
  const { fields, append, remove, replace } = useFieldArray({ control, name: 'items' });
  const { fields: timelineFields, append: appendTimeline, remove: removeTimeline } = useFieldArray({ control, name: 'timeline' });

  const isOnline = useOnlineStatus();

  // Top-level tab state: keeps Quote, Invoice, Receipt unchanged and adds the new Packages tab
  const [activeTab, setActiveTab] = useState<'quote' | 'invoice' | 'receipt' | 'packages'>('quote');
  const [pkgOutputDocType, setPkgOutputDocType] = useState<DocType>('quote');
  const [pkgTier, setPkgTier] = useState<PackageTier>('elite');
  const [pkgBadge, setPkgBadge] = useState<string>('ELITE PACKAGE');
  const [pkgSets, setPkgSets] = useState<PackageSet[]>(() => createElitePresetSets());
  const [pkgTaxRate, setPkgTaxRate] = useState<number>(0);
  const [pkgUseCustomTotal, setPkgUseCustomTotal] = useState<boolean>(false);
  const [pkgCustomTotal, setPkgCustomTotal] = useState<number | undefined>(undefined);
  const [pkgTouched, setPkgTouched] = useState<boolean>(false);

  const pkgDraftSnapshot = useMemo(
    () =>
      activeTab === 'packages' || pkgTouched
        ? {
            activeTab,
            pkgTouched,
            pkgOutputDocType,
            pkgTier,
            pkgBadge,
            pkgSets,
            pkgTaxRate,
            pkgUseCustomTotal,
            pkgCustomTotal,
          }
        : undefined,
    [activeTab, pkgTouched, pkgOutputDocType, pkgTier, pkgBadge, pkgSets, pkgTaxRate, pkgUseCustomTotal, pkgCustomTotal]
  );

  const restorePkgDraft = useCallback(
    (pkg: NonNullable<typeof pkgDraftSnapshot> | undefined, data: InvoiceForm) => {
      if (pkg) {
        setActiveTab(pkg.activeTab || 'packages');
        if (pkg.pkgOutputDocType) setPkgOutputDocType(pkg.pkgOutputDocType);
        if (pkg.pkgTier) setPkgTier(pkg.pkgTier);
        if (typeof pkg.pkgBadge === 'string') setPkgBadge(pkg.pkgBadge);
        if (Array.isArray(pkg.pkgSets)) setPkgSets(pkg.pkgSets);
        if (typeof pkg.pkgTaxRate === 'number') setPkgTaxRate(pkg.pkgTaxRate);
        if (typeof pkg.pkgUseCustomTotal === 'boolean') setPkgUseCustomTotal(pkg.pkgUseCustomTotal);
        setPkgCustomTotal(pkg.pkgCustomTotal);
        setPkgTouched(true);
      } else {
        setActiveTab(data.docType || 'quote');
        setPkgTouched(false);
      }
    },
    []
  );

  const { draftAvailable, draftSavedAt, restoreDraft, discardDraft, clearDraft, lastSavedAt } = useDraftAutosave(
    watch,
    reset,
    getValues,
    pkgDraftSnapshot,
    restorePkgDraft
  );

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

  const docType = useWatch({ control, name: 'docType' }) as DocType | undefined;
  const taxRate = useWatch({ control, name: 'taxRate' }) || 0;
  const isPackagesTab = activeTab === 'packages';
  const effectiveDocType: DocType = isPackagesTab ? pkgOutputDocType : (docType || 'quote');

  // Reentrancy guard for very fast double-taps on mobile
  const [submitting, setSubmitting] = useState(false);
  const onSubmit = async (data: InvoiceForm, action: 'download' | 'share' = 'download') => {
  if (submitting) return;
  setSubmitting(true);
  setShowLoader(true);
    let popupRef: Window | null = null;
    const closePopup = () => {
      if (popupRef && !popupRef.closed) {
        try { popupRef.close(); } catch {}
      }
      popupRef = null;
    };
    try {
      const effectiveType: DocType = isPackagesTab ? pkgOutputDocType : (data.docType || 'invoice');

      // Guard: For receipts, Received Date is mandatory; do not open tab or call API if missing
      if ((effectiveType === 'receipt') && (!data.payment?.date || String(data.payment.date).trim() === '')) {
        showSnack('Please select the Received Date before generating the receipt.', 'error');
        try { setFocus('payment.date' as any); } catch {}
        return;
      }

      let cleanedPkgSets: PackageSet[] = [];
      let pkgFlattenedItems: InvoiceForm['items'] = [];
      let pkgSubtotalVal = 0;

      if (isPackagesTab) {
        cleanedPkgSets = pkgSets
          .map((s) => {
            const entries = normalizeSetEntries(s)
              .map((entry) => {
                if (entry.kind === 'single') {
                  return entry.name.trim() !== '' ? entry : null;
                }
                const validItems = (entry.items || []).filter((it) => it.name.trim() !== '');
                return validItems.length > 0 ? { ...entry, items: validItems } : null;
              })
              .filter((e): e is NonNullable<typeof e> => e !== null);
            return {
              ...s,
              title: s.title.trim() || 'Set',
              entries,
            };
          })
          .filter((s) => (s.entries?.length || 0) > 0);

        if (effectiveType !== 'receipt' && cleanedPkgSets.length === 0) {
          showSnack('Please add at least one service inside a package set before generating the PDF.', 'error');
          return;
        }

        pkgSubtotalVal = cleanedPkgSets.reduce((sum, s) => sum + computePackageSetSubtotal(s), 0);
        pkgFlattenedItems = cleanedPkgSets.flatMap((s) =>
          (s.entries || []).flatMap((entry) => {
            if (entry.kind === 'single') {
              const parsedQty = Number.parseInt(entry.quantityText || '1', 10);
              const numericQty = Number.isFinite(parsedQty) && parsedQty > 0 ? parsedQty : 1;
              const desc = `${s.title} - ${entry.name}${entry.subtitle ? ` (${entry.subtitle})` : ''}`;
              const itemAmt = Number(entry.amount) || 0;
              return [
                {
                  description: desc,
                  quantity: numericQty,
                  unitPrice: numericQty > 0 ? itemAmt / numericQty : itemAmt,
                  amount: itemAmt,
                },
              ];
            }
            return entry.items.map((it, idx) => {
              const parsedQty = Number.parseInt(it.quantityText || '1', 10);
              const numericQty = Number.isFinite(parsedQty) && parsedQty > 0 ? parsedQty : 1;
              const desc = `${s.title} - ${it.name}${it.subtitle ? ` (${it.subtitle})` : ''}`;
              return {
                description: desc,
                quantity: numericQty,
                unitPrice: idx === 0 ? Number(entry.amount) || 0 : 0,
                amount: idx === 0 ? Number(entry.amount) || 0 : 0,
              };
            });
          })
        );
      } else if ((effectiveType !== 'receipt') && (!Array.isArray(data.items) || data.items.length === 0)) {
        showSnack('Please add at least one line item before generating the PDF.', 'error');
        return;
      }
      if (!navigator.onLine) {
        showSnack('You appear to be offline. Please check your connection and try again.', 'error');
        return;
      }
      // Detect platform upfront and, for iOS Safari, open a placeholder tab immediately
      // so it's created within the original user gesture. We'll navigate it later.
      const isIOS = /iP(ad|hone|od)/i.test(navigator.userAgent);
      const isSafari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent) || /CriOS|FxiOS|EdgiOS/i.test(navigator.userAgent);
      popupRef = (isIOS && isSafari && action === 'download') ? window.open('', '_blank') : null;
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
  const invNo = data.invoiceNumber?.trim() || `INV-${new Date().getFullYear()}-001`;
  const payload: InvoiceForm = isPackagesTab
    ? {
        ...data,
        docType: pkgOutputDocType,
        designStyle: pkgTier === 'elite' ? 'elitePackage' : 'premiumPackage',
        isPackageDoc: true,
        packageTier: pkgTier,
        packageBadge: pkgBadge.trim() || (pkgTier === 'elite' ? 'ELITE PACKAGE' : 'PREMIUM PACKAGE'),
        packageSets: cleanedPkgSets,
        items: pkgFlattenedItems,
        taxRate: pkgOutputDocType === 'invoice' ? pkgTaxRate : 0,
        useCustomTotal: pkgUseCustomTotal,
        customTotal: pkgCustomTotal,
        invoiceNumber: invNo,
        company: {
          name: VENDOR.name,
          address: VENDOR.address,
          phone: VENDOR.phone,
          email: VENDOR.email,
        },
        whyChooseUs: VENDOR.whyChooseUs.length ? VENDOR.whyChooseUs : undefined,
        badges: VENDOR.badges.length ? VENDOR.badges : undefined,
        testimonials: VENDOR.testimonials.length ? VENDOR.testimonials : undefined,
      }
    : {
        ...data,
        isPackageDoc: false,
        invoiceNumber: invNo,
        company: {
          name: VENDOR.name,
          address: VENDOR.address,
          phone: VENDOR.phone,
          email: VENDOR.email,
        },
        whyChooseUs: VENDOR.whyChooseUs.length ? VENDOR.whyChooseUs : undefined,
        badges: VENDOR.badges.length ? VENDOR.badges : undefined,
        testimonials: VENDOR.testimonials.length ? VENDOR.testimonials : undefined,
      };
      if (payload.payment && typeof payload.payment.amount !== 'number') {
        payload.payment.amount = Number(payload.payment.amount || 0);
      }

      // Compute line-item amounts and invoice totals to ensure they are saved to the database
      if (!isPackagesTab && payload.items) {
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
      payload.subtotal = isPackagesTab
        ? pkgSubtotalVal
        : (payload.items || []).reduce((sum, it) => sum + (it.amount || 0), 0) || 0;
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
        closePopup();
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
        setPkgTouched(false);
        showSnack('Shared successfully.', 'success');
        return;
      } catch (shareErr: any) {
        closePopup();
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
  setPkgTouched(false);
  showSnack('PDF downloaded successfully.', 'success');
    } catch (err: any) {
      closePopup();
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
            <button type="button" className="secondary-btn" onClick={discardDraft}><Trash2 size={14} aria-hidden /> Discard</button>
            <button type="button" onClick={restoreDraft}><RotateCcw size={14} aria-hidden /> Restore Draft</button>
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
        <Suspense fallback={<div style={{ padding: '40px 20px', textAlign: 'center', color: 'var(--muted)' }}>Loading history...</div>}>
          <InvoiceHistory showSnack={showSnack} />
        </Suspense>
      ) : (
        <>
          <div className="tabs" role="tablist" aria-label="Document Type">
    {(['quote','invoice','receipt'] as DocType[]).map(type => (
          <button
            key={type}
            type="button"
            role="tab"
            aria-selected={activeTab === type}
            className={activeTab === type ? 'tab active' : 'tab'}
            onClick={() => {
              // Invoice numbers are only unique per doc type on the backend, so switching
              // types must get a fresh number — otherwise generating an Invoice right after
              // a Quote (same session, same auto-generated number) can overwrite the Quote's
              // saved record. The number field is hidden/auto-generated, never user-edited.
              if (type !== docType || activeTab !== type) {
                setValue('invoiceNumber', generateInvoiceNumber());
              }
              setActiveTab(type);
              setValue('docType', type);
              setValue('isPackageDoc', false);
              if (type === 'receipt') {
                const currentItems = getValues('items');
                const tRate = getValues('taxRate') || 0;
                const useCustomTotal = getValues('useCustomTotal');
                const customTotal = getValues('customTotal');
                const sub = (currentItems || []).reduce((sum: number, it) => sum + (Number(it.quantity)||0) * (Number(it.unitPrice)||0), 0);
                const tot = useCustomTotal ? (Number(customTotal) || 0) : (sub + sub * tRate);
                const payment = getValues('payment');
                const today = toLocalISODate();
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
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'packages'}
            className={activeTab === 'packages' ? 'tab active' : 'tab'}
            onClick={() => {
              if (activeTab !== 'packages') {
                setValue('invoiceNumber', generateInvoiceNumber());
              }
              setActiveTab('packages');
              setValue('docType', pkgOutputDocType);
              setValue('isPackageDoc', true);
            }}
          >
            <span className="tab-inner">
              <span className="tab-icon" aria-hidden><Layers size={16} aria-hidden /></span>
              Packages
            </span>
          </button>
      </div>
  <FieldArrayContext.Provider value={{ fields, append, remove, replace }}>
    <FormProvider {...methods}>
    <form onSubmit={handleSubmit((d) => onSubmit(d, 'download'), onInvalid)}>
        {/* Hidden company fields to include in payload without occupying UI space */}
        <input type="hidden" {...register('invoiceNumber')} />

        <section>
          <h2><span className="h2-icon" aria-hidden><Users size={18} /></span> Client (optional)</h2>
          <div className="grid">
            <div className="field-group">
              <span>Title</span>
              <div className="segmented segmented-wide" role="radiogroup" aria-label="Client Title">
                <span className="seg-option">
                  <input id="ctitle-mr" className="seg-radio" type="radio" value="Mr" {...register('client.title')} />
                  <label htmlFor="ctitle-mr"><User size={16} aria-hidden /> Mr</label>
                </span>
                <span className="seg-option">
                  <input id="ctitle-mrs" className="seg-radio" type="radio" value="Mrs" {...register('client.title')} />
                  <label htmlFor="ctitle-mrs"><UserRound size={16} aria-hidden /> Mrs</label>
                </span>
              </div>
            </div>
            <label>
              Name (optional){' '}
              <input autoComplete="name" spellCheck={false} autoCorrect="off" {...register('client.name')} />
            </label>
            <label>
              <span className="label-icon"><Phone size={15} aria-hidden /> <span>Phone (optional)</span></span>
              <input type="tel" autoComplete="tel" spellCheck={false} autoCorrect="off" {...register('client.phone')} />
            </label>
          </div>
        </section>

        <section>
          <h2><span className="h2-icon" aria-hidden><Calendar size={18} /></span> Details</h2>
          <div className="grid">
          <label>
              <span className="label-icon"><Calendar size={15} aria-hidden /> <span>Date</span></span>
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
      {effectiveDocType !== 'receipt' && (
              <label>
                <span className="label-icon"><Calendar size={15} aria-hidden /> <span>{effectiveDocType === 'quote' ? 'Valid Until' : 'Due Date'}</span></span>
                <Controller
                  name="dueDate"
                  control={control}
                  render={({ field }) => (
                    <DatePicker value={field.value} onChange={field.onChange} />
                  )}
                />
              </label>
            )}
            {!isPackagesTab && docType === 'invoice' && (
              <label>
                <span className="label-icon"><Percent size={15} aria-hidden /> <span>Tax Rate (%)</span></span>
                <input
                  type="number"
                  min={0}
                  step={0.01}
                  value={taxRate ? Math.round(taxRate * 10000) / 100 : ''}
                  placeholder="0"
                  onChange={(e) => {
                    const raw = e.target.value;
                    setValue('taxRate', raw === '' ? 0 : Math.max(0, Number(raw) / 100));
                  }}
                />
              </label>
            )}
            {effectiveDocType !== 'receipt' && (
              <label>
                <span className="label-icon"><Sparkles size={15} aria-hidden /> <span>Event Type (optional)</span></span>
                <Controller
                  name="eventType"
                  control={control}
                  render={({ field }) => (
                    <select
                      value={field.value || ''}
                      onChange={(e) => {
                        const val = (e.target.value || undefined) as EventType | undefined;
                        field.onChange(val);
                        if (val && !isPackagesTab) setValue('designStyle', EVENT_META[val].suggestedTheme);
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
            {!isPackagesTab && docType !== 'receipt' && (
              <div className="field-group">
                <span className="label-icon"><Shapes size={15} aria-hidden /> <span>Item Icons (Premium PDF)</span></span>
                <div className="segmented segmented-wide" role="radiogroup" aria-label="Item Icons">
                  <span className="seg-option">
                    <input id="icon-abstract" className="seg-radio" type="radio" value="abstract" {...register('iconStyle')} />
                    <label htmlFor="icon-abstract"><Shapes size={16} aria-hidden /> <span>Abstract</span></label>
                  </span>
                  <span className="seg-option">
                    <input id="icon-image" className="seg-radio" type="radio" value="image" {...register('iconStyle')} />
                    <label htmlFor="icon-image"><ImageIcon size={16} aria-hidden /> <span>Real Image</span></label>
                  </span>
                </div>
              </div>
            )}
            {!isPackagesTab && (
              <div className="field-group field-full">
                <span className="label-icon"><Palette size={15} aria-hidden /> <span>Design Style</span></span>
                <div className="theme-grid" role="radiogroup" aria-label="Design Style">
                  {THEME_OPTIONS.map((t) => (
                    <div className="theme-option" key={t.id}>
                      <input id={`style-${t.id}`} className="theme-radio" type="radio" value={t.id} {...register('designStyle')} />
                      <label htmlFor={`style-${t.id}`} className="theme-card">
                        <span className="theme-swatch" style={{ background: t.accent }} aria-hidden />
                        <span>{t.label}</span>
                      </label>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        {isPackagesTab && (
          <Suspense fallback={<div style={{ padding: '32px 20px', textAlign: 'center', color: 'var(--muted)' }}>Loading Packages builder...</div>}>
            <PackagesBuilder
              outputDocType={pkgOutputDocType}
              onChangeOutputDocType={(nextType) => {
                setPkgTouched(true);
                if (nextType !== pkgOutputDocType) {
                  setValue('invoiceNumber', generateInvoiceNumber());
                }
                setPkgOutputDocType(nextType);
                setValue('docType', nextType);
                if (nextType === 'receipt') {
                  const sub = pkgSets.reduce((sum, s) => sum + computePackageSetSubtotal(s), 0);
                  const tax = !pkgUseCustomTotal ? sub * (pkgTaxRate || 0) : 0;
                  const tot = pkgUseCustomTotal ? Number(pkgCustomTotal) || 0 : sub + tax;
                  const payment = getValues('payment');
                  const today = toLocalISODate();
                  if (!payment) {
                    setValue('payment', { amount: tot, date: today, method: 'Online', type: 'Advance', reference: '' });
                  } else {
                    if (!payment.amount) setValue('payment.amount', tot);
                    if (!payment.method) setValue('payment.method', 'Online');
                    if (!payment.type) setValue('payment.type', 'Advance');
                  }
                }
              }}
              packageTier={pkgTier}
              onChangePackageTier={(t) => { setPkgTouched(true); setPkgTier(t); }}
              packageBadge={pkgBadge}
              onChangePackageBadge={(b) => { setPkgTouched(true); setPkgBadge(b); }}
              sets={pkgSets}
              onChangeSets={(s) => { setPkgTouched(true); setPkgSets(s); }}
              taxRate={pkgTaxRate}
              onChangeTaxRate={(r) => { setPkgTouched(true); setPkgTaxRate(r); }}
              useCustomTotal={pkgUseCustomTotal}
              onChangeUseCustomTotal={(u) => { setPkgTouched(true); setPkgUseCustomTotal(u); }}
              customTotal={pkgCustomTotal}
              onChangeCustomTotal={(c) => { setPkgTouched(true); setPkgCustomTotal(c); }}
              showSnack={showSnack}
            />
          </Suspense>
        )}

        {effectiveDocType === 'receipt' && (
          <section>
            <h2><span className="h2-icon" aria-hidden><Banknote size={18} /></span> Payment</h2>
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
              <div className="field-group">
                <span className="label-icon"><ArrowDownToLine size={15} aria-hidden /> <span>Payment Type</span></span>
                <div className="segmented segmented-wide" role="radiogroup" aria-label="Payment Type">
                  <span className="seg-option">
                    <input id="ptype-adv" className="seg-radio" type="radio" value="Advance" {...register('payment.type')} />
                    <label htmlFor="ptype-adv"><ArrowDownToLine size={16} aria-hidden /> <span>Advance</span></label>
                  </span>
                  <span className="seg-option">
                    <input id="ptype-bal" className="seg-radio" type="radio" value="Balance" {...register('payment.type')} />
                    <label htmlFor="ptype-bal"><Scale size={16} aria-hidden /> <span>Balance</span></label>
                  </span>
                </div>
              </div>
              <label>
                <span className="label-icon"><Calendar size={15} aria-hidden /> <span>Received Date</span></span>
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
              <div className="field-group">
                <span className="label-icon"><Banknote size={15} aria-hidden /> <span>Method</span></span>
                <div className="segmented segmented-wide" role="radiogroup" aria-label="Payment Method">
                  <span className="seg-option">
                    <input id="method-upi" className="seg-radio" type="radio" value="Online" {...register('payment.method')} />
                    <label htmlFor="method-upi"><Smartphone size={16} aria-hidden /> <span>Online</span></label>
                  </span>
                  <span className="seg-option">
                    <input id="method-cash" className="seg-radio" type="radio" value="Cash" {...register('payment.method')} />
                    <label htmlFor="method-cash"><Banknote size={16} aria-hidden /> <span>Cash</span></label>
                  </span>
                </div>
              </div>
            </div>
          </section>
        )}

        {!isPackagesTab && docType !== 'receipt' && (
          <section>
            <h2><span className="h2-icon" aria-hidden><List size={18} /></span> Line Items</h2>
            
            {(docType === 'quote' || docType === 'invoice') && (
              <Suspense fallback={<div style={{ padding: '12px 0', color: 'var(--muted)', fontSize: '13px' }}>Loading templates...</div>}>
                <DecoratorTemplateAccordion showSnack={showSnack} />
              </Suspense>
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

        {!isPackagesTab && docType === 'invoice' && (
          <InvoiceTotals control={control} register={register} taxRate={taxRate} />
        )}

        {!isPackagesTab && docType !== 'receipt' && (
          <section>
            <h2><span className="h2-icon" aria-hidden><CalendarClock size={18} /></span> Event Timeline (optional)</h2>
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

        {effectiveDocType !== 'receipt' && (
          <section>
            <h2><span className="h2-icon" aria-hidden><ScrollText size={18} /></span> Terms &amp; Conditions (optional)</h2>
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
          <button type="button" onClick={handleSubmit((d) => onSubmit(d, 'share'), onInvalid)} disabled={isSubmitting || submitting} className="secondary-btn" style={{ flex: 1 }}>
            <Share2 size={18} aria-hidden /> Share Directly
          </button>
          <button type="submit" disabled={isSubmitting || submitting} style={{ flex: 1 }}>
            <FileDown size={18} aria-hidden /> Generate PDF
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
            className="btn-primary"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}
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

function getTabIcon(type: DocType) {
  switch (type) {
    case 'quote':
      return <MessageSquareQuote size={16} aria-hidden />;
    case 'invoice':
      return <FileText size={16} aria-hidden />;
    case 'receipt':
      return <Receipt size={16} aria-hidden />;
  }
}
