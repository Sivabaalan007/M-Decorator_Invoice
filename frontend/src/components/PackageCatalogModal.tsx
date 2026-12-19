import React, { useEffect, useMemo, useState } from 'react';
import { Check, Plus, Search, X } from 'lucide-react';
import type { PackageSetItem } from '@m-decorator/shared';
import { DECORATOR_ITEMS, type RawItem } from './decoratorData';

interface PackageCatalogModalProps {
  open: boolean;
  targetSetTitle?: string;
  onClose: () => void;
  onAddItems: (groupedByCat: Array<{ category: string; items: PackageSetItem[] }>) => void;
}

const MEENAKSHI_OVERRIDES: Record<string, string> = {
  'Perumal Thayar Statue': 'Meenakshi Thirukalyanam Statue',
  'Perumal Thayar Garland': 'Meenakshi Thirukalyanam Garland',
  'Perumal Thayar Theme Decoration': 'Meenakshi Thirukalyanam Theme Decoration',
};

function formatCatalogItem(raw: RawItem, weddingVariant: 'perumal' | 'meenakshi'): { key: string; category: string; item: PackageSetItem } {
  let name = raw.name;
  if (raw.category === 'Wedding' && weddingVariant === 'meenakshi' && MEENAKSHI_OVERRIDES[name]) {
    name = MEENAKSHI_OVERRIDES[name];
  }
  const parts: string[] = [name];
  if (raw.dimensions) parts.push(`(${raw.dimensions})`);
  if (raw.type) parts.push(`— ${raw.type}`);
  return {
    key: `${raw.category}::${name}::${raw.dimensions || ''}::${raw.type || ''}`,
    category: raw.category,
    item: {
      name: parts.join(' '),
      quantityText: raw.quantity || '1',
      amount: 0,
    },
  };
}

export default function PackageCatalogModal({
  open,
  targetSetTitle,
  onClose,
  onAddItems,
}: PackageCatalogModalProps) {
  const [query, setQuery] = useState('');
  const [activeCat, setActiveCat] = useState<string>('All');
  const [weddingVariant, setWeddingVariant] = useState<'perumal' | 'meenakshi'>('perumal');
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  const catalogEntries = useMemo(
    () => DECORATOR_ITEMS.map((raw) => formatCatalogItem(raw, weddingVariant)),
    [weddingVariant]
  );

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(catalogEntries.map((e) => e.category)))],
    [catalogEntries]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return catalogEntries.filter((entry) => {
      if (activeCat !== 'All' && entry.category !== activeCat) return false;
      if (!q) return true;
      return (
        entry.item.name.toLowerCase().includes(q) ||
        entry.category.toLowerCase().includes(q)
      );
    });
  }, [catalogEntries, activeCat, query]);

  if (!open) return null;

  const toggleKey = (key: string) => {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const selectVisible = () => {
    const allVis = filtered.length > 0 && filtered.every((e) => selectedKeys.has(e.key));
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (allVis) filtered.forEach((e) => next.delete(e.key));
      else filtered.forEach((e) => next.add(e.key));
      return next;
    });
  };

  const handleConfirm = () => {
    const byCat = new Map<string, PackageSetItem[]>();
    for (const entry of catalogEntries) {
      if (!selectedKeys.has(entry.key)) continue;
      if (!byCat.has(entry.category)) byCat.set(entry.category, []);
      byCat.get(entry.category)!.push({ ...entry.item });
    }
    const grouped = Array.from(byCat.entries()).map(([category, items]) => ({ category, items }));
    if (grouped.length > 0) {
      onAddItems(grouped);
    }
    setSelectedKeys(new Set());
    setQuery('');
    onClose();
  };

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="M Decorator Catalog Picker"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-dialog pkg-catalog-modal">
        <div className="pkg-catalog-head">
          <div>
            <h3>M Decorator Template Catalog</h3>
            <p className="pkg-catalog-sub">
              {targetSetTitle
                ? `Pick services to add into "${targetSetTitle}"`
                : 'Pick services to add as categorized sets (you can price each item or set a combined price)'}
            </p>
          </div>
          <button type="button" className="pkg-icon-btn" onClick={onClose} aria-label="Close catalog">
            <X size={18} aria-hidden />
          </button>
        </div>

        <div className="pkg-catalog-controls">
          <div className="pkg-search-wrap">
            <Search size={15} aria-hidden className="pkg-search-icon" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search items (e.g. Backdrop, Mandapam, Maalai...)"
              className="pkg-search-input"
            />
          </div>
          <div className="pkg-cat-pills" role="tablist" aria-label="Filter catalog category">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={activeCat === cat}
                className={`pkg-cat-pill${activeCat === cat ? ' active' : ''}`}
                onClick={() => setActiveCat(cat)}
              >
                {cat}
              </button>
            ))}
          </div>
          {(activeCat === 'All' || activeCat === 'Wedding') && (
            <div className="pkg-wedding-switch">
              <span>Wedding Theme:</span>
              <button
                type="button"
                className={`pkg-cat-pill${weddingVariant === 'perumal' ? ' active' : ''}`}
                onClick={() => setWeddingVariant('perumal')}
              >
                Perumal Thayar
              </button>
              <button
                type="button"
                className={`pkg-cat-pill${weddingVariant === 'meenakshi' ? ' active' : ''}`}
                onClick={() => setWeddingVariant('meenakshi')}
              >
                Meenakshi Thirukalyanam
              </button>
            </div>
          )}
        </div>

        <div className="pkg-catalog-list">
          {filtered.length === 0 ? (
            <div className="pkg-catalog-empty">No matching items found.</div>
          ) : (
            filtered.map((entry) => {
              const checked = selectedKeys.has(entry.key);
              return (
                <label key={entry.key} className={`pkg-catalog-row${checked ? ' selected' : ''}`}>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleKey(entry.key)}
                    className="pkg-catalog-checkbox"
                  />
                  <span className="pkg-catalog-item-name">{entry.item.name}</span>
                  <span className="pkg-catalog-item-meta">
                    <span className="pkg-catalog-cat-tag">{entry.category}</span>
                    {entry.item.quantityText && entry.item.quantityText !== '1' && (
                      <span className="pkg-catalog-qty-tag">Qty: {entry.item.quantityText}</span>
                    )}
                  </span>
                </label>
              );
            })
          )}
        </div>

        <div className="pkg-catalog-foot">
          <button type="button" className="secondary-btn" onClick={selectVisible}>
            <Check size={15} aria-hidden /> Toggle Visible ({filtered.length})
          </button>
          <div className="pkg-catalog-foot-right">
            <button type="button" className="outline-btn" onClick={onClose}>
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={selectedKeys.size === 0}
            >
              <Plus size={16} aria-hidden /> Add {selectedKeys.size} Item{selectedKeys.size === 1 ? '' : 's'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
