import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Crown,
  FileText,
  Layers,
  LayoutTemplate,
  Link2,
  MessageSquareQuote,
  Percent,
  Plus,
  QrCode,
  Receipt,
  Sparkles,
  StickyNote,
  Trash2,
  Unlink2,
} from 'lucide-react';
import type {
  DocType,
  PackageBundleItem,
  PackageEntry,
  PackageSet,
  PackageSetItem,
  PackageTier,
} from '@m-decorator/shared';
import {
  computePackageSetSubtotal,
  createElitePresetSets,
  createPremiumPresetSets,
  normalizeSetEntries,
} from '../data/packagePresets';
import PackageCatalogModal from './PackageCatalogModal';

interface PackagesBuilderProps {
  outputDocType: DocType;
  onChangeOutputDocType: (docType: DocType) => void;
  packageTier: PackageTier;
  onChangePackageTier: (tier: PackageTier) => void;
  packageBadge: string;
  onChangePackageBadge: (badge: string) => void;
  sets: PackageSet[];
  onChangeSets: (next: PackageSet[]) => void;
  taxRate: number;
  onChangeTaxRate: (rate: number) => void;
  useCustomTotal: boolean;
  onChangeUseCustomTotal: (use: boolean) => void;
  customTotal: number | undefined;
  onChangeCustomTotal: (val: number | undefined) => void;
  showSnack: (message: string, variant?: 'success' | 'error' | 'info' | 'warning') => void;
}

const INR = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
});

const uid = (prefix: string) => `${prefix}-${Date.now()}-${Math.floor(Math.random() * 10000)}`;

