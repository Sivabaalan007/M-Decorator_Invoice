import React from 'react';
import {
  ArrowRightLeft,
  CalendarClock,
  Check,
  Copy,
  CopyPlus,
  Download,
  Edit3,
  Mail,
  MapPin,
  Phone,
  Receipt,
  ScrollText,
  Share2,
  Trash2,
} from 'lucide-react';
import { computePackageSetSubtotal, normalizeSetEntries } from '../data/packagePresets';
import {
  formatCurrencyIN,
  formatDateSafe,
  formatDateTimeSafe,
  getClientDisplayName,
  getEffectiveDocType,
  getEventLabel,
  getRecordSubtotal,
  getRecordTaxAmount,
  getRecordValue,
  getThemeLabel,
  getTypeLabel,
  type HistoryRecord,
} from '../utils/historyUtils';

export type HistoryLoadMode = 'reuse' | 'edit' | 'convert-invoice' | 'convert-receipt';

interface HistoryRecordDetailsProps {
  item: HistoryRecord;
  isBusy: boolean;
  isDeleting: boolean;
  downloading: boolean;
  sharing: boolean;
  onLoadDocument?: (record: HistoryRecord, mode: HistoryLoadMode) => void;
  onShare: (record: HistoryRecord) => void;
  onDownload: (record: HistoryRecord) => void;
  onRequestDelete: (record: HistoryRecord) => void;
  showSnack: (message: string, variant?: 'success' | 'error' | 'info' | 'warning') => void;
}

