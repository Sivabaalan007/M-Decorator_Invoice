import React, { useMemo } from 'react';
import { QrCode } from 'lucide-react';
import { EVENT_META, type DesignStyle, type DocType, type EventType, type LineItem, type PackageSet, type PackageTier } from '@m-decorator/shared';
import { VENDOR } from '../config';
import { computePackageSetSubtotal, normalizeSetEntries } from '../data/packagePresets';
import { WEB_PACKAGE_PALETTES, resolveWebPdfTheme } from '../data/pdfThemes';

const INR = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
});

const logoUrl =
  typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL
    ? `${import.meta.env.BASE_URL}mlogo.png`
    : '/mlogo.png';

function formatDateReadable(iso?: string): string {
  if (!iso) return '—';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return iso;
  const d = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function getDocHeading(docType: DocType): string {
  if (docType === 'quote') return 'QUOTATION';
  if (docType === 'receipt') return 'PAYMENT RECEIPT';
  return 'INVOICE';
}

interface PreviewGroupedItem {
  idx: number;
  name: string;
  raw: LineItem;
}

function groupPreviewItems(validItems: LineItem[]): Array<{ category: string; items: PreviewGroupedItem[] }> {
  const map = new Map<string, PreviewGroupedItem[]>();
  validItems.forEach((raw, idx) => {
    const desc = (raw.description || '').trim();
    const dashPos = desc.indexOf(' - ');
    const category = dashPos > 0 ? desc.slice(0, dashPos).trim() : 'Event Decor';
    const name = dashPos > 0 ? desc.slice(dashPos + 3).trim() : desc || 'Untitled item';
    const list = map.get(category) ?? [];
    list.push({ idx, name, raw });
    map.set(category, list);
  });
  return Array.from(map.entries()).map(([category, groupItems]) => ({ category, items: groupItems }));
}

function getLineMoney(it: LineItem): { rate: string; amount: string } {
  if (it.hideAmount) return { rate: it.showHyphen ? '—' : '', amount: it.showHyphen ? '—' : '' };
  const hasPrice = it.unitPrice !== '' && it.unitPrice !== null && it.unitPrice !== undefined;
  const hasQty = it.quantity !== '' && it.quantity !== null && it.quantity !== undefined;
  const price = hasPrice ? Number(it.unitPrice) : 0;
  const qty = hasQty ? Number(it.quantity) : 0;
  return {
    rate: hasPrice ? INR.format(price) : it.showHyphen ? '—' : '',
    amount: hasPrice && hasQty ? INR.format(qty * price) : it.showHyphen ? '—' : '',
  };
}

export interface LiveDocumentPreviewProps {
  isPackageDoc: boolean;
  docType: DocType;
  designStyle?: DesignStyle;
  eventType?: EventType;
  invoiceNumber?: string;
  invoiceDate?: string;
  dueDate?: string;
  clientTitle?: string;
  clientName?: string;
  clientPhone?: string;
  items?: LineItem[];
  taxRate?: number;
  useCustomTotal?: boolean;
  customTotal?: number;
  payment?: {
    amount?: number;
    date?: string;
    method?: string;
    type?: string;
  };
  timeline?: Array<{ time?: string; label?: string }>;
  terms?: string;
  packageTier?: PackageTier;
  packageBadge?: string;
  packageSets?: PackageSet[];
  compact?: boolean;
}

export default function LiveDocumentPreview({
  isPackageDoc,
  docType,
  designStyle,
  eventType,
  invoiceNumber,
  invoiceDate,
  dueDate,
  clientTitle,
  clientName,
  clientPhone,
  items = [],
  taxRate = 0,
  useCustomTotal = false,
  customTotal,
  payment,
  timeline = [],
  terms,
  packageTier = 'elite',
  packageBadge,
  packageSets = [],
  compact = false,
}: LiveDocumentPreviewProps) {
  const isQuote = docType === 'quote';
  const isReceipt = docType === 'receipt';

  const validItems = useMemo(
    () => (items || []).filter((it) => (it?.description || '').trim() !== '' || (Number(it?.unitPrice) || 0) > 0),
    [items]
  );

  const validTimeline = useMemo(
    () => (timeline || []).filter((t) => (t?.time || '').trim() !== '' || (t?.label || '').trim() !== ''),
    [timeline]
  );

  const standardSubtotal = useMemo(
    () =>
      (items || []).reduce((sum, it) => {
        const qty = Number(it?.quantity) || 0;
        const price = Number(it?.unitPrice) || 0;
        return sum + qty * price;
      }, 0),
    [items]
  );

  const packageSubtotal = useMemo(
    () => (packageSets || []).reduce((sum, s) => sum + computePackageSetSubtotal(s), 0),
    [packageSets]
  );

  const subtotal = isPackageDoc ? packageSubtotal : standardSubtotal;
  const effectiveTax = docType === 'invoice' && !useCustomTotal ? subtotal * (taxRate || 0) : 0;
  const grandTotal = useCustomTotal ? Number(customTotal) || 0 : subtotal + effectiveTax;

  const formattedClientName = useMemo(() => {
    const trimmed = (clientName || '').trim();
    if (!trimmed) return '';
    return clientTitle ? `${clientTitle}. ${trimmed}` : trimmed;
  }, [clientTitle, clientName]);

  const eventMeta = eventType ? EVENT_META[eventType] : undefined;
  const groupedItems = useMemo(() => groupPreviewItems(validItems), [validItems]);

  if (isPackageDoc) {
    const palette = WEB_PACKAGE_PALETTES[packageTier];
    const c = palette.colors;
    const badgeText = (packageBadge || '').trim() || palette.defaultBadge;

    return (
      <div
        className={`doc-sheet doc-sheet--package${compact ? ' is-compact' : ''}`}
        style={
          {
            '--p-canvas': c.canvasBg,
            '--p-card': c.cardBg,
            '--p-border': c.cardBorder,
            '--p-thead': c.tableHeadBg,
            '--p-divider': c.rowDivider,
            '--p-ink': c.ink,
            '--p-muted': c.muted,
            '--p-subtle': c.subtle,
            '--p-grad-start': c.gradStart,
            '--p-grad-end': c.gradEnd,
            '--p-accent': c.accent,
            '--p-accent-dark': c.accentDark,
            '--p-soft': c.accentSoft,
            '--p-accent-border': c.accentBorder,
            '--p-hero-amt': c.heroAmount,
            '--p-hero-sub': c.heroSubtext,
          } as React.CSSProperties
        }
        aria-label={`Live preview of ${palette.tierName} ${docType}`}
      >
        {/* Executive Gradient Banner */}
        <header className="pkg-doc-hero">
          <div className="pkg-doc-hero__top">
            <div className="pkg-doc-brand">
              <img src={logoUrl} alt="" className="pkg-doc-logo" width={34} height={34} />
              <div>
                <div className="pkg-doc-brand__name">{VENDOR.name}</div>
                <div className="pkg-doc-brand__sub">{VENDOR.phone}</div>
              </div>
            </div>
            <span className="pkg-doc-badge">{badgeText}</span>
          </div>

          <div className="pkg-doc-hero__bottom">
            <div>
              <div className="pkg-doc-type">{getDocHeading(docType)}</div>
              <div className="pkg-doc-num">{invoiceNumber || 'INV-PREVIEW'}</div>
            </div>
            {!isReceipt && (
              <div className="pkg-doc-total-box">
                <span className="pkg-doc-total-label">Total Package</span>
                <span className="pkg-doc-total-value">{INR.format(grandTotal)}</span>
              </div>
            )}
            {isReceipt && (
              <div className="pkg-doc-total-box">
                <span className="pkg-doc-total-label">Amount Received</span>
                <span className="pkg-doc-total-value">{INR.format(Number(payment?.amount) || 0)}</span>
              </div>
            )}
          </div>
        </header>

        <div className="pkg-doc-body">
          {/* Meta row */}
          <div className="pkg-doc-meta">
            <div>
              <div className="doc-kicker">Prepared For</div>
              <div className="doc-meta-strong">{formattedClientName || 'Client Name'}</div>
              {clientPhone && <div className="doc-meta-muted">{clientPhone}</div>}
            </div>
            <div className="pkg-doc-meta__right">
              <div>
                <span className="doc-kicker">Date</span>
                <div className="doc-meta-strong">{formatDateReadable(invoiceDate)}</div>
              </div>
              {!isReceipt && dueDate && (
                <div>
                  <span className="doc-kicker">{isQuote ? 'Valid Until' : 'Due Date'}</span>
                  <div className="doc-meta-strong">{formatDateReadable(dueDate)}</div>
                </div>
              )}
              {eventMeta && (
                <div>
                  <span className="doc-kicker">Occasion</span>
                  <div className="doc-meta-strong">{eventMeta.label}</div>
                </div>
              )}
            </div>
          </div>

          {isReceipt ? (
            <div className="pkg-doc-card pkg-doc-receipt-box">
              <div className="doc-receipt-grid">
                <div>
                  <span className="doc-kicker">Payment Type</span>
                  <div className="doc-meta-strong">{payment?.type || 'Advance'}</div>
                </div>
                <div>
                  <span className="doc-kicker">Received Date</span>
                  <div className="doc-meta-strong">{formatDateReadable(payment?.date)}</div>
                </div>
                <div>
                  <span className="doc-kicker">Method</span>
                  <div className="doc-meta-strong">{payment?.method || 'Online'}</div>
                </div>
                <div>
                  <span className="doc-kicker">Amount</span>
                  <div className="doc-meta-strong doc-tabular">{INR.format(Number(payment?.amount) || 0)}</div>
                </div>
              </div>
            </div>
          ) : packageSets.length === 0 ? (
            <div className="doc-empty-note">Add a package set or load a preset to preview your proposal.</div>
          ) : (
            packageSets.map((set, sIdx) => {
              const entries = normalizeSetEntries(set);
              const setSub = computePackageSetSubtotal(set);
              return (
                <div key={set.id} className="pkg-doc-card">
                  <div className="pkg-doc-card__head">
                    <span>
                      <span className="pkg-doc-set-idx">{String(sIdx + 1).padStart(2, '0')}</span>{' '}
                      {set.title || `Set ${sIdx + 1}`}
                    </span>
                    <span className="doc-tabular">{INR.format(setSub)}</span>
                  </div>
                  <div className="pkg-doc-card__rows">
                    {entries.map((entry) => {
                      if (entry.kind === 'single') {
                        return (
                          <div key={entry.id} className="pkg-doc-row">
                            <div className="pkg-doc-row__desc">
                              <div className="pkg-doc-row__name">{entry.name || 'Untitled service'}</div>
                              {entry.subtitle && <div className="pkg-doc-row__sub">{entry.subtitle}</div>}
                            </div>
                            <span className="pkg-doc-row__qty">{entry.quantityText?.trim() || ''}</span>
                            <span className="pkg-doc-row__amt doc-tabular">
                              {entry.amount ? INR.format(Number(entry.amount)) : '—'}
                            </span>
                          </div>
                        );
                      }
                      return (
                        <div key={entry.id} className="pkg-doc-bundle">
                          <div className="pkg-doc-bundle__head">
                            <span>{entry.label || `${set.title || 'Set'} Combo`}</span>
                            <span className="doc-tabular">{INR.format(Number(entry.amount) || 0)}</span>
                          </div>
                          <ul className="pkg-doc-bundle__list">
                            {entry.items.map((bi, biIdx) => {
                              const bundleQty = bi.quantityText?.trim();
                              return (
                                <li key={`${entry.id}-${biIdx}`}>
                                  <span>{bi.name || 'Included service'}</span>
                                  {bundleQty && bundleQty !== '1' && (
                                    <span className="pkg-doc-bundle__qty">×{bundleQty}</span>
                                  )}
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}

          {!isReceipt && (
            <div className="pkg-doc-summary">
              {docType === 'invoice' && !useCustomTotal && effectiveTax > 0 && (
                <>
                  <div className="doc-sum-row">
                    <span>Subtotal</span>
                    <span className="doc-tabular">{INR.format(subtotal)}</span>
                  </div>
                  <div className="doc-sum-row">
                    <span>Tax ({Math.round((taxRate || 0) * 10000) / 100}%)</span>
                    <span className="doc-tabular">{INR.format(effectiveTax)}</span>
                  </div>
                </>
              )}
              <div className="doc-sum-row is-grand">
                <span>Grand Total</span>
                <span className="doc-tabular">{INR.format(grandTotal)}</span>
              </div>
            </div>
          )}

          {!isReceipt && terms && terms.trim() !== '' && (
            <div className="doc-terms">
              <div className="doc-kicker">Terms &amp; Conditions</div>
              <p>{terms}</p>
            </div>
          )}

          <footer className="pkg-doc-footer">
            <span className="pkg-doc-qr">
              <QrCode size={14} aria-hidden="true" /> WhatsApp QR generated in PDF
            </span>
            <span className="doc-meta-muted">{VENDOR.email}</span>
          </footer>
        </div>
      </div>
    );
  }

  // Standard Quote / Invoice / Receipt Preview
  const theme = resolveWebPdfTheme(designStyle);
  const c = theme.colors;
  const layout = theme.layout ?? 'classic';
  const headingClass = theme.fontStyle === 'serif' ? 'is-serif' : 'is-sans';
  const themeVars = {
    '--p-bg': c.bg,
    '--p-paper': c.paper,
    '--p-ink': c.ink,
    '--p-muted': c.muted,
    '--p-accent': c.accent,
    '--p-accent-text': c.accentText,
    '--p-accent2': c.accent2,
    '--p-soft': c.accentSoft,
    '--p-card': c.cardBg,
    '--p-card-text': c.cardText,
    '--p-border': c.border,
  } as React.CSSProperties;
  const taxPctLabel = Math.round((taxRate || 0) * 10000) / 100;

  // LAYOUT 1: EDITORIAL SPLIT (Full-height dark sidebar + open warm-ivory ledger)
  if (layout === 'editorialSplit') {
    return (
      <div
        className={`doc-sheet doc-sheet--editorial-split${compact ? ' is-compact' : ''}`}
        style={themeVars}
        aria-label={`Live preview of ${theme.label} ${docType}`}
      >
        <aside className="es-rail">
          <div className="es-rail__brand">
            <span className="es-rail__logo-chip">
              <img src={logoUrl} alt="" width={28} height={28} />
            </span>
            <div className="es-rail__vendor">{VENDOR.name}</div>
            {eventMeta && <div className="es-rail__event">{eventMeta.label}</div>}
          </div>

          <div className="es-rail__meta">
            <div>
              <span className="es-rail__kicker">{isQuote ? 'Quote No.' : isReceipt ? 'Receipt No.' : 'Invoice No.'}</span>
              <span className="es-rail__val doc-tabular">{invoiceNumber || 'INV-PREVIEW'}</span>
            </div>
            <div>
              <span className="es-rail__kicker">Date</span>
              <span className="es-rail__val doc-tabular">{formatDateReadable(invoiceDate)}</span>
            </div>
            {!isReceipt && dueDate && (
              <div>
                <span className="es-rail__kicker">{isQuote ? 'Valid Until' : 'Due Date'}</span>
                <span className="es-rail__val doc-tabular">{formatDateReadable(dueDate)}</span>
              </div>
            )}
            {isReceipt && payment?.method && (
              <div>
                <span className="es-rail__kicker">Method</span>
                <span className="es-rail__val">{payment.method}</span>
              </div>
            )}
          </div>

          <div className="es-rail__foot">
            <span className="es-rail__qr-box">
              <QrCode size={18} aria-hidden="true" />
              <span>WhatsApp QR</span>
            </span>
            {VENDOR.phone && <div className="es-rail__contact">{VENDOR.phone}</div>}
            {VENDOR.email && <div className="es-rail__contact">{VENDOR.email}</div>}
          </div>
        </aside>

        <div className="es-body">
          <header className="es-head">
            <span className="es-kicker">Studio Proposal · {theme.shortLabel}</span>
            <h3 className={`es-title ${headingClass}`}>{getDocHeading(docType)}</h3>
            <span className="es-rule" aria-hidden="true" />
          </header>

          <div className="es-client">
            <span className="doc-kicker">Prepared For</span>
            <div className="es-client__name">{formattedClientName || 'Client Name'}</div>
            {clientPhone && <div className="doc-meta-muted">{clientPhone}</div>}
          </div>

          {isReceipt ? (
            <div className="es-receipt">
              <div className="es-receipt__hero">
                <span>Amount Received</span>
                <strong className="doc-tabular">{INR.format(Number(payment?.amount) || 0)}</strong>
              </div>
              <div className="es-ledger-row">
                <span className="doc-meta-muted">Payment Type</span>
                <strong>{payment?.type || 'Advance'}</strong>
              </div>
              <div className="es-ledger-row">
                <span className="doc-meta-muted">Payment Method</span>
                <strong>{payment?.method || 'Online'}</strong>
              </div>
              <div className="es-ledger-row">
                <span className="doc-meta-muted">Received Date</span>
                <strong className="doc-tabular">{formatDateReadable(payment?.date)}</strong>
              </div>
            </div>
          ) : groupedItems.length === 0 ? (
            <div className="std-doc-empty">Start typing line items to preview the open ledger.</div>
          ) : (
            <div className="es-groups">
              {groupedItems.map((group) => (
                <section key={group.category} className="es-group">
                  <div className="es-group__head">{group.category}</div>
                  {group.items.map(({ idx, name, raw }) => {
                    const money = getLineMoney(raw);
                    return (
                      <div key={idx} className={`es-row${isQuote ? ' is-quote' : ''}`}>
                        <span className="es-row__name">{name}</span>
                        <span className="es-row__qty doc-tabular">{raw.quantity !== '' && raw.quantity !== null ? raw.quantity : '—'}</span>
                        {!isQuote && <span className="es-row__rate doc-tabular">{money.rate}</span>}
                        {!isQuote && <span className="es-row__amt doc-tabular">{money.amount}</span>}
                      </div>
                    );
                  })}
                </section>
              ))}
            </div>
          )}

          {!isReceipt && docType === 'invoice' && (
            <div className="es-totals">
              {!useCustomTotal && effectiveTax > 0 && (
                <>
                  <div className="es-tot-line">
                    <span>Subtotal</span>
                    <span className="doc-tabular">{INR.format(subtotal)}</span>
                  </div>
                  <div className="es-tot-line">
                    <span>Tax ({taxPctLabel}%)</span>
                    <span className="doc-tabular">{INR.format(effectiveTax)}</span>
                  </div>
                </>
              )}
              <div className="es-tot-grand">
                <span>Total</span>
                <strong className="doc-tabular">{INR.format(grandTotal)}</strong>
              </div>
            </div>
          )}

          {!isReceipt && validTimeline.length > 0 && (
            <div className="es-note-block">
              <span className="es-kicker">Event Timeline</span>
              {validTimeline.map((t, idx) => (
                <div key={idx} className="std-doc-timeline-row">
                  <span className="std-doc-time doc-tabular">{t.time || '—'}</span>
                  <span className="std-doc-label">{t.label || 'Schedule entry'}</span>
                </div>
              ))}
            </div>
          )}

          {!isReceipt && terms && terms.trim() !== '' && (
            <div className="es-note-block">
              <span className="es-kicker">Terms &amp; Conditions</span>
              <p className="es-terms-copy">{terms}</p>
            </div>
          )}

          <footer className="es-foot">Thank you for choosing {VENDOR.name}</footer>
        </div>
      </div>
    );
  }

  // LAYOUT 2: ROYAL DOSSIER (Full-bleed dark cover plaque + numbered inside pages)
  if (layout === 'royalDossier') {
    let rowSeq = 1;
    return (
      <div
        className={`doc-sheet doc-sheet--royal-dossier${compact ? ' is-compact' : ''}`}
        style={themeVars}
        aria-label={`Live preview of ${theme.label} ${docType}`}
      >
        {!isReceipt && (
          <section className="rd-cover">
            <div className="rd-cover__frame">
              <span className="rd-cover__crest">
                <img src={logoUrl} alt="" width={34} height={34} />
              </span>
              <div className="rd-cover__vendor">{VENDOR.name}</div>
              <span className="rd-cover__diamond-rule" aria-hidden="true" />
              <div className={`rd-cover__title ${headingClass}`}>{getDocHeading(docType)}</div>
              {eventMeta && <div className="rd-cover__event">{eventMeta.label}</div>}
              <div className="rd-cover__plaque">
                <span>Prepared Exclusively For</span>
                <strong className={headingClass}>{formattedClientName || 'Client Name'}</strong>
              </div>
              <div className="rd-cover__meta">
                <div>
                  <span>Ref</span>
                  <strong className="doc-tabular">{invoiceNumber || 'INV-PREVIEW'}</strong>
                </div>
                <div>
                  <span>Date</span>
                  <strong className="doc-tabular">{formatDateReadable(invoiceDate)}</strong>
                </div>
                <div>
                  <span>{dueDate ? (isQuote ? 'Valid Until' : 'Due Date') : 'Contact'}</span>
                  <strong className="doc-tabular">{dueDate ? formatDateReadable(dueDate) : VENDOR.phone}</strong>
                </div>
              </div>
            </div>
          </section>
        )}

        <div className="rd-page">
          <div className="rd-topbar">
            <span className="rd-topbar__brand">
              <span className="rd-topbar__logo">
                <img src={logoUrl} alt="" width={16} height={16} />
              </span>
              <span>{VENDOR.name}</span>
            </span>
            <span className="rd-topbar__ref">
              {getDocHeading(docType)} · {invoiceNumber || 'PREVIEW'}
            </span>
          </div>

          <div className="rd-content">
            <div className="rd-sec-head">
              <span className="rd-sec-num">01</span>
              <span className={`rd-sec-title ${headingClass}`}>{isReceipt ? 'Receipt Summary' : 'Client & Studio Details'}</span>
            </div>
            <div className="rd-parties">
              <div>
                <span className="doc-kicker">Prepared For</span>
                <div className="doc-meta-strong">{formattedClientName || 'Client Name'}</div>
                {clientPhone && <div className="doc-meta-muted">{clientPhone}</div>}
              </div>
              <div>
                <span className="doc-kicker">Issued By</span>
                <div className="doc-meta-strong">{VENDOR.name}</div>
                {VENDOR.phone && <div className="doc-meta-muted">{VENDOR.phone}</div>}
              </div>
            </div>

            {isReceipt ? (
              <div className="rd-receipt-banner">
                <div>
                  <span className="rd-receipt-kicker">Payment Received</span>
                  <strong className="doc-tabular">{INR.format(Number(payment?.amount) || 0)}</strong>
                </div>
                <span className="rd-receipt-meta">
                  {payment?.type || 'Advance'} · {payment?.method || 'Online'} · {formatDateReadable(payment?.date)}
                </span>
              </div>
            ) : (
              <>
                <div className="rd-sec-head">
                  <span className="rd-sec-num">02</span>
                  <span className={`rd-sec-title ${headingClass}`}>Scope of Work</span>
                </div>
                {groupedItems.length === 0 ? (
                  <div className="std-doc-empty">Start typing line items to populate numbered dossier rows.</div>
                ) : (
                  <div className="rd-groups">
                    {groupedItems.map((group) => (
                      <div key={group.category} className="rd-group">
                        <div className="rd-group__bar">{group.category}</div>
                        {group.items.map(({ idx, name, raw }) => {
                          const money = getLineMoney(raw);
                          const num = String(rowSeq++).padStart(2, '0');
                          return (
                            <div key={idx} className={`rd-row${isQuote ? ' is-quote' : ''}`}>
                              <span className="rd-row__num doc-tabular">{num}</span>
                              <span className="rd-row__name">{name}</span>
                              <span className="rd-row__qty doc-tabular">{raw.quantity !== '' && raw.quantity !== null ? raw.quantity : '—'}</span>
                              {!isQuote && <span className="rd-row__amt doc-tabular">{money.amount}</span>}
                            </div>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                )}

                <div className="rd-sec-head">
                  <span className="rd-sec-num">03</span>
                  <span className={`rd-sec-title ${headingClass}`}>{isQuote ? 'Connect With Us' : 'Investment Summary'}</span>
                </div>
                <div className="rd-closing">
                  <div className="rd-qr-card">
                    <QrCode size={22} aria-hidden="true" />
                    <div>
                      <strong>WhatsApp Direct</strong>
                      <span>Included as scannable QR in PDF</span>
                    </div>
                  </div>
                  {!isQuote && (
                    <div className="rd-total-plaque">
                      {!useCustomTotal && effectiveTax > 0 && (
                        <>
                          <div className="rd-tot-sub">
                            <span>Subtotal</span>
                            <span className="doc-tabular">{INR.format(subtotal)}</span>
                          </div>
                          <div className="rd-tot-sub">
                            <span>Tax ({taxPctLabel}%)</span>
                            <span className="doc-tabular">{INR.format(effectiveTax)}</span>
                          </div>
                        </>
                      )}
                      <div className="rd-tot-main">
                        <span>Grand Total</span>
                        <strong className="doc-tabular">{INR.format(grandTotal)}</strong>
                      </div>
                    </div>
                  )}
                </div>

                {(validTimeline.length > 0 || (terms && terms.trim() !== '')) && (
                  <>
                    <div className="rd-sec-head">
                      <span className="rd-sec-num">04</span>
                      <span className={`rd-sec-title ${headingClass}`}>Schedule &amp; Terms</span>
                    </div>
                    {validTimeline.map((t, idx) => (
                      <div key={idx} className="std-doc-timeline-row">
                        <span className="std-doc-time doc-tabular">{t.time || '—'}</span>
                        <span className="std-doc-label">{t.label || 'Schedule entry'}</span>
                      </div>
                    ))}
                    {terms && terms.trim() !== '' && <p className="es-terms-copy">{terms}</p>}
                  </>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  // LAYOUT 3: ATELIER BENTO (Modular rounded card dashboard + Page-1 Total Hero Tile)
  if (layout === 'atelierBento') {
    return (
      <div
        className={`doc-sheet doc-sheet--atelier-bento${compact ? ' is-compact' : ''}`}
        style={themeVars}
        aria-label={`Live preview of ${theme.label} ${docType}`}
      >
        <div className="ab-grid">
          <div className="ab-row-1">
            <div className="ab-tile ab-brand-tile">
              <img src={logoUrl} alt="" className="ab-logo" width={36} height={36} />
              <div className="ab-brand-copy">
                <span className="ab-vendor">{VENDOR.name}</span>
                <strong className="ab-title">{getDocHeading(docType)}</strong>
                {eventMeta && <span className="ab-event">{eventMeta.label}</span>}
              </div>
            </div>
            <div className="ab-tile ab-hero-tile">
              <span className="ab-hero-kicker">
                {isQuote ? 'Estimate Scope' : isReceipt ? 'Amount Received' : 'Total Due'}
              </span>
              <strong className="ab-hero-value doc-tabular">
                {isQuote
                  ? `${validItems.length} Item${validItems.length === 1 ? '' : 's'}`
                  : INR.format(isReceipt ? Number(payment?.amount) || 0 : grandTotal)}
              </strong>
              <span className="ab-hero-sub">
                {dueDate && !isReceipt ? `Due ${formatDateReadable(dueDate)}` : formatDateReadable(invoiceDate)}
              </span>
            </div>
          </div>

          <div className="ab-row-2">
            <div className="ab-tile">
              <span className="doc-kicker">Prepared For</span>
              <div className="doc-meta-strong">{formattedClientName || 'Client Name'}</div>
              {clientPhone && <div className="doc-meta-muted">{clientPhone}</div>}
            </div>
            <div className="ab-tile">
              <span className="doc-kicker">Issued By</span>
              <div className="doc-meta-strong">{VENDOR.name}</div>
              {VENDOR.phone && <div className="doc-meta-muted">{VENDOR.phone}</div>}
            </div>
            <div className="ab-tile is-tinted">
              <span className="doc-kicker">Ref</span>
              <div className="doc-meta-strong doc-tabular">{invoiceNumber || 'PREVIEW'}</div>
              <div className="doc-meta-muted doc-tabular">{formatDateReadable(invoiceDate)}</div>
            </div>
          </div>

          {isReceipt ? (
            <div className="ab-receipt-grid">
              <div className="ab-tile">
                <span className="doc-kicker">Payment Type</span>
                <div className="doc-meta-strong">{payment?.type || 'Advance'}</div>
              </div>
              <div className="ab-tile">
                <span className="doc-kicker">Payment Method</span>
                <div className="doc-meta-strong">{payment?.method || 'Online'}</div>
              </div>
              <div className="ab-tile">
                <span className="doc-kicker">Received Date</span>
                <div className="doc-meta-strong doc-tabular">{formatDateReadable(payment?.date)}</div>
              </div>
              <div className="ab-tile">
                <span className="doc-kicker">Reference</span>
                <div className="doc-meta-strong doc-tabular">{invoiceNumber || 'PREVIEW'}</div>
              </div>
            </div>
          ) : (
            <>
              {groupedItems.length === 0 ? (
                <div className="ab-tile std-doc-empty">Add line items to render modular bento category cards.</div>
              ) : (
                groupedItems.map((group) => (
                  <div key={group.category} className="ab-tile ab-cat-card">
                    <div className="ab-cat-card__head">
                      <span>{group.category}</span>
                      <span className="ab-cat-count">
                        {group.items.length} {group.items.length === 1 ? 'Item' : 'Items'}
                      </span>
                    </div>
                    <div className="ab-cat-card__rows">
                      {group.items.map(({ idx, name, raw }) => {
                        const money = getLineMoney(raw);
                        return (
                          <div key={idx} className={`ab-row${isQuote ? ' is-quote' : ''}`}>
                            <span className="ab-row__name">{name}</span>
                            <span className="ab-row__qty doc-tabular">{raw.quantity !== '' && raw.quantity !== null ? raw.quantity : '—'}</span>
                            {!isQuote && <span className="ab-row__amt doc-tabular">{money.amount}</span>}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}

              {validTimeline.length > 0 && (
                <div className="ab-tile">
                  <span className="doc-kicker">Event Timeline</span>
                  <div className="std-doc-timeline">
                    {validTimeline.map((t, idx) => (
                      <div key={idx} className="std-doc-timeline-row">
                        <span className="std-doc-time doc-tabular">{t.time || '—'}</span>
                        <span className="std-doc-label">{t.label || 'Schedule entry'}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className={`ab-bottom${isQuote ? ' is-single' : ''}`}>
                <div className="ab-tile ab-qr-tile">
                  <QrCode size={22} aria-hidden="true" />
                  <div className="ab-qr-copy">
                    <strong>WhatsApp Chat</strong>
                    <span>{terms && terms.trim() !== '' ? terms : 'Scannable QR added in exported PDF.'}</span>
                  </div>
                </div>
                {!isQuote && (
                  <div className="ab-tile ab-hero-tile">
                    {!useCustomTotal && effectiveTax > 0 && (
                      <div className="ab-hero-breakdown">
                        <span>Sub {INR.format(subtotal)} · Tax {INR.format(effectiveTax)}</span>
                      </div>
                    )}
                    <span className="ab-hero-kicker">Grand Total</span>
                    <strong className="ab-hero-value doc-tabular">{INR.format(grandTotal)}</strong>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  // LAYOUT 4: SWISS POSTER (Zero rounded cards — strict 28% / 72% asymmetric typographic grid)
  if (layout === 'swissPoster') {
    return (
      <div
        className={`doc-sheet doc-sheet--swiss-poster${compact ? ' is-compact' : ''}`}
        style={themeVars}
        aria-label={`Live preview of ${theme.label} ${docType}`}
      >
        <span className="sp-accent-tab" aria-hidden="true" />
        <div className="sp-inner">
          <header className="sp-masthead">
            <h3 className="sp-title">{getDocHeading(docType)}</h3>
            <div className="sp-meta-col">
              <div>
                <span>Ref</span>
                <strong className="doc-tabular">{invoiceNumber || 'PREVIEW'}</strong>
              </div>
              <div>
                <span>Date</span>
                <strong className="doc-tabular">{formatDateReadable(invoiceDate)}</strong>
              </div>
              {!isReceipt && dueDate && (
                <div>
                  <span>{isQuote ? 'Valid' : 'Due'}</span>
                  <strong className="doc-tabular">{formatDateReadable(dueDate)}</strong>
                </div>
              )}
            </div>
          </header>

          <div className="sp-heavy-rule" aria-hidden="true" />

          <div className="sp-grid-row">
            <div className="sp-rail">
              <span>01 / Parties</span>
              {eventMeta && <small>{eventMeta.label}</small>}
            </div>
            <div className="sp-parties">
              <div className="sp-vendor-cell">
                <img src={logoUrl} alt="" width={24} height={24} />
                <div>
                  <strong>{VENDOR.name}</strong>
                  <span>{VENDOR.phone}</span>
                </div>
              </div>
              <div>
                <span className="doc-kicker">Prepared For</span>
                <div className="doc-meta-strong">{formattedClientName || 'Client Name'}</div>
                {clientPhone && <div className="doc-meta-muted">{clientPhone}</div>}
              </div>
            </div>
          </div>

          {isReceipt ? (
            <div className="sp-grid-row">
              <div className="sp-rail">
                <span>02 / Payment</span>
              </div>
              <div className="sp-receipt">
                <strong className="sp-receipt-amt doc-tabular">{INR.format(Number(payment?.amount) || 0)}</strong>
                <div className="es-ledger-row">
                  <span className="doc-meta-muted">Type</span>
                  <strong>{payment?.type || 'Advance'}</strong>
                </div>
                <div className="es-ledger-row">
                  <span className="doc-meta-muted">Method</span>
                  <strong>{payment?.method || 'Online'}</strong>
                </div>
                <div className="es-ledger-row">
                  <span className="doc-meta-muted">Date</span>
                  <strong className="doc-tabular">{formatDateReadable(payment?.date)}</strong>
                </div>
              </div>
            </div>
          ) : (
            <>
              <div className="sp-grid-row sp-grid-row--flush">
                <div className="sp-rail">
                  <span>02 / Scope</span>
                  {groupedItems[0] && <small>{groupedItems[0].category}</small>}
                </div>
                <div className="sp-items">
                  {groupedItems.length === 0 ? (
                    <div className="std-doc-empty">Add line items to preview the asymmetric Swiss grid.</div>
                  ) : (
                    groupedItems.map((group, gIdx) => (
                      <div key={group.category} className="sp-group">
                        {gIdx > 0 && <div className="sp-group__tag">{group.category}</div>}
                        {group.items.map(({ idx, name, raw }) => {
                          const money = getLineMoney(raw);
                          return (
                            <div key={idx} className={`sp-item-row${isQuote ? ' is-quote' : ''}`}>
                              <span className="sp-item-row__name">{name}</span>
                              <span className="sp-item-row__qty doc-tabular">{raw.quantity !== '' && raw.quantity !== null ? raw.quantity : '—'}</span>
                              {!isQuote && <span className="sp-item-row__amt doc-tabular">{money.amount}</span>}
                            </div>
                          );
                        })}
                      </div>
                    ))
                  )}
                </div>
              </div>

              {docType === 'invoice' && (
                <div className="sp-total-band">
                  {!useCustomTotal && effectiveTax > 0 && (
                    <div className="sp-sub-meta doc-tabular">
                      Subtotal {INR.format(subtotal)} · Tax ({taxPctLabel}%) {INR.format(effectiveTax)}
                    </div>
                  )}
                  <div className="sp-total-band__row">
                    <span>Total Due</span>
                    <strong className="doc-tabular">{INR.format(grandTotal)}</strong>
                  </div>
                </div>
              )}

              {validTimeline.length > 0 && (
                <div className="sp-grid-row">
                  <div className="sp-rail">
                    <span>03 / Schedule</span>
                  </div>
                  <div className="std-doc-timeline">
                    {validTimeline.map((t, idx) => (
                      <div key={idx} className="std-doc-timeline-row">
                        <span className="std-doc-time doc-tabular">{t.time || '—'}</span>
                        <span className="std-doc-label">{t.label || 'Schedule entry'}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {terms && terms.trim() !== '' && (
                <div className="sp-grid-row">
                  <div className="sp-rail">
                    <span>Terms</span>
                  </div>
                  <p className="es-terms-copy">{terms}</p>
                </div>
              )}
            </>
          )}

          <div className="sp-grid-row sp-grid-row--last">
            <div className="sp-rail">
              <span>WhatsApp</span>
            </div>
            <div className="sp-wa">
              <QrCode size={16} aria-hidden="true" />
              <span>Scannable reply QR included in PDF</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`doc-sheet doc-sheet--standard doc-band--${theme.decor.coverBand} doc-div--${theme.decor.divider}${compact ? ' is-compact' : ''}`}
      style={themeVars}
      aria-label={`Live preview of ${theme.label} ${docType}`}
    >
      <div className="std-doc-band" aria-hidden="true" />

      <div className="std-doc-inner">
        {theme.decor.cornerOrnament !== 'none' && (
          <span className="std-doc-corner std-doc-corner--tl" aria-hidden="true" />
        )}
        {theme.decor.cornerOrnament !== 'none' && (
          <span className="std-doc-corner std-doc-corner--tr" aria-hidden="true" />
        )}

        <header className="std-doc-header">
          <div className="std-doc-brand">
            <img src={logoUrl} alt="" className="std-doc-logo" width={36} height={36} />
            <div>
              <div className={`std-doc-vendor ${headingClass}`}>{VENDOR.name}</div>
              {VENDOR.address && <div className="std-doc-vendor-sub">{VENDOR.address}</div>}
              {VENDOR.phone && <div className="std-doc-vendor-sub">{VENDOR.phone}</div>}
            </div>
          </div>

          <div className="std-doc-title-col">
            <div className={`std-doc-type ${headingClass}`}>{getDocHeading(docType)}</div>
            <div className="std-doc-num">{invoiceNumber || 'INV-PREVIEW'}</div>
            <span className="std-doc-theme-tag">{theme.shortLabel}</span>
          </div>
        </header>

        <div className="std-doc-divider" aria-hidden="true" />

        {eventMeta && !isReceipt && (
          <div className="std-doc-occasion">
            <span className="std-doc-occasion__label">{eventMeta.label}</span>
            <span className="std-doc-occasion__tag">{eventMeta.tagline}</span>
          </div>
        )}

        <div className="std-doc-meta">
          <div>
            <div className="doc-kicker">Prepared For</div>
            <div className="doc-meta-strong">{formattedClientName || 'Client Name'}</div>
            {clientPhone && <div className="doc-meta-muted">{clientPhone}</div>}
          </div>
          <div className="std-doc-dates">
            <div>
              <span className="doc-kicker">Date</span>
              <div className="doc-meta-strong doc-tabular">{formatDateReadable(invoiceDate)}</div>
            </div>
            {!isReceipt && dueDate && (
              <div>
                <span className="doc-kicker">{isQuote ? 'Valid Until' : 'Due Date'}</span>
                <div className="doc-meta-strong doc-tabular">{formatDateReadable(dueDate)}</div>
              </div>
            )}
          </div>
        </div>

        {isReceipt ? (
          <div className="std-doc-receipt-card">
            <div className="std-doc-receipt-hero">
              <span>Amount Received ({payment?.type || 'Advance'})</span>
              <strong className="doc-tabular">{INR.format(Number(payment?.amount) || 0)}</strong>
            </div>
            <div className="doc-receipt-grid">
              <div>
                <span className="doc-kicker">Received Date</span>
                <div className="doc-meta-strong doc-tabular">{formatDateReadable(payment?.date)}</div>
              </div>
              <div>
                <span className="doc-kicker">Payment Method</span>
                <div className="doc-meta-strong">{payment?.method || 'Online'}</div>
              </div>
            </div>
          </div>
        ) : (
          <div className="std-doc-table-wrap">
            <table className={`std-doc-table${isQuote ? ' is-quote' : ''}`}>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Description</th>
                  <th className="align-right">Qty</th>
                  {!isQuote && <th className="align-right">Rate</th>}
                  {!isQuote && <th className="align-right">Amount</th>}
                </tr>
              </thead>
              <tbody>
                {validItems.length === 0 ? (
                  <tr>
                    <td colSpan={isQuote ? 3 : 5} className="std-doc-empty">
                      Start typing line items or pick from Decorator Templates to preview them here.
                    </td>
                  </tr>
                ) : (
                  validItems.map((it, idx) => {
                    const qty = Number(it.quantity) || 0;
                    const price = Number(it.unitPrice) || 0;
                    const amt = qty * price;
                    return (
                      <tr key={idx}>
                        <td className="doc-tabular std-doc-idx">{idx + 1}</td>
                        <td className="std-doc-desc">{it.description || 'Untitled item'}</td>
                        <td className="align-right doc-tabular">{it.quantity !== '' && it.quantity !== null ? it.quantity : '—'}</td>
                        {!isQuote && (
                          <td className="align-right doc-tabular">
                            {it.hideAmount ? (it.showHyphen ? '—' : '') : INR.format(price)}
                          </td>
                        )}
                        {!isQuote && (
                          <td className="align-right doc-tabular std-doc-amt">
                            {it.hideAmount ? (it.showHyphen ? '—' : '') : INR.format(amt)}
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        {!isReceipt && docType === 'invoice' && (
          <div className="std-doc-totals">
            {!useCustomTotal && effectiveTax > 0 && (
              <>
                <div className="doc-sum-row">
                  <span>Subtotal</span>
                  <span className="doc-tabular">{INR.format(subtotal)}</span>
                </div>
                <div className="doc-sum-row">
                  <span>Tax ({Math.round((taxRate || 0) * 10000) / 100}%)</span>
                  <span className="doc-tabular">{INR.format(effectiveTax)}</span>
                </div>
              </>
            )}
            <div className="std-doc-grand-card">
              <span>Total</span>
              <strong className="doc-tabular">{INR.format(grandTotal)}</strong>
            </div>
          </div>
        )}

        {!isReceipt && validTimeline.length > 0 && (
          <div className="std-doc-section">
            <div className="doc-kicker">Event Timeline</div>
            <div className="std-doc-timeline">
              {validTimeline.map((t, idx) => (
                <div key={idx} className="std-doc-timeline-row">
                  <span className="std-doc-time doc-tabular">{t.time || '—'}</span>
                  <span className="std-doc-label">{t.label || 'Schedule entry'}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {!isReceipt && terms && terms.trim() !== '' && (
          <div className="doc-terms">
            <div className="doc-kicker">Terms &amp; Conditions</div>
            <p>{terms}</p>
          </div>
        )}

        {!isReceipt && designStyle !== 'legacy' && designStyle !== 'modern' && (
          <section className="std-doc-closing" aria-label="Closing and next steps">
            <div className="std-doc-closing__head">
              <span className="std-doc-closing__eyebrow">
                {formattedClientName
                  ? `Crafted for ${formattedClientName} · ${eventMeta ? eventMeta.label : 'Celebration'}`
                  : `${eventMeta ? eventMeta.label : 'Event Styling'} · Next Steps`}
              </span>
              <strong className={`std-doc-closing__title ${headingClass}`}>
                {formattedClientName ? `Thank You, ${formattedClientName}` : 'Thank You for Trusting Us'}
              </strong>
              <p className="std-doc-closing__msg">
                {isQuote
                  ? `Every floral and stage detail in this ${eventMeta ? eventMeta.label.toLowerCase() : 'celebration'} proposal has been carefully planned so you can celebrate stress-free.`
                  : `Our team is delighted to style your ${eventMeta ? eventMeta.label.toLowerCase() : 'celebration'} with timely precision and warm care.`}
              </p>
            </div>
            <ol className="std-doc-closing__steps">
              <li>
                <span className="std-doc-step-num">01</span>
                <div>
                  <strong>{isQuote ? 'Review & Personalize' : 'Verify Confirmed Scope'}</strong>
                  <span>
                    {isQuote
                      ? 'Share any colour, floral, or stage adjustments you envision.'
                      : 'Check your finalized decor items and event timings above.'}
                  </span>
                </div>
              </li>
              <li>
                <span className="std-doc-step-num">02</span>
                <div>
                  <strong>{isQuote ? 'Confirm Date with Advance' : 'Complete Payment Schedule'}</strong>
                  <span>
                    {isQuote
                      ? 'Lock your event date and reserve your decor materials.'
                      : 'Settle scheduled payment to stay aligned with venue setup.'}
                  </span>
                </div>
              </li>
              <li>
                <span className="std-doc-step-num">03</span>
                <div>
                  <strong>Relax &amp; Celebrate</strong>
                  <span>We handle styling, setup, and coordination start to finish.</span>
                </div>
              </li>
            </ol>
          </section>
        )}

        <footer className="std-doc-footer">
          <span>{VENDOR.email}</span>
          <span>Generated by {VENDOR.name}</span>
        </footer>
      </div>
    </div>
  );
}
