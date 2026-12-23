import { Suspense, createContext, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Controller, useFieldArray, useForm, FormProvider, useWatch } from 'react-hook-form';
import {
  ArrowDownToLine,
  Banknote,
  Building2,
  Calendar,
  CalendarClock,
  ChevronDown,
  Clock,
  Eye,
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
  RefreshCw,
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
import { UserMenuButton } from './auth/AuthGate';
import DatePicker from './components/DatePicker';
import InvoiceItemsTable from './components/InvoiceItemsTable';
import LiveDocumentPreview from './components/LiveDocumentPreview';
import Loader from './components/Loader';
import ShareReadyModal from './components/ShareReadyModal';
import Snackbar from './components/Snackbar';
import ThemeGalleryPicker from './components/ThemeGalleryPicker';
const InvoiceHistory = lazy(() => import('./components/InvoiceHistory'));
const DecoratorTemplateAccordion = lazy(() => import('./components/DecoratorTemplateAccordion'));
const PackagesBuilder = lazy(() => import('./components/PackagesBuilder'));
import { API_BASE, VENDOR } from './config';
import { computePackageSetSubtotal, createElitePresetSets, normalizeSetEntries } from './data/packagePresets';
import type { HistoryLoadMode } from './components/HistoryRecordDetails';
import { getRecordValue, type HistoryRecord } from './utils/historyUtils';
import { useDraftAutosave } from './hooks/useDraftAutosave';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { applyServiceWorkerUpdate } from './pwa/registerSW';
import {
  PDF_REQUEST_TIMEOUT_MS,
  base64ToPdfBlob,
  closePdfPlaceholder,
  detectPlatform,
  openPdfPlaceholder,
  triggerPdfDownload,
  trySharePdfFile,
} from './utils/pdfDelivery';
import { EVENT_META } from '@m-decorator/shared';
import type { DocType, Invoice, DesignStyle, EventType, PackageSet, PackageTier } from '@m-decorator/shared';
const logo =
  typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL
    ? `${import.meta.env.BASE_URL}mlogo.png`
    : '/mlogo.png';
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

const EVENT_TYPE_OPTIONS: Array<{ id: EventType; label: string }> = (Object.keys(EVENT_META) as EventType[]).map(
  (id) => ({
    id,
    label: EVENT_META[id].label,
  })
);

const InvoiceTotals = ({ control, register, taxRate }: { control: any; register: any; taxRate: number }) => {
  const items = useWatch({ control, name: 'items' });
  const useCustomTotal = useWatch({ control, name: 'useCustomTotal' });
  const subtotal = (items || []).reduce(
    (sum: number, it: any) => sum + (Number(it.quantity) || 0) * (Number(it.unitPrice) || 0),
    0
  );
  const tax = subtotal * taxRate;
  const total = subtotal + tax;

  return (
    <div className="totals-strip">
      <label className="totals-toggle">
        <input type="checkbox" {...register('useCustomTotal')} />
        <span>Use custom total</span>
      </label>
      <div className="totals-values">
        {useCustomTotal ? (
          <label className="totals-custom-field">
            <span>Total (₹)</span>
            <input type="number" inputMode="decimal" step="0.01" {...register('customTotal', { valueAsNumber: true })} />
          </label>
        ) : (
          <>
            {taxRate > 0 && (
              <div className="totals-line">
                <span>Subtotal</span>
                <strong>{currency(subtotal)}</strong>
              </div>
            )}
            {taxRate > 0 && (
              <div className="totals-line">
                <span>Tax</span>
                <strong>{currency(tax)}</strong>
              </div>
            )}
            <div className="totals-line is-grand">
              <span>Invoice Total</span>
              <strong>{currency(total)}</strong>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default function App() {
  const [view, setView] = useState<'form' | 'history'>('form');
  const [showLoader, setShowLoader] = useState(false);
  const [companyOpen, setCompanyOpen] = useState(false);
  const [previewModalOpen, setPreviewModalOpen] = useState(false);
  const [timelineOpen, setTimelineOpen] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);
  const companyRef = useRef<HTMLDivElement>(null);

  const methods = useForm<InvoiceForm>({ defaultValues });
  const {
    register,
    handleSubmit,
    control,
    watch,
    setValue,
    getValues,
    setFocus,
    reset,
    formState: { errors, isSubmitting },
  } = methods;
  const { fields, append, remove, replace } = useFieldArray({ control, name: 'items' });
  const { fields: timelineFields, append: appendTimeline, remove: removeTimeline } = useFieldArray({
    control,
    name: 'timeline',
  });

  const isOnline = useOnlineStatus();

  const [activeTab, setActiveTab] = useState<'quote' | 'invoice' | 'receipt' | 'packages'>('quote');
  const [pkgOutputDocType, setPkgOutputDocType] = useState<DocType>('quote');
  const [pkgTier, setPkgTier] = useState<PackageTier>('elite');
  const [pkgBadge, setPkgBadge] = useState<string>('ELITE PACKAGE');
  const [pkgSets, setPkgSets] = useState<PackageSet[]>(() => createElitePresetSets());
  const [pkgTaxRate, setPkgTaxRate] = useState<number>(0);
  const [pkgUseCustomTotal, setPkgUseCustomTotal] = useState<boolean>(false);
  const [pkgCustomTotal, setPkgCustomTotal] = useState<number | undefined>(undefined);
  const [pkgTouched, setPkgTouched] = useState<boolean>(false);

  useEffect(() => {
    const onDoc = (e: Event) => {
      if (companyRef.current && !companyRef.current.contains(e.target as Node)) setCompanyOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCompanyOpen(false);
        setPreviewModalOpen(false);
      }
    };
    document.addEventListener('pointerdown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  useEffect(() => {
    if (!previewModalOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [previewModalOpen]);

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
      if (Array.isArray(data.timeline) && data.timeline.length > 0) setTimelineOpen(true);
      if (data.terms && data.terms.trim() !== '') setTermsOpen(true);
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

  const [snackOpen, setSnackOpen] = useState(false);
  const [snackMsg, setSnackMsg] = useState('');
  const [snackVariant, setSnackVariant] = useState<'success' | 'error' | 'info' | 'warning'>('info');
  const [readyShareFile, setReadyShareFile] = useState<File | null>(null);
  const [readyShareDocType, setReadyShareDocType] = useState<string>('document');
  const [swUpdateReg, setSwUpdateReg] = useState<ServiceWorkerRegistration | null>(null);
  const actionsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onSwUpdate = (e: Event) => {
      const reg = (e as CustomEvent<ServiceWorkerRegistration>).detail;
      if (reg) setSwUpdateReg(reg);
    };
    window.addEventListener('mdecorator:sw-update', onSwUpdate);
    return () => window.removeEventListener('mdecorator:sw-update', onSwUpdate);
  }, []);

  const scrollToGeneratePdf = useCallback(() => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        actionsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
      });
    });
  }, []);

  const showSnack = useCallback((message: string, variant: 'success' | 'error' | 'info' | 'warning' = 'info') => {
    setSnackMsg(message);
    setSnackVariant(variant);
    setSnackOpen(true);
  }, []);

  // Watch form fields for the live document preview & sticky total bar
  const watchedDocType = useWatch({ control, name: 'docType' }) as DocType | undefined;
  const watchedDesignStyle = useWatch({ control, name: 'designStyle' }) as DesignStyle | undefined;
  const watchedEventType = useWatch({ control, name: 'eventType' }) as EventType | undefined;
  const watchedInvoiceNumber = useWatch({ control, name: 'invoiceNumber' }) as string | undefined;
  const watchedInvoiceDate = useWatch({ control, name: 'invoiceDate' }) as string | undefined;
  const watchedDueDate = useWatch({ control, name: 'dueDate' }) as string | undefined;
  const watchedClientTitle = useWatch({ control, name: 'client.title' }) as string | undefined;
  const watchedClientName = useWatch({ control, name: 'client.name' }) as string | undefined;
  const watchedClientPhone = useWatch({ control, name: 'client.phone' }) as string | undefined;
  const watchedItems = useWatch({ control, name: 'items' }) || [];
  const watchedTaxRate = useWatch({ control, name: 'taxRate' }) || 0;
  const watchedUseCustomTotal = useWatch({ control, name: 'useCustomTotal' }) || false;
  const watchedCustomTotal = useWatch({ control, name: 'customTotal' }) as number | undefined;
  const watchedPayment = useWatch({ control, name: 'payment' });
  const watchedTimeline = useWatch({ control, name: 'timeline' }) || [];
  const watchedTerms = useWatch({ control, name: 'terms' }) as string | undefined;

  const docType = watchedDocType;
  const taxRate = watchedTaxRate;
  const isPackagesTab = activeTab === 'packages';
  const effectiveDocType: DocType = isPackagesTab ? pkgOutputDocType : docType || 'quote';

  // Compute live total & item count for sticky action bar
  const { liveGrandTotal, liveItemCount } = useMemo(() => {
    if (effectiveDocType === 'receipt') {
      return { liveGrandTotal: Number(watchedPayment?.amount) || 0, liveItemCount: 0 };
    }
    if (isPackagesTab) {
      const sub = pkgSets.reduce((sum, s) => sum + computePackageSetSubtotal(s), 0);
      const tax = pkgOutputDocType === 'invoice' && !pkgUseCustomTotal ? sub * (pkgTaxRate || 0) : 0;
      const tot = pkgUseCustomTotal ? Number(pkgCustomTotal) || 0 : sub + tax;
      const count = pkgSets.reduce((sum, s) => sum + normalizeSetEntries(s).length, 0);
      return { liveGrandTotal: tot, liveItemCount: count };
    }
    const sub = (watchedItems || []).reduce(
      (sum: number, it: any) => sum + (Number(it?.quantity) || 0) * (Number(it?.unitPrice) || 0),
      0
    );
    const tax = docType === 'invoice' && !watchedUseCustomTotal ? sub * (watchedTaxRate || 0) : 0;
    const tot = watchedUseCustomTotal ? Number(watchedCustomTotal) || 0 : sub + tax;
    const filledCount = (watchedItems || []).filter((it: any) => (it?.description || '').trim() !== '').length;
    return { liveGrandTotal: tot, liveItemCount: filledCount };
  }, [
    effectiveDocType,
    isPackagesTab,
    pkgSets,
    pkgOutputDocType,
    pkgUseCustomTotal,
    pkgTaxRate,
    pkgCustomTotal,
    watchedItems,
    docType,
    watchedUseCustomTotal,
    watchedTaxRate,
    watchedCustomTotal,
    watchedPayment?.amount,
  ]);

  // Load a saved document from History (reuse, edit in-place, or convert to invoice/receipt)
  const handleLoadFromHistory = useCallback(
    (record: HistoryRecord, mode: HistoryLoadMode = 'reuse') => {
      const nextType: DocType =
        mode === 'convert-invoice'
          ? 'invoice'
          : mode === 'convert-receipt'
            ? 'receipt'
            : record.docType || 'quote';
      const isEdit = mode === 'edit';
      const targetNumber =
        isEdit && record.invoiceNumber ? String(record.invoiceNumber) : generateInvoiceNumber();
      const targetDate =
        isEdit && record.invoiceDate ? String(record.invoiceDate) : toLocalISODate();
      const restoredTimeline = Array.isArray(record.timeline) ? record.timeline : [];
      const restoredTerms = typeof record.terms === 'string' ? record.terms : '';
      const restoredNotes = typeof record.notes === 'string' ? record.notes : '';

      if (record.isPackageDoc) {
        const tier: PackageTier = record.packageTier === 'premium' ? 'premium' : 'elite';
        setPkgTouched(true);
        setActiveTab('packages');
        setPkgOutputDocType(nextType);
        setPkgTier(tier);
        setPkgBadge(record.packageBadge || (tier === 'elite' ? 'ELITE PACKAGE' : 'PREMIUM PACKAGE'));
        setPkgSets(
          Array.isArray(record.packageSets) && record.packageSets.length > 0
            ? record.packageSets
            : createElitePresetSets()
        );
        setPkgTaxRate(Number(record.taxRate) || 0);
        setPkgUseCustomTotal(Boolean(record.useCustomTotal));
        setPkgCustomTotal(record.customTotal);
      } else {
        setPkgTouched(false);
        setActiveTab(nextType);
      }

      const nextPayment =
        mode === 'convert-receipt'
          ? {
              amount: getRecordValue(record),
              date: toLocalISODate(),
              method: 'Online',
              type: 'Advance' as const,
              reference: record.invoiceNumber || '',
            }
          : record.payment
            ? {
                amount: Number(record.payment.amount) || 0,
                date: isEdit && record.payment.date ? String(record.payment.date) : toLocalISODate(),
                method: record.payment.method || 'Online',
                type: record.payment.type || 'Advance',
                reference: record.payment.reference || '',
              }
            : undefined;

      reset({
        ...defaultValues,
        invoiceNumber: targetNumber,
        invoiceDate: targetDate,
        dueDate: isEdit || mode === 'reuse' ? record.dueDate || '' : '',
        docType: nextType,
        designStyle:
          record.designStyle && record.designStyle !== 'elitePackage' && record.designStyle !== 'premiumPackage'
            ? record.designStyle
            : 'legacy',
        iconStyle: record.iconStyle || 'abstract',
        eventType: record.eventType || undefined,
        client: {
          title: record.client?.title,
          name: record.client?.name || '',
          address: record.client?.address || '',
          phone: record.client?.phone || '',
          email: record.client?.email || '',
        },
        items:
          !record.isPackageDoc && Array.isArray(record.items) && record.items.length > 0
            ? record.items.map((it) => ({
                description: it.description || '',
                quantity: it.quantity ?? 1,
                unitPrice: it.unitPrice ?? 0,
                hideAmount: Boolean(it.hideAmount),
                showHyphen: Boolean(it.showHyphen),
              }))
            : [{ description: '', quantity: 1, unitPrice: 0 }],
        taxRate: Number(record.taxRate) || 0,
        useCustomTotal: Boolean(record.useCustomTotal),
        customTotal: record.customTotal,
        payment: nextPayment,
        timeline: restoredTimeline,
        terms: restoredTerms,
        notes: restoredNotes,
      });

      setTimelineOpen(restoredTimeline.length > 0);
      setTermsOpen(restoredTerms.trim() !== '');
      setView('form');

      const label = record.client?.name || record.invoiceNumber || 'document';
      if (mode === 'edit') {
        showSnack(`Editing "${record.invoiceNumber}" — generating PDF will update this record.`, 'info');
      } else if (mode === 'convert-invoice') {
        showSnack(`Converted "${label}" into a new invoice draft.`, 'info');
      } else if (mode === 'convert-receipt') {
        showSnack(`Prepared a new payment receipt from "${label}".`, 'info');
      } else {
        showSnack(`Loaded "${label}" as a new draft.`, 'info');
      }
    },
    [reset, showSnack]
  );

  const [submitting, setSubmitting] = useState(false);
  const onSubmit = async (data: InvoiceForm, action: 'download' | 'share' = 'download') => {
    if (submitting) return;
    setSubmitting(true);
    setShowLoader(true);
    let popupRef: Window | null = null;
    try {
      const effectiveType: DocType = isPackagesTab ? pkgOutputDocType : data.docType || 'invoice';

      if (effectiveType === 'receipt' && (!data.payment?.date || String(data.payment.date).trim() === '')) {
        showSnack('Please select the Received Date before generating the receipt.', 'error');
        try {
          setFocus('payment.date' as any);
        } catch {}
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
        const parseOptionalQty = (raw?: string): number | null => {
          const trimmed = (raw || '').trim();
          if (!trimmed) return null;
          const parsed = Number.parseInt(trimmed, 10);
          return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
        };
        pkgFlattenedItems = cleanedPkgSets.flatMap((s) =>
          (s.entries || []).flatMap((entry) => {
            if (entry.kind === 'single') {
              const numericQty = parseOptionalQty(entry.quantityText);
              const desc = `${s.title} - ${entry.name}${entry.subtitle ? ` (${entry.subtitle})` : ''}`;
              const itemAmt = Number(entry.amount) || 0;
              return [
                {
                  description: desc,
                  quantity: numericQty,
                  unitPrice: numericQty ? itemAmt / numericQty : itemAmt,
                  amount: itemAmt,
                },
              ];
            }
            return entry.items.map((it, idx) => {
              const numericQty = parseOptionalQty(it.quantityText);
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
      } else if (effectiveType !== 'receipt' && (!Array.isArray(data.items) || data.items.length === 0)) {
        showSnack('Please add at least one line item before generating the PDF.', 'error');
        return;
      }

      if (!navigator.onLine) {
        showSnack('You appear to be offline. Please check your connection and try again.', 'error');
        return;
      }

      const platform = detectPlatform();
      popupRef = action === 'download' ? openPdfPlaceholder(platform) : null;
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
            company: { name: VENDOR.name, address: VENDOR.address, phone: VENDOR.phone, email: VENDOR.email },
            whyChooseUs: VENDOR.whyChooseUs.length ? VENDOR.whyChooseUs : undefined,
            badges: VENDOR.badges.length ? VENDOR.badges : undefined,
            testimonials: VENDOR.testimonials.length ? VENDOR.testimonials : undefined,
          }
        : {
            ...data,
            isPackageDoc: false,
            invoiceNumber: invNo,
            company: { name: VENDOR.name, address: VENDOR.address, phone: VENDOR.phone, email: VENDOR.email },
            whyChooseUs: VENDOR.whyChooseUs.length ? VENDOR.whyChooseUs : undefined,
            badges: VENDOR.badges.length ? VENDOR.badges : undefined,
            testimonials: VENDOR.testimonials.length ? VENDOR.testimonials : undefined,
          };

      if (payload.payment && typeof payload.payment.amount !== 'number') {
        payload.payment.amount = Number(payload.payment.amount || 0);
      }

      if (!isPackagesTab && payload.items) {
        payload.items = payload.items.map((item) => {
          const rawQty = item.quantity;
          const rawPrice = item.unitPrice;
          const qty =
            rawQty === '' || rawQty === null || typeof rawQty === 'undefined' || Number.isNaN(Number(rawQty))
              ? null
              : Number(rawQty);
          const price =
            rawPrice === '' || rawPrice === null || typeof rawPrice === 'undefined' || Number.isNaN(Number(rawPrice))
              ? null
              : Number(rawPrice);
          const amt = qty !== null && price !== null ? qty * price : null;
          return { ...item, quantity: qty, unitPrice: price, amount: amt };
        });
      }

      payload.subtotal = isPackagesTab
        ? pkgSubtotalVal
        : (payload.items || []).reduce((sum, it) => sum + (it.amount || 0), 0) || 0;
      payload.taxAmount = payload.subtotal * (Number(payload.taxRate) || 0) || 0;
      payload.totalAmount = payload.useCustomTotal
        ? Number(payload.customTotal) || 0
        : payload.subtotal + payload.taxAmount || 0;

      const encodedPayload = btoa(encodeURIComponent(JSON.stringify(payload)));
      const token = await auth.currentUser?.getIdToken?.();
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), PDF_REQUEST_TIMEOUT_MS);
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
        closePdfPlaceholder(popupRef);
        const text = await res.text();
        showSnack(`Failed to generate PDF (${res.status}). ${text || 'Please try again.'}`, 'error');
        return;
      }

      const json = await res.json();
      if (!json.ok) throw new Error(json.error || 'Failed to generate PDF');

      const blob = base64ToPdfBlob(json.data);
      const prefix = getDocPrefix(payload.docType);
      const normalizedNo = (payload.invoiceNumber || 'download').replace(/[^a-z0-9-]/gi, '_');
      const filename = json.filename || `${prefix}-${normalizedNo}.pdf`;

      let shareUnsupportedFallback = false;
      if (action === 'share') {
        const file = new File([blob], filename, { type: 'application/pdf' });
        const docLabel = payload.docType || 'document';
        const outcome = await trySharePdfFile(
          file,
          `Please find attached your ${docLabel} from M DECORATOR. Kindly review and let us know if you have any questions.`
        );
        if (outcome === 'shared') {
          closePdfPlaceholder(popupRef);
          clearDraft();
          setPkgTouched(false);
          showSnack('Shared successfully.', 'success');
          return;
        }
        if (outcome === 'cancelled') {
          closePdfPlaceholder(popupRef);
          return;
        }
        if (outcome === 'gesture-expired') {
          closePdfPlaceholder(popupRef);
          setReadyShareDocType(docLabel);
          setReadyShareFile(file);
          return;
        }
        shareUnsupportedFallback = true;
      }

      triggerPdfDownload(blob, filename, popupRef, platform);
      clearDraft();
      setPkgTouched(false);
      showSnack(
        shareUnsupportedFallback
          ? 'Direct file sharing is not supported on this browser. PDF downloaded instead.'
          : 'PDF downloaded successfully.',
        shareUnsupportedFallback ? 'info' : 'success'
      );
    } catch (err: any) {
      closePdfPlaceholder(popupRef);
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

  const onInvalid = (errs: any) => {
    if (Array.isArray(errs?.items) && errs.items[0]?.description) {
      setFocus('items.0.description');
    } else if (errs?.invoiceDate) {
      setFocus('invoiceDate' as any);
    } else if (docType === 'receipt' && errs?.payment?.date) {
      setFocus('payment.date' as any);
    }

    const missing: string[] = [];
    if (errs?.invoiceDate) missing.push('Invoice date');
    if (docType === 'receipt' && errs?.payment?.date) missing.push('Received date');
    if (Array.isArray(errs?.items)) {
      const hasDescErr = errs.items.some((e: any) => e?.description);
      if (hasDescErr) missing.push('at least one Line item description');
    }

    const msg = missing.length
      ? `Please fill required fields: ${missing.join(', ')}.`
      : 'Please fill the required fields before generating the PDF.';
    showSnack(msg, 'error');
  };

  const previewElement = (compact = false) => (
    <LiveDocumentPreview
      isPackageDoc={isPackagesTab}
      docType={effectiveDocType}
      designStyle={watchedDesignStyle}
      eventType={watchedEventType}
      invoiceNumber={watchedInvoiceNumber}
      invoiceDate={watchedInvoiceDate}
      dueDate={watchedDueDate}
      clientTitle={watchedClientTitle}
      clientName={watchedClientName}
      clientPhone={watchedClientPhone}
      items={watchedItems}
      taxRate={watchedTaxRate}
      useCustomTotal={watchedUseCustomTotal}
      customTotal={watchedCustomTotal}
      payment={watchedPayment}
      timeline={watchedTimeline}
      terms={watchedTerms}
      packageTier={pkgTier}
      packageBadge={pkgBadge}
      packageSets={pkgSets}
      compact={compact}
    />
  );

  const workspaceHeading = isPackagesTab
    ? 'Package Builder'
    : docType === 'quote'
      ? 'New Quote'
      : docType === 'receipt'
        ? 'Payment Receipt'
        : 'New Invoice';

  return (
    <div className="app-shell">
      {showLoader && <Loader text="Generating PDF, please wait…" />}

      {/* ── Sticky Full-Width Top Navigation Bar ── */}
      <header className="app-topbar">
        <div className="app-topbar__inner">
          <button
            type="button"
            className="app-brand"
            onClick={() => setView('form')}
            aria-label="M Decorator Studio home"
          >
            <img className="app-brand__logo" src={logo} alt="" width={34} height={34} />
            <span className="app-brand__wordmark">M Decorator</span>
          </button>

          <nav className="app-nav" aria-label="Workspace">
            <button
              type="button"
              className={`app-nav__btn${view === 'form' ? ' is-active' : ''}`}
              onClick={() => setView('form')}
              aria-current={view === 'form' ? 'page' : undefined}
            >
              <FileText size={15} aria-hidden="true" />
              <span>Create</span>
            </button>
            <button
              type="button"
              className={`app-nav__btn${view === 'history' ? ' is-active' : ''}`}
              onClick={() => setView('history')}
              aria-current={view === 'history' ? 'page' : undefined}
            >
              <FileClock size={15} aria-hidden="true" />
              <span>History</span>
            </button>
          </nav>

          <div className="app-topbar__right">
            {view === 'form' && lastSavedAt && (
              <span className="topbar-draft-chip" aria-live="polite">
                <Clock size={13} aria-hidden="true" />
                <span>Saved {formatRelativeTime(lastSavedAt.toISOString())}</span>
              </span>
            )}

            <div className="company-popover-wrap" ref={companyRef}>
              <button
                type="button"
                className="topbar-icon-btn"
                onClick={() => setCompanyOpen((v) => !v)}
                aria-expanded={companyOpen}
                aria-haspopup="dialog"
                title="Company details"
              >
                <Building2 size={16} aria-hidden="true" />
                <span className="topbar-company-label">Business</span>
              </button>
              {companyOpen && (
                <div className="company-popover" role="dialog" aria-label="Company details">
                  <div className="company-label">Issued By</div>
                  <div className="company-name">{VENDOR.name}</div>
                  {VENDOR.address && <div className="company-line">{VENDOR.address}</div>}
                  {VENDOR.phone && <div className="company-line">{VENDOR.phone}</div>}
                  {VENDOR.email && <div className="company-line">{VENDOR.email}</div>}
                </div>
              )}
            </div>

            <UserMenuButton />
          </div>
        </div>
      </header>

      {/* ── Slim Utility Notices (SW Update / Offline / Draft Restore) ── */}
      {(swUpdateReg || !isOnline || draftAvailable) && (
        <div className="app-notices">
          {swUpdateReg && (
            <div className="status-banner draft-banner" role="status">
              <span>A newer version of M Decorator is ready.</span>
              <div className="status-banner-actions">
                <button type="button" className="secondary-btn" onClick={() => setSwUpdateReg(null)}>
                  Later
                </button>
                <button type="button" onClick={() => applyServiceWorkerUpdate(swUpdateReg)}>
                  <RefreshCw size={14} aria-hidden="true" /> Update
                </button>
              </div>
            </div>
          )}
          {!isOnline && (
            <div className="status-banner offline-banner" role="status">
              <span className="status-banner-msg">
                <WifiOff size={15} aria-hidden="true" /> Offline — edits save locally, PDF export needs a connection.
              </span>
            </div>
          )}
          {draftAvailable && (
            <div className="status-banner draft-banner" role="status">
              <span>Saved draft found from {formatRelativeTime(draftSavedAt)}.</span>
              <div className="status-banner-actions">
                <button type="button" className="secondary-btn" onClick={discardDraft}>
                  <Trash2 size={14} aria-hidden="true" /> Discard
                </button>
                <button type="button" onClick={restoreDraft}>
                  <RotateCcw size={14} aria-hidden="true" /> Restore
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Main Content Area ── */}
      <main className="app-main">
        {view === 'history' ? (
          <Suspense fallback={<div className="history-state">Loading history…</div>}>
            <InvoiceHistory
              showSnack={showSnack}
              onLoadDocument={handleLoadFromHistory}
              onStartNew={() => setView('form')}
            />
          </Suspense>
        ) : (
          <FieldArrayContext.Provider value={{ fields, append, remove, replace }}>
            <FormProvider {...methods}>
              <form
                onSubmit={handleSubmit((d) => onSubmit(d, 'download'), onInvalid)}
                className="workbench-form"
              >
                <input type="hidden" {...register('invoiceNumber')} />

                <div className="workbench-header">
                  <div className="workbench-header__title">
                    <h1 className="page-title">{workspaceHeading}</h1>
                    <span className="doc-ref-chip doc-tabular">{watchedInvoiceNumber || 'INV-DRAFT'}</span>
                  </div>

                  <button
                    type="button"
                    className="secondary-btn preview-trigger-mobile"
                    onClick={() => setPreviewModalOpen(true)}
                  >
                    <Eye size={15} aria-hidden="true" />
                    <span>Preview</span>
                  </button>
                </div>

                {/* Document Type Tabs */}
                <div className="tabs" role="tablist" aria-label="Document Type">
                  {(['quote', 'invoice', 'receipt'] as DocType[]).map((type) => (
                    <button
                      key={type}
                      type="button"
                      role="tab"
                      aria-selected={activeTab === type}
                      className={activeTab === type ? 'tab active' : 'tab'}
                      onClick={() => {
                        if (type !== docType || activeTab !== type) {
                          setValue('invoiceNumber', generateInvoiceNumber());
                        }
                        setActiveTab(type);
                        setValue('docType', type);
                        setValue('isPackageDoc', false);
                        if (type === 'receipt') {
                          const currentItems = getValues('items');
                          const tRate = getValues('taxRate') || 0;
                          const useCustom = getValues('useCustomTotal');
                          const custom = getValues('customTotal');
                          const sub = (currentItems || []).reduce(
                            (sum: number, it) => sum + (Number(it.quantity) || 0) * (Number(it.unitPrice) || 0),
                            0
                          );
                          const tot = useCustom ? Number(custom) || 0 : sub + sub * tRate;
                          const payment = getValues('payment');
                          const today = toLocalISODate();
                          if (!payment) {
                            setValue('payment', {
                              amount: tot,
                              date: today,
                              method: 'Online',
                              type: 'Advance',
                              reference: '',
                            });
                          } else {
                            if (!payment.method) setValue('payment.method', 'Online');
                            if (!payment.type) setValue('payment.type', 'Advance');
                          }
                        }
                      }}
                    >
                      <span className="tab-inner">
                        <span className="tab-icon" aria-hidden="true">
                          {getTabIcon(type)}
                        </span>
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
                      <span className="tab-icon" aria-hidden="true">
                        <Layers size={15} />
                      </span>
                      Packages
                    </span>
                  </button>
                </div>

                {/* ── Two-Column Desktop Split Workbench ── */}
                <div className="workbench-grid">
                  {/* Left: Streamlined Flat Editor */}
                  <div className="workbench-editor">
                    {/* Client Section */}
                    <section className="editor-section">
                      <div className="editor-section__head">
                        <h2>
                          <span className="h2-icon" aria-hidden="true">
                            <Users size={16} />
                          </span>
                          Client Details
                        </h2>
                        <span className="optional-pill">Optional</span>
                      </div>
                      <div className="grid grid-client">
                        <div className="field-group">
                          <span>Title</span>
                          <div className="segmented segmented-wide" role="radiogroup" aria-label="Client Title">
                            <span className="seg-option">
                              <input
                                id="ctitle-mr"
                                className="seg-radio"
                                type="radio"
                                value="Mr"
                                {...register('client.title')}
                              />
                              <label htmlFor="ctitle-mr">
                                <User size={15} aria-hidden="true" /> <span>Mr</span>
                              </label>
                            </span>
                            <span className="seg-option">
                              <input
                                id="ctitle-mrs"
                                className="seg-radio"
                                type="radio"
                                value="Mrs"
                                {...register('client.title')}
                              />
                              <label htmlFor="ctitle-mrs">
                                <UserRound size={15} aria-hidden="true" /> <span>Mrs</span>
                              </label>
                            </span>
                          </div>
                        </div>
                        <label>
                          Client Name
                          <input
                            autoComplete="name"
                            spellCheck={false}
                            autoCorrect="off"
                            placeholder="e.g. Karthik Sundaram"
                            {...register('client.name')}
                          />
                        </label>
                        <label>
                          <span className="label-icon">
                            <Phone size={14} aria-hidden="true" /> <span>Phone</span>
                          </span>
                          <input
                            type="tel"
                            autoComplete="tel"
                            spellCheck={false}
                            autoCorrect="off"
                            placeholder="Mobile number"
                            {...register('client.phone')}
                          />
                        </label>
                      </div>
                    </section>

                    {/* Details Section */}
                    <section className="editor-section">
                      <div className="editor-section__head">
                        <h2>
                          <span className="h2-icon" aria-hidden="true">
                            <Calendar size={16} />
                          </span>
                          Document Details
                        </h2>
                      </div>
                      <div className="grid">
                        <div className="field-group">
                          <label htmlFor="invoice-date-input" className="label-icon">
                            <Calendar size={14} aria-hidden="true" /> <span>Date</span>
                          </label>
                          <Controller
                            name="invoiceDate"
                            control={control}
                            rules={{ required: 'Invoice date is required' }}
                            render={({ field }) => (
                              <DatePicker
                                id="invoice-date-input"
                                ref={field.ref}
                                value={field.value}
                                onChange={field.onChange}
                              />
                            )}
                          />
                          <span className="field-error-slot">
                            {errors.invoiceDate && <small>{errors.invoiceDate.message}</small>}
                          </span>
                        </div>
                        {effectiveDocType !== 'receipt' && (
                          <div className="field-group">
                            <label htmlFor="due-date-input" className="label-icon">
                              <Calendar size={14} aria-hidden="true" />{' '}
                              <span>{effectiveDocType === 'quote' ? 'Valid Until' : 'Due Date'}</span>
                            </label>
                            <Controller
                              name="dueDate"
                              control={control}
                              render={({ field }) => (
                                <DatePicker
                                  id="due-date-input"
                                  ref={field.ref}
                                  value={field.value}
                                  onChange={field.onChange}
                                />
                              )}
                            />
                            <span className="field-error-slot" />
                          </div>
                        )}
                        {!isPackagesTab && docType === 'invoice' && (
                          <label>
                            <span className="label-icon">
                              <Percent size={14} aria-hidden="true" /> <span>Tax Rate (%)</span>
                            </span>
                            <input
                              type="number"
                              inputMode="decimal"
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
                            <span className="label-icon">
                              <Sparkles size={14} aria-hidden="true" /> <span>Event Occasion</span>
                            </span>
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
                                  <option value="">Select an occasion…</option>
                                  {EVENT_TYPE_OPTIONS.map((o) => (
                                    <option key={o.id} value={o.id}>
                                      {o.label}
                                    </option>
                                  ))}
                                </select>
                              )}
                            />
                          </label>
                        )}
                        {!isPackagesTab && docType !== 'receipt' && (
                          <div className="field-group field-full">
                            <span className="label-icon">
                              <Shapes size={14} aria-hidden="true" /> <span>Item Icons on Premium PDF</span>
                            </span>
                            <div className="segmented segmented-wide segmented-inline" role="radiogroup" aria-label="Item Icons">
                              <span className="seg-option">
                                <input
                                  id="icon-abstract"
                                  className="seg-radio"
                                  type="radio"
                                  value="abstract"
                                  {...register('iconStyle')}
                                />
                                <label htmlFor="icon-abstract">
                                  <Shapes size={15} aria-hidden="true" /> <span>Abstract</span>
                                </label>
                              </span>
                              <span className="seg-option">
                                <input
                                  id="icon-image"
                                  className="seg-radio"
                                  type="radio"
                                  value="image"
                                  {...register('iconStyle')}
                                />
                                <label htmlFor="icon-image">
                                  <ImageIcon size={15} aria-hidden="true" /> <span>Real Image</span>
                                </label>
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                    </section>

                    {/* Visual PDF Theme Gallery (standard documents) */}
                    {!isPackagesTab && (
                      <section className="editor-section">
                        <div className="editor-section__head">
                          <h2>
                            <span className="h2-icon" aria-hidden="true">
                              <Palette size={16} />
                            </span>
                            PDF Design Theme
                          </h2>
                          <span className="optional-pill">Updates preview live</span>
                        </div>
                        <ThemeGalleryPicker
                          value={watchedDesignStyle}
                          eventType={watchedEventType}
                          onChange={(nextStyle) => setValue('designStyle', nextStyle, { shouldDirty: true })}
                        />
                      </section>
                    )}

                    {/* Packages Builder */}
                    {isPackagesTab && (
                      <Suspense fallback={<div className="history-state">Loading Packages builder…</div>}>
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
                                setValue('payment', {
                                  amount: tot,
                                  date: today,
                                  method: 'Online',
                                  type: 'Advance',
                                  reference: '',
                                });
                              } else {
                                if (!payment.amount) setValue('payment.amount', tot);
                                if (!payment.method) setValue('payment.method', 'Online');
                                if (!payment.type) setValue('payment.type', 'Advance');
                              }
                            }
                          }}
                          packageTier={pkgTier}
                          onChangePackageTier={(t) => {
                            setPkgTouched(true);
                            setPkgTier(t);
                          }}
                          packageBadge={pkgBadge}
                          onChangePackageBadge={(b) => {
                            setPkgTouched(true);
                            setPkgBadge(b);
                          }}
                          sets={pkgSets}
                          onChangeSets={(s) => {
                            setPkgTouched(true);
                            setPkgSets(s);
                          }}
                          taxRate={pkgTaxRate}
                          onChangeTaxRate={(r) => {
                            setPkgTouched(true);
                            setPkgTaxRate(r);
                          }}
                          useCustomTotal={pkgUseCustomTotal}
                          onChangeUseCustomTotal={(u) => {
                            setPkgTouched(true);
                            setPkgUseCustomTotal(u);
                          }}
                          customTotal={pkgCustomTotal}
                          onChangeCustomTotal={(c) => {
                            setPkgTouched(true);
                            setPkgCustomTotal(c);
                          }}
                          showSnack={showSnack}
                        />
                      </Suspense>
                    )}

                    {/* Payment Section (Receipt) */}
                    {effectiveDocType === 'receipt' && (
                      <section className="editor-section">
                        <div className="editor-section__head">
                          <h2>
                            <span className="h2-icon" aria-hidden="true">
                              <Banknote size={16} aria-hidden="true" />
                            </span>
                            Payment Details
                          </h2>
                        </div>
                        <div className="grid">
                          <label>
                            Amount Received (₹)
                            <Controller
                              name="payment.amount"
                              control={control}
                              render={({ field }) => {
                                const n = typeof field.value === 'number' ? field.value : Number(field.value);
                                let display = '';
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
                                      if (cleaned === '') {
                                        field.onChange(0);
                                        return;
                                      }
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
                            <span className="field-error-slot" />
                          </label>
                          <div className="field-group">
                            <span className="label-icon">
                              <ArrowDownToLine size={14} aria-hidden="true" /> <span>Payment Type</span>
                            </span>
                            <div className="segmented segmented-wide" role="radiogroup" aria-label="Payment Type">
                              <span className="seg-option">
                                <input
                                  id="ptype-adv"
                                  className="seg-radio"
                                  type="radio"
                                  value="Advance"
                                  {...register('payment.type')}
                                />
                                <label htmlFor="ptype-adv">
                                  <ArrowDownToLine size={15} aria-hidden="true" /> <span>Advance</span>
                                </label>
                              </span>
                              <span className="seg-option">
                                <input
                                  id="ptype-bal"
                                  className="seg-radio"
                                  type="radio"
                                  value="Balance"
                                  {...register('payment.type')}
                                />
                                <label htmlFor="ptype-bal">
                                  <Scale size={15} aria-hidden="true" /> <span>Balance</span>
                                </label>
                              </span>
                            </div>
                          </div>
                          <div className="field-group">
                            <label htmlFor="received-date-input" className="label-icon">
                              <Calendar size={14} aria-hidden="true" /> <span>Received Date</span>
                            </label>
                            <Controller
                              name="payment.date"
                              control={control}
                              rules={{ required: docType === 'receipt' ? 'Received date is required' : (false as any) }}
                              render={({ field }) => (
                                <DatePicker
                                  id="received-date-input"
                                  ref={field.ref}
                                  value={field.value as any}
                                  onChange={field.onChange}
                                />
                              )}
                            />
                            <span className="field-error-slot">
                              {errors.payment?.date && (
                                <small>{String(errors.payment.date.message || 'Required')}</small>
                              )}
                            </span>
                          </div>
                          <div className="field-group">
                            <span className="label-icon">
                              <Smartphone size={14} aria-hidden="true" /> <span>Method</span>
                            </span>
                            <div className="segmented segmented-wide" role="radiogroup" aria-label="Payment Method">
                              <span className="seg-option">
                                <input
                                  id="method-upi"
                                  className="seg-radio"
                                  type="radio"
                                  value="Online"
                                  {...register('payment.method')}
                                />
                                <label htmlFor="method-upi">
                                  <Smartphone size={15} aria-hidden="true" /> <span>Online</span>
                                </label>
                              </span>
                              <span className="seg-option">
                                <input
                                  id="method-cash"
                                  className="seg-radio"
                                  type="radio"
                                  value="Cash"
                                  {...register('payment.method')}
                                />
                                <label htmlFor="method-cash">
                                  <Banknote size={15} aria-hidden="true" /> <span>Cash</span>
                                </label>
                              </span>
                            </div>
                          </div>
                        </div>
                      </section>
                    )}

                    {/* Line Items Section */}
                    {!isPackagesTab && docType !== 'receipt' && (
                      <section className="editor-section">
                        <div className="editor-section__head">
                          <h2>
                            <span className="h2-icon" aria-hidden="true">
                              <List size={16} />
                            </span>
                            Line Items
                          </h2>
                          <span className="optional-pill doc-tabular">
                            {fields.length} row{fields.length === 1 ? '' : 's'}
                          </span>
                        </div>

                        {(docType === 'quote' || docType === 'invoice') && (
                          <Suspense fallback={<div className="loading-inline">Loading templates…</div>}>
                            <DecoratorTemplateAccordion showSnack={showSnack} onApplyComplete={scrollToGeneratePdf} />
                          </Suspense>
                        )}

                        <InvoiceItemsTable fields={fields} register={register} remove={remove} />
                        <div className="item-actions-row">
                          <button
                            type="button"
                            className="secondary-btn"
                            onClick={() => append({ description: '', quantity: 1, unitPrice: 0 })}
                          >
                            <Plus size={16} aria-hidden="true" /> Add Item
                          </button>
                          <button
                            type="button"
                            className="outline-btn"
                            onClick={() => remove()}
                            disabled={fields.length === 0}
                          >
                            <Trash2 size={16} aria-hidden="true" /> Clear All
                          </button>
                        </div>

                        {docType === 'invoice' && (
                          <InvoiceTotals control={control} register={register} taxRate={taxRate} />
                        )}
                      </section>
                    )}

                    {/* Collapsible Event Timeline */}
                    {!isPackagesTab && docType !== 'receipt' && (
                      <section className="editor-section editor-section--collapsible">
                        <button
                          type="button"
                          className="collapsible-trigger"
                          aria-expanded={timelineOpen}
                          onClick={() => setTimelineOpen((v) => !v)}
                        >
                          <span className="collapsible-trigger__left">
                            <CalendarClock size={16} aria-hidden="true" />
                            <span>Event Timeline</span>
                            <span className="optional-pill">
                              {timelineFields.length > 0 ? `${timelineFields.length} added` : 'Optional'}
                            </span>
                          </span>
                          <ChevronDown
                            size={16}
                            className={`collapsible-chevron${timelineOpen ? ' is-open' : ''}`}
                            aria-hidden="true"
                          />
                        </button>
                        {timelineOpen && (
                          <div className="collapsible-body">
                            {timelineFields.map((f, idx) => (
                              <div key={f.id} className="timeline-row">
                                <input
                                  className="timeline-time"
                                  placeholder="e.g. 9:00 AM"
                                  {...register(`timeline.${idx}.time` as const)}
                                />
                                <input
                                  className="timeline-label"
                                  lang="en-IN"
                                  spellCheck={true}
                                  autoCorrect="on"
                                  autoCapitalize="sentences"
                                  placeholder="e.g. Entrance setup begins"
                                  {...register(`timeline.${idx}.label` as const)}
                                />
                                <button
                                  type="button"
                                  className="danger row-remove-btn timeline-remove"
                                  onClick={() => removeTimeline(idx)}
                                  aria-label="Remove timeline entry"
                                >
                                  <X size={16} aria-hidden="true" />
                                </button>
                              </div>
                            ))}
                            <button
                              type="button"
                              className="secondary-btn"
                              onClick={() => appendTimeline({ time: '', label: '' })}
                            >
                              <Plus size={16} aria-hidden="true" /> Add Timeline Entry
                            </button>
                          </div>
                        )}
                      </section>
                    )}

                    {/* Collapsible Terms & Conditions */}
                    {effectiveDocType !== 'receipt' && (
                      <section className="editor-section editor-section--collapsible">
                        <button
                          type="button"
                          className="collapsible-trigger"
                          aria-expanded={termsOpen}
                          onClick={() => setTermsOpen((v) => !v)}
                        >
                          <span className="collapsible-trigger__left">
                            <ScrollText size={16} aria-hidden="true" />
                            <span>Terms &amp; Conditions</span>
                            <span className="optional-pill">
                              {watchedTerms && watchedTerms.trim() ? 'Added' : 'Optional'}
                            </span>
                          </span>
                          <ChevronDown
                            size={16}
                            className={`collapsible-chevron${termsOpen ? ' is-open' : ''}`}
                            aria-hidden="true"
                          />
                        </button>
                        {termsOpen && (
                          <div className="collapsible-body">
                            <textarea
                              lang="en-IN"
                              spellCheck={true}
                              autoCorrect="on"
                              autoCapitalize="sentences"
                              rows={3}
                              placeholder="e.g. 50% advance required to confirm booking. Balance due on the day of the event."
                              {...register('terms')}
                            />
                          </div>
                        )}
                      </section>
                    )}
                  </div>

                  {/* Right: Sticky Live Document Preview (Desktop) */}
                  <aside className="workbench-preview" aria-label="Live document preview">
                    <div className="preview-panel">
                      <div className="preview-panel__head">
                        <div className="preview-panel__title">
                          <span className="preview-live-dot" aria-hidden="true" />
                          <span>Live Preview</span>
                        </div>
                        <button
                          type="button"
                          className="preview-expand-btn"
                          onClick={() => setPreviewModalOpen(true)}
                        >
                          <Eye size={14} aria-hidden="true" />
                          <span>Expand</span>
                        </button>
                      </div>
                      <div className="preview-panel__stage">{previewElement(true)}</div>
                    </div>
                  </aside>
                </div>

                {/* ── Sticky Bottom Action & Live Total Bar ── */}
                <div ref={actionsRef} className="action-bar">
                  <div className="action-bar__inner">
                    <div className="action-bar__summary">
                      <span className="action-bar__meta">
                        {isPackagesTab
                          ? `${pkgTier === 'elite' ? 'Elite' : 'Premium'} ${getDocTitle(pkgOutputDocType)}`
                          : getDocTitle(docType)}
                        {effectiveDocType !== 'receipt' && (
                          <> · {liveItemCount} {isPackagesTab ? 'entr' : 'item'}{isPackagesTab ? (liveItemCount === 1 ? 'y' : 'ies') : liveItemCount === 1 ? '' : 's'}</>
                        )}
                      </span>
                      {effectiveDocType === 'invoice' || isPackagesTab || effectiveDocType === 'receipt' ? (
                        <strong className="action-bar__total doc-tabular">{currency(liveGrandTotal)}</strong>
                      ) : (
                        <strong className="action-bar__total">Ready to export</strong>
                      )}
                    </div>

                    <div className="action-bar__buttons">
                      <button
                        type="button"
                        onClick={handleSubmit((d) => onSubmit(d, 'share'), onInvalid)}
                        disabled={isSubmitting || submitting}
                        className="secondary-btn"
                      >
                        <Share2 size={16} aria-hidden="true" />
                        <span>Share</span>
                      </button>
                      <button type="submit" disabled={isSubmitting || submitting} className="btn-cta">
                        <FileDown size={16} aria-hidden="true" />
                        <span>Generate PDF</span>
                      </button>
                    </div>
                  </div>
                </div>
              </form>
            </FormProvider>
          </FieldArrayContext.Provider>
        )}
      </main>

      {/* Full Preview Modal (Mobile + Desktop Expand) */}
      {previewModalOpen && (
        <div
          className="modal-overlay preview-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Full document preview"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreviewModalOpen(false);
          }}
        >
          <div className="preview-modal-dialog">
            <div className="preview-modal-head">
              <div>
                <h3>Document Preview</h3>
                <p>Updates live from your form — final PDF matches the selected backend theme layout.</p>
              </div>
              <button
                type="button"
                className="modal-close"
                onClick={() => setPreviewModalOpen(false)}
                aria-label="Close preview"
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>
            <div className="preview-modal-body">{previewElement(false)}</div>
          </div>
        </div>
      )}

      <Snackbar open={snackOpen} message={snackMsg} variant={snackVariant} onClose={() => setSnackOpen(false)} />
      <ShareReadyModal
        file={readyShareFile}
        docLabel={readyShareDocType}
        onClose={() => setReadyShareFile(null)}
        onShared={() => {
          clearDraft();
          setPkgTouched(false);
        }}
        onDownloadFallback={() => {
          clearDraft();
          setPkgTouched(false);
        }}
        showSnack={showSnack}
      />
    </div>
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
  return date.toLocaleDateString('en-IN');
}

function currency(n: number) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(
    n || 0
  );
}

const IN_NUMBER = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
function formatIndianNumber(n?: number | null) {
  if (n === null || n === undefined || Number.isNaN(n)) return '';
  return IN_NUMBER.format(n);
}

function getDocTitle(docType?: DocType) {
  switch (docType) {
    case 'quote':
      return 'Quote';
    case 'invoice':
      return 'Invoice';
    case 'receipt':
      return 'Receipt';
    default:
      return 'Invoice';
  }
}

function getDocPrefix(docType?: DocType) {
  switch (docType) {
    case 'quote':
      return 'quote';
    case 'invoice':
      return 'invoice';
    case 'receipt':
      return 'receipt';
    default:
      return 'invoice';
  }
}

function getTabIcon(type: DocType) {
  switch (type) {
    case 'quote':
      return <MessageSquareQuote size={15} aria-hidden="true" />;
    case 'invoice':
      return <FileText size={15} aria-hidden="true" />;
    case 'receipt':
      return <Receipt size={15} aria-hidden="true" />;
  }
}