export default function HistoryRecordDetails({
  item,
  isBusy,
  isDeleting,
  downloading,
  sharing,
  onLoadDocument,
  onShare,
  onDownload,
  onRequestDelete,
  showSnack,
}: HistoryRecordDetailsProps) {
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null);
  const docType = getEffectiveDocType(item);
  const isQuote = docType === 'quote';
  const isReceipt = docType === 'receipt';
  const subtotal = getRecordSubtotal(item);
  const taxAmt = getRecordTaxAmount(item);
  const total = getRecordValue(item);
  const taxRatePct = item.taxRate ? Math.round(Number(item.taxRate) * 10000) / 100 : 0;

  const validItems = Array.isArray(item.items)
    ? item.items.filter(
        (it) =>
          (it?.description || '').trim() !== '' ||
          (Number(it?.unitPrice) || 0) > 0 ||
          (Number(it?.quantity) || 0) > 0
      )
    : [];
  const validTimeline = Array.isArray(item.timeline)
    ? item.timeline.filter((t) => (t?.time || '').trim() !== '' || (t?.label || '').trim() !== '')
    : [];
  const packageSets = Array.isArray(item.packageSets) ? item.packageSets : [];
  const eventLabel = getEventLabel(item);

  const handleCopy = async (key: string, text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      showSnack(`${label} copied.`, 'info');
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1500);
    } catch {
      showSnack(`Could not copy ${label.toLowerCase()}.`, 'error');
    }
  };

  return (
    <div className="history-detail-panel">
      {/* 4-column structured metadata grid */}
      <div className="history-detail-grid">
        {/* Card 1: Client & Contact */}
        <section className="history-detail-card">
          <h3 className="history-detail-card__title">Client &amp; Contact</h3>
          <dl className="history-kv-list">
            <div className="history-kv">
              <dt>Client</dt>
              <dd>{getClientDisplayName(item)}</dd>
            </div>
            <div className="history-kv">
              <dt>Phone</dt>
              <dd>
                {item.client?.phone ? (
                  <span className="history-inline-copy">
                    <a href={`tel:${item.client.phone}`} className="history-contact-link">
                      <Phone size={12} aria-hidden="true" />
                      <span>{item.client.phone}</span>
                    </a>
                    <button
                      type="button"
                      className="history-copy-btn"
                      onClick={() => handleCopy('phone', item.client!.phone!, 'Phone number')}
                      aria-label="Copy phone number"
                      title="Copy phone"
                    >
                      {copiedKey === 'phone' ? <Check size={12} /> : <Copy size={12} />}
                    </button>
                  </span>
                ) : (
                  '—'
                )}
              </dd>
            </div>
            {item.client?.email && (
              <div className="history-kv">
                <dt>Email</dt>
                <dd className="history-contact-text">
                  <Mail size={12} aria-hidden="true" />
                  <span>{item.client.email}</span>
                </dd>
              </div>
            )}
            {item.client?.address && (
              <div className="history-kv">
                <dt>Address</dt>
                <dd className="history-contact-text">
                  <MapPin size={12} aria-hidden="true" />
                  <span>{item.client.address}</span>
                </dd>
              </div>
            )}
          </dl>
        </section>

        {/* Card 2: Document & Styling */}
        <section className="history-detail-card">
          <h3 className="history-detail-card__title">Document &amp; Styling</h3>
          <dl className="history-kv-list">
            <div className="history-kv">
              <dt>Reference</dt>
              <dd>
                <span className="history-inline-copy doc-tabular">
                  <span>{item.invoiceNumber || '—'}</span>
                  {item.invoiceNumber && (
                    <button
                      type="button"
                      className="history-copy-btn"
                      onClick={() => handleCopy('ref', item.invoiceNumber, 'Document number')}
                      aria-label="Copy document number"
                      title="Copy reference"
                    >
                      {copiedKey === 'ref' ? <Check size={12} /> : <Copy size={12} />}
                    </button>
                  )}
                </span>
              </dd>
            </div>
            <div className="history-kv">
              <dt>Format</dt>
              <dd>
                {getTypeLabel(item)}
                {item.isPackageDoc && item.packageBadge ? ` · ${item.packageBadge}` : ''}
              </dd>
            </div>
            <div className="history-kv">
              <dt>Theme</dt>
              <dd>
                {getThemeLabel(item)}
                {!item.isPackageDoc && !isReceipt && item.iconStyle
                  ? ` · ${item.iconStyle === 'image' ? 'Real Image Icons' : 'Abstract Icons'}`
                  : ''}
              </dd>
            </div>
            <div className="history-kv">
              <dt>Occasion</dt>
              <dd>{eventLabel || 'Not specified'}</dd>
            </div>
            <div className="history-kv">
              <dt>DB Folder</dt>
              <dd className="doc-tabular">
                {item.isLegacyRecord
                  ? 'Legacy (invoices)'
                  : item.storageCategory
                    ? `${item.storageCategory}`
                    : 'Organized'}
              </dd>
            </div>
          </dl>
        </section>

        {/* Card 3: Dates & Activity */}
        <section className="history-detail-card">
          <h3 className="history-detail-card__title">Dates &amp; Activity</h3>
          <dl className="history-kv-list">
            <div className="history-kv">
              <dt>Document Date</dt>
              <dd className="doc-tabular">{formatDateSafe(item.invoiceDate)}</dd>
            </div>
            <div className="history-kv">
              <dt>{isReceipt ? 'Received Date' : isQuote ? 'Valid Until' : 'Due Date'}</dt>
              <dd className="doc-tabular">
                {isReceipt ? formatDateSafe(item.payment?.date) : formatDateSafe(item.dueDate)}
              </dd>
            </div>
            <div className="history-kv">
              <dt>Saved</dt>
              <dd className="doc-tabular">{formatDateTimeSafe(item.createdAt)}</dd>
            </div>
            {item.updatedAt && (
              <div className="history-kv">
                <dt>Last Updated</dt>
                <dd className="doc-tabular">{formatDateTimeSafe(item.updatedAt)}</dd>
              </div>
            )}
          </dl>
        </section>

        {/* Card 4: Financial / Payment Breakdown */}
        <section className="history-detail-card">
          <h3 className="history-detail-card__title">
            {isReceipt ? 'Payment Details' : 'Financial Summary'}
          </h3>
          {isReceipt ? (
            <dl className="history-kv-list">
              <div className="history-kv">
                <dt>Amount Paid</dt>
                <dd className="doc-tabular history-kv-strong">{formatCurrencyIN(total)}</dd>
              </div>
              <div className="history-kv">
                <dt>Payment Type</dt>
                <dd>{item.payment?.type || '—'}</dd>
              </div>
              <div className="history-kv">
                <dt>Method</dt>
                <dd>{item.payment?.method || '—'}</dd>
              </div>
              <div className="history-kv">
                <dt>Payment Ref</dt>
                <dd className="doc-tabular">{item.payment?.reference || '—'}</dd>
              </div>
            </dl>
          ) : (
            <dl className="history-kv-list">
              <div className="history-kv">
                <dt>Subtotal</dt>
                <dd className="doc-tabular">{formatCurrencyIN(subtotal)}</dd>
              </div>
              {(taxRatePct > 0 || taxAmt > 0) && (
                <div className="history-kv">
                  <dt>Tax ({taxRatePct}%)</dt>
                  <dd className="doc-tabular">{formatCurrencyIN(taxAmt)}</dd>
                </div>
              )}
              <div className="history-kv">
                <dt>Total Mode</dt>
                <dd>{item.useCustomTotal ? 'Custom Override' : 'Itemized'}</dd>
              </div>
              <div className="history-kv">
                <dt>Total</dt>
                <dd className="doc-tabular history-kv-strong">
                  {isQuote && !item.isPackageDoc && total === 0 ? '—' : formatCurrencyIN(total)}
                </dd>
              </div>
            </dl>
          )}
        </section>
      </div>

      {/* Package Sets Breakdown */}
      {item.isPackageDoc && packageSets.length > 0 && (
        <div className="history-detail-section">
          <div className="history-detail-section__head">
            <h4>Package Breakdown ({packageSets.length} set{packageSets.length === 1 ? '' : 's'})</h4>
          </div>
          <div className="history-pkg-sets">
            {packageSets.map((set, sIdx) => {
              const entries = normalizeSetEntries(set);
              const setSub = computePackageSetSubtotal(set);
              return (
                <div key={set.id || sIdx} className="history-pkg-set">
                  <div className="history-pkg-set__head">
                    <strong>
                      {sIdx + 1}. {set.title || 'Set'}
                    </strong>
                    {!isReceipt && <span className="doc-tabular">{formatCurrencyIN(setSub)}</span>}
                  </div>
                  <div className="history-pkg-set__entries">
                    {entries.map((entry, eIdx) => {
                      if (entry.kind === 'single') {
                        return (
                          <div key={entry.id || eIdx} className="history-pkg-entry">
                            <div className="history-pkg-entry__main">
                              <span className="history-pkg-entry__name">{entry.name}</span>
                              {entry.subtitle && (
                                <span className="history-pkg-entry__sub">{entry.subtitle}</span>
                              )}
                            </div>
                            <span className="history-pkg-entry__qty doc-tabular">
                              {entry.quantityText || '—'}
                            </span>
                            {!isReceipt && (
                              <span className="history-pkg-entry__amt doc-tabular">
                                {entry.amount !== null && entry.amount !== undefined
                                  ? formatCurrencyIN(entry.amount)
                                  : '—'}
                              </span>
                            )}
                          </div>
                        );
                      }
                      return (
                        <div key={entry.id || eIdx} className="history-pkg-bundle">
                          <div className="history-pkg-bundle__head">
                            <span>{entry.label || 'Combined Package'}</span>
                            {!isReceipt && (
                              <strong className="doc-tabular">
                                {entry.amount !== null && entry.amount !== undefined
                                  ? formatCurrencyIN(entry.amount)
                                  : '—'}
                              </strong>
                            )}
                          </div>
                          <ul className="history-pkg-bundle__list">
                            {entry.items.map((sub, subIdx) => (
                              <li key={subIdx}>
                                <span>{sub.name}</span>
                                {sub.subtitle && <span className="history-pkg-entry__sub"> — {sub.subtitle}</span>}
                                {sub.quantityText && (
                                  <span className="history-pkg-bundle__qty doc-tabular"> ({sub.quantityText})</span>
                                )}
                              </li>
                            ))}
                          </ul>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Standard Line Items Breakdown */}
      {!item.isPackageDoc && !isReceipt && validItems.length > 0 && (
        <div className="history-detail-section">
          <div className="history-detail-section__head">
            <h4>Line Items ({validItems.length})</h4>
          </div>
          <div className="history-items-wrap">
            <table className="history-items-table">
              <thead>
                <tr>
                  <th className="col-idx">#</th>
                  <th>Description</th>
                  <th className="col-num">Qty</th>
                  {!isQuote && <th className="col-num">Rate</th>}
                  {!isQuote && <th className="col-num">Amount</th>}
                </tr>
              </thead>
              <tbody>
                {validItems.map((it, idx) => {
                  const qty = it.quantity !== '' && it.quantity !== null && it.quantity !== undefined ? Number(it.quantity) : null;
                  const price =
                    it.unitPrice !== '' && it.unitPrice !== null && it.unitPrice !== undefined
                      ? Number(it.unitPrice)
                      : null;
                  const lineAmt =
                    it.amount !== '' && it.amount !== null && it.amount !== undefined
                      ? Number(it.amount)
                      : qty !== null && price !== null
                        ? qty * price
                        : null;
                  return (
                    <tr key={idx}>
                      <td className="col-idx doc-tabular">{idx + 1}</td>
                      <td className="col-desc">{it.description || '—'}</td>
                      <td className="col-num doc-tabular">{qty !== null ? qty : '—'}</td>
                      {!isQuote && (
                        <td className="col-num doc-tabular">
                          {it.hideAmount ? (it.showHyphen ? '—' : 'Hidden') : price !== null ? formatCurrencyIN(price) : '—'}
                        </td>
                      )}
                      {!isQuote && (
                        <td className="col-num doc-tabular">
                          {it.hideAmount
                            ? it.showHyphen
                              ? '—'
                              : 'Hidden'
                            : lineAmt !== null
                              ? formatCurrencyIN(lineAmt)
                              : '—'}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Timeline, Terms & Notes */}
      {(validTimeline.length > 0 || (item.terms && item.terms.trim()) || (item.notes && item.notes.trim())) && (
        <div className="history-detail-extras">
          {validTimeline.length > 0 && (
            <div className="history-detail-extra">
              <h4>
                <CalendarClock size={14} aria-hidden="true" />
                <span>Event Timeline ({validTimeline.length})</span>
              </h4>
              <ul className="history-timeline-list">
                {validTimeline.map((entry, idx) => (
                  <li key={idx}>
                    <span className="history-timeline-time doc-tabular">{entry.time || '—'}</span>
                    <span>{entry.label || '—'}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {item.terms && item.terms.trim() && (
            <div className="history-detail-extra">
              <h4>
                <ScrollText size={14} aria-hidden="true" />
                <span>Terms &amp; Conditions</span>
              </h4>
              <p className="history-extra-copy">{item.terms}</p>
            </div>
          )}

          {item.notes && item.notes.trim() && (
            <div className="history-detail-extra">
              <h4>
                <ScrollText size={14} aria-hidden="true" />
                <span>Notes</span>
              </h4>
              <p className="history-extra-copy">{item.notes}</p>
            </div>
          )}
        </div>
      )}

      {/* Maintenance & Document Actions Bar */}
      <div className="history-detail-actions">
        <div className="history-detail-actions__group">
          {onLoadDocument && (
            <>
              <button
                type="button"
                className="secondary-btn history-action-btn"
                onClick={() => onLoadDocument(item, 'edit')}
                disabled={isBusy || isDeleting}
                title="Load into editor keeping the same document number"
              >
                <Edit3 size={14} aria-hidden="true" />
                <span>Edit</span>
              </button>
              <button
                type="button"
                className="secondary-btn history-action-btn"
                onClick={() => onLoadDocument(item, 'reuse')}
                disabled={isBusy || isDeleting}
                title="Duplicate into editor with a new document number"
              >
                <CopyPlus size={14} aria-hidden="true" />
                <span>Duplicate</span>
              </button>
              {isQuote && (
                <button
                  type="button"
                  className="secondary-btn history-action-btn"
                  onClick={() => onLoadDocument(item, 'convert-invoice')}
                  disabled={isBusy || isDeleting}
                  title="Convert this quote into a new invoice"
                >
                  <ArrowRightLeft size={14} aria-hidden="true" />
                  <span>To Invoice</span>
                </button>
              )}
              {!isReceipt && (
                <button
                  type="button"
                  className="secondary-btn history-action-btn"
                  onClick={() => onLoadDocument(item, 'convert-receipt')}
                  disabled={isBusy || isDeleting}
                  title="Create a payment receipt from this document"
                >
                  <Receipt size={14} aria-hidden="true" />
                  <span>To Receipt</span>
                </button>
              )}
            </>
          )}
          <button
            type="button"
            className="secondary-btn history-action-btn"
            onClick={() => onShare(item)}
            disabled={isBusy || isDeleting}
          >
            <Share2 size={14} aria-hidden="true" />
            <span>{sharing ? 'Sharing…' : 'Share PDF'}</span>
          </button>
          <button
            type="button"
            className="btn-cta history-action-btn"
            onClick={() => onDownload(item)}
            disabled={isBusy || isDeleting}
          >
            <Download size={14} aria-hidden="true" />
            <span>{downloading ? 'Loading…' : 'Download PDF'}</span>
          </button>
        </div>

        <button
          type="button"
          className="outline-btn history-action-btn"
          onClick={() => onRequestDelete(item)}
          disabled={isBusy || isDeleting}
          title="Delete this document from history"
        >
          <Trash2 size={14} aria-hidden="true" />
          <span>{isDeleting ? 'Deleting…' : 'Delete'}</span>
        </button>
      </div>
    </div>
  );
}