export default function PackagesBuilder({
  outputDocType,
  onChangeOutputDocType,
  packageTier,
  onChangePackageTier,
  packageBadge,
  onChangePackageBadge,
  sets,
  onChangeSets,
  taxRate,
  onChangeTaxRate,
  useCustomTotal,
  onChangeUseCustomTotal,
  customTotal,
  onChangeCustomTotal,
  showSnack,
}: PackagesBuilderProps) {
  const [catalogModalOpen, setCatalogModalOpen] = useState(false);
  const [catalogTargetSetId, setCatalogTargetSetId] = useState<string | null>(null);
  const [selectedEntryIds, setSelectedEntryIds] = useState<Set<string>>(new Set());
  const [openNotes, setOpenNotes] = useState<Set<string>>(new Set());

  const targetSetTitle = useMemo(
    () => sets.find((s) => s.id === catalogTargetSetId)?.title,
    [sets, catalogTargetSetId]
  );

  const setTotals = useMemo(
    () => sets.map((s) => ({ id: s.id, title: s.title || 'Untitled Set', subtotal: computePackageSetSubtotal(s) })),
    [sets]
  );

  const subtotal = useMemo(() => setTotals.reduce((sum, t) => sum + t.subtotal, 0), [setTotals]);
  const effectiveTax = outputDocType === 'invoice' && !useCustomTotal ? subtotal * (taxRate || 0) : 0;
  const grandTotal = useCustomTotal ? Number(customTotal) || 0 : subtotal + effectiveTax;

  const toggleNoteOpen = (key: string) => {
    setOpenNotes((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleSelectEntry = (entryId: string) => {
    setSelectedEntryIds((prev) => {
      const next = new Set(prev);
      if (next.has(entryId)) next.delete(entryId);
      else next.add(entryId);
      return next;
    });
  };

  const applyPreset = (tier: PackageTier) => {
    onChangePackageTier(tier);
    onChangePackageBadge(tier === 'elite' ? 'ELITE PACKAGE' : 'PREMIUM PACKAGE');
    const next = tier === 'elite' ? createElitePresetSets() : createPremiumPresetSets();
    onChangeSets(next);
    setSelectedEntryIds(new Set());
    showSnack(
      tier === 'elite'
        ? 'Loaded Elite Package preset (Entrance ₹20,000 + Reception ₹70,000).'
        : 'Loaded Premium Package preset (Entrance ₹20,000 + Reception ₹80,000).',
      'success'
    );
  };

  const addBlankSet = () => {
    const idx = sets.length + 1;
    const newSet: PackageSet = {
      id: uid('set'),
      title: `Set ${idx}`,
      entries: [{ id: uid('single'), kind: 'single', name: '', quantityText: '1', amount: 0 }],
    };
    onChangeSets([...sets, newSet]);
  };

  const updateSetEntries = (setId: string, updater: (entries: PackageEntry[]) => PackageEntry[]) => {
    onChangeSets(
      sets.map((s) => {
        if (s.id !== setId) return s;
        return { ...s, entries: updater(normalizeSetEntries(s)) };
      })
    );
  };

  const updateSetTitle = (setId: string, title: string) => {
    onChangeSets(sets.map((s) => (s.id === setId ? { ...s, title } : s)));
  };

  const removeSet = (setId: string) => {
    onChangeSets(sets.filter((s) => s.id !== setId));
  };

  const moveSet = (index: number, dir: -1 | 1) => {
    const nextIdx = index + dir;
    if (nextIdx < 0 || nextIdx >= sets.length) return;
    const copy = [...sets];
    const [moved] = copy.splice(index, 1);
    copy.splice(nextIdx, 0, moved);
    onChangeSets(copy);
  };

  const addSingleEntry = (setId: string) => {
    updateSetEntries(setId, (entries) => [
      ...entries,
      { id: uid('single'), kind: 'single', name: '', quantityText: '1', amount: 0 },
    ]);
  };

  const addCombinedBundle = (setId: string, setTitle: string) => {
    updateSetEntries(setId, (entries) => [
      ...entries,
      {
        id: uid('bundle'),
        kind: 'combined',
        label: `${setTitle || 'Set'} Combo`,
        amount: 0,
        items: [{ name: '', quantityText: '1' }],
      },
    ]);
  };

  const moveEntry = (setId: string, entryIdx: number, dir: -1 | 1) => {
    updateSetEntries(setId, (entries) => {
      const nextIdx = entryIdx + dir;
      if (nextIdx < 0 || nextIdx >= entries.length) return entries;
      const copy = [...entries];
      const [moved] = copy.splice(entryIdx, 1);
      copy.splice(nextIdx, 0, moved);
      return copy;
    });
  };

  const removeEntry = (setId: string, entryId: string) => {
    setSelectedEntryIds((prev) => {
      const next = new Set(prev);
      next.delete(entryId);
      return next;
    });
    updateSetEntries(setId, (entries) => entries.filter((e) => e.id !== entryId));
  };

  const combineSelectedInSet = (set: PackageSet) => {
    const entries = normalizeSetEntries(set);
    const chosen = entries.filter((e): e is Extract<PackageEntry, { kind: 'single' }> => e.kind === 'single' && selectedEntryIds.has(e.id));
    if (chosen.length < 2) return;

    const firstChosenIdx = entries.findIndex((e) => e.kind === 'single' && selectedEntryIds.has(e.id));
    const combinedAmount = chosen.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
    const newBundle: PackageEntry = {
      id: uid('bundle'),
      kind: 'combined',
      label: `${set.title || 'Set'} Package`,
      amount: combinedAmount,
      items: chosen.map((c) => ({
        name: c.name,
        subtitle: c.subtitle,
        quantityText: c.quantityText || '1',
      })),
    };

    const remaining = entries.filter((e) => !(e.kind === 'single' && selectedEntryIds.has(e.id)));
    const insertAt = Math.min(firstChosenIdx, remaining.length);
    remaining.splice(insertAt, 0, newBundle);

    updateSetEntries(set.id, () => remaining);
    setSelectedEntryIds((prev) => {
      const next = new Set(prev);
      chosen.forEach((c) => next.delete(c.id));
      return next;
    });
    showSnack(`Combined ${chosen.length} items into "${newBundle.label}".`, 'success');
  };

  const unbundleEntry = (setId: string, bundleId: string) => {
    updateSetEntries(setId, (entries) => {
      const idx = entries.findIndex((e) => e.id === bundleId);
      if (idx === -1) return entries;
      const target = entries[idx];
      if (target.kind !== 'combined') return entries;
      const singles: PackageEntry[] = (target.items || []).map((it) => ({
        id: uid('single'),
        kind: 'single',
        name: it.name,
        subtitle: it.subtitle,
        quantityText: it.quantityText || '1',
        amount: 0,
      }));
      const next = [...entries];
      next.splice(idx, 1, ...singles);
      return next;
    });
  };

  const splitOutBundleItem = (setId: string, bundleId: string, itemIdx: number) => {
    updateSetEntries(setId, (entries) => {
      const bIdx = entries.findIndex((e) => e.id === bundleId);
      if (bIdx === -1) return entries;
      const bundle = entries[bIdx];
      if (bundle.kind !== 'combined') return entries;
      const pulled = bundle.items[itemIdx];
      if (!pulled) return entries;

      const remainingItems = bundle.items.filter((_, idx) => idx !== itemIdx);
      const standalone: PackageEntry = {
        id: uid('single'),
        kind: 'single',
        name: pulled.name,
        subtitle: pulled.subtitle,
        quantityText: pulled.quantityText || '1',
        amount: 0,
      };
      const next = [...entries];
      if (remainingItems.length === 0) {
        next.splice(bIdx, 1, standalone);
      } else {
        next[bIdx] = { ...bundle, items: remainingItems };
        next.splice(bIdx + 1, 0, standalone);
      }
      return next;
    });
  };

  const updateBundleItem = (setId: string, bundleId: string, itemIdx: number, patch: Partial<PackageBundleItem>) => {
    updateSetEntries(setId, (entries) =>
      entries.map((e) => {
        if (e.id !== bundleId || e.kind !== 'combined') return e;
        return {
          ...e,
          items: e.items.map((it, idx) => (idx === itemIdx ? { ...it, ...patch } : it)),
        };
      })
    );
  };

  const handleCatalogAdd = (grouped: Array<{ category: string; items: PackageSetItem[] }>) => {
    const toSingleEntries = (items: PackageSetItem[]): PackageEntry[] =>
      items.map((it) => ({
        id: uid('single'),
        kind: 'single',
        name: it.name,
        subtitle: it.subtitle,
        quantityText: it.quantityText || '1',
        amount: Number(it.amount) || 0,
      }));

    if (catalogTargetSetId) {
      const added = toSingleEntries(grouped.flatMap((g) => g.items));
      updateSetEntries(catalogTargetSetId, (entries) => {
        const cleaned = entries.filter((e) => !(e.kind === 'single' && e.name.trim() === ''));
        return [...cleaned, ...added];
      });
      showSnack(`Added ${added.length} item(s) to ${targetSetTitle || 'set'}. Check items to combine or price each one.`, 'success');
      setCatalogTargetSetId(null);
      return;
    }

    const nextSets = sets.filter((s) => {
      const entries = normalizeSetEntries(s);
      return s.title.trim() !== '' || entries.some((e) => (e.kind === 'single' ? e.name.trim() !== '' : e.items.length > 0));
    });

    let addedCount = 0;
    for (const group of grouped) {
      addedCount += group.items.length;
      const newEntries = toSingleEntries(group.items);
      const existing = nextSets.find((s) => s.title.trim().toLowerCase() === group.category.trim().toLowerCase());
      if (existing) {
        const cur = normalizeSetEntries(existing).filter((e) => !(e.kind === 'single' && e.name.trim() === ''));
        existing.entries = [...cur, ...newEntries];
      } else {
        nextSets.push({
          id: uid('set'),
          title: group.category,
          entries: newEntries,
        });
      }
    }
    onChangeSets([...nextSets]);
    showSnack(`Added ${addedCount} service(s) from M Decorator Catalog.`, 'success');
  };

  return (
    <div className="packages-workspace" data-tier={packageTier}>
      {/* Top 2026 Control Bar: Output Document Type + Package Format Tier */}
      <section className="pkg-config-card">
        <div className="pkg-config-row">
          <div className="pkg-config-block">
            <span className="pkg-field-label">Document Type</span>
            <div className="segmented segmented-wide" role="radiogroup" aria-label="Package Document Type">
              {(
                [
                  { id: 'quote', label: 'Quotation', icon: <MessageSquareQuote size={15} aria-hidden /> },
                  { id: 'invoice', label: 'Invoice', icon: <FileText size={15} aria-hidden /> },
                  { id: 'receipt', label: 'Receipt', icon: <Receipt size={15} aria-hidden /> },
                ] as const
              ).map((opt) => (
                <span className="seg-option" key={opt.id}>
                  <input
                    id={`pkg-doctype-${opt.id}`}
                    className="seg-radio"
                    type="radio"
                    name="pkgOutputDocType"
                    checked={outputDocType === opt.id}
                    onChange={() => onChangeOutputDocType(opt.id)}
                  />
                  <label htmlFor={`pkg-doctype-${opt.id}`}>
                    {opt.icon} <span>{opt.label}</span>
                  </label>
                </span>
              ))}
            </div>
          </div>

          <div className="pkg-config-block">
            <span className="pkg-field-label">Package Badge Label</span>
            <input
              type="text"
              value={packageBadge}
              onChange={(e) => onChangePackageBadge(e.target.value)}
              placeholder={packageTier === 'elite' ? 'ELITE PACKAGE' : 'PREMIUM PACKAGE'}
              className="pkg-badge-input"
            />
          </div>
        </div>

        <div className="pkg-tier-block">
          <span className="pkg-field-label">Executive PDF Format</span>
          <div className="pkg-tier-grid" role="radiogroup" aria-label="Package Format Style">
            <button
              type="button"
              role="radio"
              aria-checked={packageTier === 'elite'}
              className={`pkg-tier-card elite${packageTier === 'elite' ? ' active' : ''}`}
              onClick={() => {
                onChangePackageTier('elite');
                if (!packageBadge || packageBadge === 'PREMIUM PACKAGE') {
                  onChangePackageBadge('ELITE PACKAGE');
                }
              }}
            >
              <div className="pkg-tier-swatches" aria-hidden>
                <span className="swatch-primary" style={{ background: '#7A1230' }} />
                <span className="swatch-accent" style={{ background: '#C9A227' }} />
              </div>
              <div className="pkg-tier-copy">
                <div className="pkg-tier-name">Elite Format</div>
                <div className="pkg-tier-meta">Deep Maroon &amp; Warm Gold</div>
              </div>
            </button>

            <button
              type="button"
              role="radio"
              aria-checked={packageTier === 'premium'}
              className={`pkg-tier-card premium${packageTier === 'premium' ? ' active' : ''}`}
              onClick={() => {
                onChangePackageTier('premium');
                if (!packageBadge || packageBadge === 'ELITE PACKAGE') {
                  onChangePackageBadge('PREMIUM PACKAGE');
                }
              }}
            >
              <div className="pkg-tier-swatches" aria-hidden>
                <span className="swatch-primary" style={{ background: '#A81853' }} />
                <span className="swatch-accent" style={{ background: '#F4B6CE' }} />
              </div>
              <div className="pkg-tier-copy">
                <div className="pkg-tier-name">Premium Format</div>
                <div className="pkg-tier-meta">Rose-Magenta &amp; Soft Blush</div>
              </div>
            </button>
          </div>
        </div>
      </section>

      {/* Dynamic Package Sets Builder */}
      {outputDocType !== 'receipt' && (
        <section className="pkg-sets-section">
          <div className="pkg-sets-toolbar">
            <div>
              <h2>
                <span className="h2-icon" aria-hidden>
                  <Layers size={18} />
                </span>
                Package Sets
              </h2>
              <p className="pkg-toolbar-hint">
                Mix single priced items and combined package groups inside any heading—or check items to combine them.
              </p>
            </div>
            <div className="pkg-toolbar-actions">
              <button type="button" className="secondary-btn pkg-tool-btn" onClick={() => applyPreset('elite')}>
                <Crown size={15} aria-hidden /> Elite Preset (₹90k)
              </button>
              <button type="button" className="secondary-btn pkg-tool-btn" onClick={() => applyPreset('premium')}>
                <Sparkles size={15} aria-hidden /> Premium Preset (₹1L)
              </button>
              <button
                type="button"
                className="secondary-btn pkg-tool-btn accent-soft"
                onClick={() => {
                  setCatalogTargetSetId(null);
                  setCatalogModalOpen(true);
                }}
              >
                <LayoutTemplate size={15} aria-hidden /> M Decorator Catalog
              </button>
              <button type="button" className="outline-btn pkg-tool-btn" onClick={addBlankSet}>
                <Plus size={15} aria-hidden /> Add Set
              </button>
            </div>
          </div>

          {sets.length === 0 ? (
            <div className="pkg-empty-state">
              <Layers size={32} aria-hidden className="pkg-empty-icon" />
              <div className="pkg-empty-title">No package sets yet</div>
              <p className="pkg-empty-desc">
                Load the Elite or Premium preset, pick services from the M Decorator Catalog, or start a blank set.
              </p>
              <div className="pkg-empty-actions">
                <button type="button" className="secondary-btn" onClick={() => applyPreset('elite')}>
                  <Crown size={15} aria-hidden /> Load Elite Preset
                </button>
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => {
                    setCatalogTargetSetId(null);
                    setCatalogModalOpen(true);
                  }}
                >
                  <LayoutTemplate size={15} aria-hidden /> Open M Decorator Catalog
                </button>
                <button type="button" onClick={addBlankSet}>
                  <Plus size={15} aria-hidden /> Add Blank Set
                </button>
              </div>
            </div>
          ) : (
            <div className="pkg-set-list">
              {sets.map((set, sIdx) => {
                const entries = normalizeSetEntries(set);
                const setTotal = computePackageSetSubtotal(set);
                const selectedInThisSet = entries.filter(
                  (e) => e.kind === 'single' && selectedEntryIds.has(e.id)
                ).length;

                return (
                  <div key={set.id} className="pkg-set-card">
                    <div className="pkg-set-header">
                      <div className="pkg-set-title-group">
                        <span className="pkg-set-number">{sIdx + 1}</span>
                        <input
                          type="text"
                          value={set.title}
                          onChange={(e) => updateSetTitle(set.id, e.target.value)}
                          placeholder="Heading name (e.g. Entrance, Reception)"
                          className="pkg-set-title-input"
                          aria-label={`Set ${sIdx + 1} heading`}
                        />
                      </div>

                      <div className="pkg-set-controls">
                        <span className="pkg-header-subtotal">{INR.format(setTotal)}</span>
                        <div className="pkg-set-order-btns">
                          <button
                            type="button"
                            className="pkg-icon-btn"
                            onClick={() => moveSet(sIdx, -1)}
                            disabled={sIdx === 0}
                            title="Move heading up"
                            aria-label="Move heading up"
                          >
                            <ArrowUp size={14} aria-hidden />
                          </button>
                          <button
                            type="button"
                            className="pkg-icon-btn"
                            onClick={() => moveSet(sIdx, 1)}
                            disabled={sIdx === sets.length - 1}
                            title="Move heading down"
                            aria-label="Move heading down"
                          >
                            <ArrowDown size={14} aria-hidden />
                          </button>
                          <button
                            type="button"
                            className="pkg-icon-btn danger"
                            onClick={() => removeSet(set.id)}
                            title="Delete heading"
                            aria-label="Delete heading"
                          >
                            <Trash2 size={14} aria-hidden />
                          </button>
                        </div>
                      </div>
                    </div>

                    {selectedInThisSet >= 2 && (
                      <div className="pkg-combine-bar">
                        <span>{selectedInThisSet} single items selected</span>
                        <button
                          type="button"
                          className="pkg-combine-cta"
                          onClick={() => combineSelectedInSet(set)}
                        >
                          <Link2 size={14} aria-hidden /> Combine Selected ({selectedInThisSet})
                        </button>
                      </div>
                    )}

                    <div className="pkg-entries-list">
                      {entries.map((entry, eIdx) => {
                        if (entry.kind === 'single') {
                          const noteKey = entry.id;
                          const showNote = Boolean(entry.subtitle) || openNotes.has(noteKey);
                          const isChecked = selectedEntryIds.has(entry.id);
                          return (
                            <div key={entry.id} className={`pkg-single-row${isChecked ? ' selected' : ''}`}>
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => toggleSelectEntry(entry.id)}
                                className="pkg-entry-check"
                                title="Select 2+ items to combine"
                                aria-label={`Select ${entry.name || 'item'} to combine`}
                              />
                              <div className="pkg-single-service">
                                <div className="pkg-service-main-line">
                                  <input
                                    type="text"
                                    value={entry.name}
                                    onChange={(e) =>
                                      updateSetEntries(set.id, (list) =>
                                        list.map((x) => (x.id === entry.id ? { ...x, name: e.target.value } : x))
                                      )
                                    }
                                    placeholder="Service name (e.g. Main Entrance Flower Decoration)"
                                    className="pkg-input-title"
                                  />
                                  <button
                                    type="button"
                                    className={`pkg-note-toggle${showNote ? ' active' : ''}`}
                                    onClick={() => toggleNoteOpen(noteKey)}
                                    title={showNote ? 'Hide subtitle/note' : 'Add subtitle/note'}
                                    aria-label="Toggle subtitle"
                                  >
                                    <StickyNote size={13} aria-hidden />
                                  </button>
                                </div>
                                {showNote && (
                                  <input
                                    type="text"
                                    value={entry.subtitle || ''}
                                    onChange={(e) =>
                                      updateSetEntries(set.id, (list) =>
                                        list.map((x) => (x.id === entry.id ? { ...x, subtitle: e.target.value } : x))
                                      )
                                    }
                                    placeholder="Optional subtitle / included details..."
                                    className="pkg-input-sub"
                                  />
                                )}
                              </div>
                              <div className="pkg-single-qty">
                                <span className="pkg-mobile-col-label" aria-hidden="true">
                                  Qty
                                </span>
                                <input
                                  type="text"
                                  value={entry.quantityText || ''}
                                  onChange={(e) =>
                                    updateSetEntries(set.id, (list) =>
                                      list.map((x) => (x.id === entry.id ? { ...x, quantityText: e.target.value } : x))
                                    )
                                  }
                                  placeholder="1"
                                  aria-label="Quantity"
                                />
                              </div>
                              <div className="pkg-single-amt-field">
                                <span className="pkg-mobile-col-label" aria-hidden="true">
                                  Amount
                                </span>
                                <div className="pkg-single-amt">
                                  <span className="pkg-rupee-prefix">₹</span>
                                  <input
                                    type="number"
                                    inputMode="decimal"
                                    min={0}
                                    step="0.01"
                                    value={entry.amount ?? ''}
                                    onChange={(e) =>
                                      updateSetEntries(set.id, (list) =>
                                        list.map((x) =>
                                          x.id === entry.id
                                            ? { ...x, amount: e.target.value === '' ? null : Number(e.target.value) }
                                            : x
                                        )
                                      )
                                    }
                                    placeholder="0"
                                    aria-label="Amount"
                                  />
                                </div>
                              </div>
                              <div className="pkg-entry-actions">
                                <button
                                  type="button"
                                  className="pkg-icon-btn"
                                  onClick={() => moveEntry(set.id, eIdx, -1)}
                                  disabled={eIdx === 0}
                                  title="Move up"
                                  aria-label="Move item up"
                                >
                                  <ArrowUp size={13} aria-hidden />
                                </button>
                                <button
                                  type="button"
                                  className="pkg-icon-btn danger"
                                  onClick={() => removeEntry(set.id, entry.id)}
                                  title="Remove item"
                                  aria-label="Remove item"
                                >
                                  <Trash2 size={13} aria-hidden />
                                </button>
                              </div>
                            </div>
                          );
                        }

                        // Combined Bundle Block inside the Set
                        return (
                          <div key={entry.id} className="pkg-bundle-card">
                            <div className="pkg-bundle-head">
                              <div className="pkg-bundle-head-left">
                                <span className="pkg-bundle-pill">Combined</span>
                                <input
                                  type="text"
                                  value={entry.label}
                                  onChange={(e) =>
                                    updateSetEntries(set.id, (list) =>
                                      list.map((x) =>
                                        x.id === entry.id && x.kind === 'combined'
                                          ? { ...x, label: e.target.value }
                                          : x
                                      )
                                    )
                                  }
                                  placeholder={`${set.title || 'Set'} Package`}
                                  className="pkg-bundle-label-input"
                                  aria-label="Combined group label"
                                />
                              </div>
                              <div className="pkg-bundle-head-right">
                                <div className="pkg-combined-amt-wrap">
                                  <span>₹</span>
                                  <input
                                    type="number"
                                    inputMode="decimal"
                                    min={0}
                                    step="0.01"
                                    value={entry.amount ?? ''}
                                    onChange={(e) =>
                                      updateSetEntries(set.id, (list) =>
                                        list.map((x) =>
                                          x.id === entry.id && x.kind === 'combined'
                                            ? { ...x, amount: e.target.value === '' ? null : Number(e.target.value) }
                                            : x
                                        )
                                      )
                                    }
                                    placeholder="0"
                                    aria-label="Combined group amount"
                                  />
                                </div>
                                <button
                                  type="button"
                                  className="pkg-sm-action-btn"
                                  onClick={() => unbundleEntry(set.id, entry.id)}
                                  title="Split all items back into individually priced items"
                                >
                                  <Unlink2 size={13} aria-hidden /> Unbundle
                                </button>
                                <button
                                  type="button"
                                  className="pkg-icon-btn danger"
                                  onClick={() => removeEntry(set.id, entry.id)}
                                  title="Delete combined group"
                                  aria-label="Delete combined group"
                                >
                                  <Trash2 size={13} aria-hidden />
                                </button>
                              </div>
                            </div>

                            <div className="pkg-bundle-items">
                              {entry.items.map((bItem, bIdx) => {
                                const bNoteKey = `${entry.id}-${bIdx}`;
                                const showBNote = Boolean(bItem.subtitle) || openNotes.has(bNoteKey);
                                return (
                                  <div key={bNoteKey} className="pkg-bundle-item-row">
                                    <div className="pkg-single-service">
                                      <div className="pkg-service-main-line">
                                        <input
                                          type="text"
                                          value={bItem.name}
                                          onChange={(e) =>
                                            updateBundleItem(set.id, entry.id, bIdx, { name: e.target.value })
                                          }
                                          placeholder="Service included in bundle"
                                          className="pkg-input-title"
                                        />
                                        <button
                                          type="button"
                                          className={`pkg-note-toggle${showBNote ? ' active' : ''}`}
                                          onClick={() => toggleNoteOpen(bNoteKey)}
                                          title={showBNote ? 'Hide note' : 'Add note'}
                                          aria-label="Toggle note"
                                        >
                                          <StickyNote size={13} aria-hidden />
                                        </button>
                                      </div>
                                      {showBNote && (
                                        <input
                                          type="text"
                                          value={bItem.subtitle || ''}
                                          onChange={(e) =>
                                            updateBundleItem(set.id, entry.id, bIdx, { subtitle: e.target.value })
                                          }
                                          placeholder="Optional subtitle..."
                                          className="pkg-input-sub"
                                        />
                                      )}
                                    </div>
                                    <div className="pkg-single-qty">
                                      <span className="pkg-mobile-col-label" aria-hidden="true">
                                        Qty
                                      </span>
                                      <input
                                        type="text"
                                        value={bItem.quantityText || ''}
                                        onChange={(e) =>
                                          updateBundleItem(set.id, entry.id, bIdx, { quantityText: e.target.value })
                                        }
                                        placeholder="1"
                                        aria-label="Bundle item quantity"
                                      />
                                    </div>
                                    <div className="pkg-entry-actions">
                                      <button
                                        type="button"
                                        className="pkg-icon-btn"
                                        onClick={() => splitOutBundleItem(set.id, entry.id, bIdx)}
                                        title="Pull out as standalone priced item"
                                        aria-label="Pull out as single item"
                                      >
                                        <ArrowUpRight size={13} aria-hidden />
                                      </button>
                                      <button
                                        type="button"
                                        className="pkg-icon-btn danger"
                                        onClick={() =>
                                          updateSetEntries(set.id, (list) =>
                                            list.map((x) =>
                                              x.id === entry.id && x.kind === 'combined'
                                                ? { ...x, items: x.items.filter((_, idx) => idx !== bIdx) }
                                                : x
                                            )
                                          )
                                        }
                                        title="Remove from bundle"
                                        aria-label="Remove from bundle"
                                      >
                                        <Trash2 size={13} aria-hidden />
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                              <button
                                type="button"
                                className="pkg-bundle-add-btn"
                                onClick={() =>
                                  updateSetEntries(set.id, (list) =>
                                    list.map((x) =>
                                      x.id === entry.id && x.kind === 'combined'
                                        ? { ...x, items: [...x.items, { name: '', quantityText: '1' }] }
                                        : x
                                    )
                                  )
                                }
                              >
                                <Plus size={13} aria-hidden /> Add item to "{entry.label || 'bundle'}"
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="pkg-set-footer">
                      <div className="pkg-set-footer-left">
                        <button type="button" className="secondary-btn pkg-sm-btn" onClick={() => addSingleEntry(set.id)}>
                          <Plus size={14} aria-hidden /> Single Item
                        </button>
                        <button
                          type="button"
                          className="secondary-btn pkg-sm-btn"
                          onClick={() => addCombinedBundle(set.id, set.title)}
                        >
                          <Link2 size={14} aria-hidden /> Combined Group
                        </button>
                        <button
                          type="button"
                          className="outline-btn pkg-sm-btn"
                          onClick={() => {
                            setCatalogTargetSetId(set.id);
                            setCatalogModalOpen(true);
                          }}
                        >
                          <LayoutTemplate size={14} aria-hidden /> From Catalog
                        </button>
                      </div>

                      <div className="pkg-set-footer-right">
                        <div className="pkg-set-subtotal">
                          <span>{set.title || 'Set'} Subtotal:</span>
                          <strong>{INR.format(setTotal)}</strong>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Grand Total Summary Card */}
          <div className="pkg-summary-card">
            <div className="pkg-summary-breakdown">
              {setTotals.map((st, idx) => (
                <div key={st.id} className="pkg-summary-line">
                  <span>
                    {idx + 1}. {st.title}
                  </span>
                  <span>{INR.format(st.subtotal)}</span>
                </div>
              ))}
              {outputDocType === 'invoice' && (
                <div className="pkg-summary-tax-row">
                  <label className="pkg-tax-label">
                    <span>
                      <Percent size={13} aria-hidden /> Tax Rate (%)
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
                        onChangeTaxRate(raw === '' ? 0 : Math.max(0, Number(raw) / 100));
                      }}
                    />
                  </label>
                  {effectiveTax > 0 && <span>{INR.format(effectiveTax)}</span>}
                </div>
              )}
              <label className="pkg-custom-total-toggle">
                <input
                  type="checkbox"
                  checked={useCustomTotal}
                  onChange={(e) => onChangeUseCustomTotal(e.target.checked)}
                />
                <span>Use Custom Grand Total</span>
              </label>
              {useCustomTotal && (
                <div className="pkg-custom-total-input">
                  <span>Custom Total (₹):</span>
                  <input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step="0.01"
                    value={customTotal ?? ''}
                    onChange={(e) =>
                      onChangeCustomTotal(e.target.value === '' ? undefined : Number(e.target.value))
                    }
                    placeholder="0"
                  />
                </div>
              )}
            </div>

            <div className="pkg-grand-total-bar">
              <div className="pkg-grand-total-left">
                <span>
                  Grand Total ({packageTier === 'elite' ? 'Elite' : 'Premium'}{' '}
                  {outputDocType === 'invoice' ? 'Invoice' : 'Quotation'})
                </span>
                <span className="pkg-qr-pill">
                  <QrCode size={13} aria-hidden /> WhatsApp QR included on PDF
                </span>
              </div>
              <strong>{INR.format(grandTotal)}</strong>
            </div>
          </div>
        </section>
      )}

      {outputDocType === 'receipt' && (
        <div className="pkg-receipt-qr-note">
          <QrCode size={16} aria-hidden />
          <span>
            Receipt PDF will use the{' '}
            <strong>{packageTier === 'elite' ? 'Elite (Maroon & Gold)' : 'Premium (Rose & Blush)'}</strong>{' '}
            framed layout with an interactive WhatsApp QR code.
          </span>
        </div>
      )}

      <PackageCatalogModal
        open={catalogModalOpen}
        targetSetTitle={targetSetTitle}
        onClose={() => {
          setCatalogModalOpen(false);
          setCatalogTargetSetId(null);
        }}
        onAddItems={handleCatalogAdd}
      />
    </div>
  );
}
