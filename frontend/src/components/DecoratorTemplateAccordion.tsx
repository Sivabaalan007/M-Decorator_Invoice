import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronDown,
  Edit3,
  FileCheck2,
  FileText,
  FileUp,
  GripVertical,
  LayoutTemplate,
  Plus,
  RefreshCw,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import AddCategoryModal from './AddCategoryModal';
import ConfirmDialog from './ConfirmDialog';
import { useVirtualizer } from '@tanstack/react-virtual';
import * as Accordion from '@radix-ui/react-accordion';
import { DECORATOR_ITEMS } from './decoratorData';
import { DndContext, DragEndEvent, PointerSensor, KeyboardSensor, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy, useSortable, arrayMove } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useFormContext } from 'react-hook-form';
import { FieldArrayContext } from '../App.tsx';

// Row data for editing within a category
type TableRow = {
  id: string;
  category: string;
  name: string;
  dimensions?: string;
  type?: string;
  quantity?: string;
  unitPrice?: string;
  origin?: 'pdf' | 'edited' | 'added';
};

type EditableCellProps = {
  value: string;
  rowId: string;
  field: keyof Pick<TableRow, 'name' | 'dimensions' | 'type' | 'quantity' | 'unitPrice'>;
  placeholder?: string;
  type?: string;
  isEditing: boolean;
  setEditingCell: (cell: { rowId: string; field: string } | null) => void;
  updateCellValue: (rowId: string, field: string, value: string) => void;
};

const EditableCell = React.memo(function EditableCell({
  value,
  rowId,
  field,
  placeholder = '',
  type = 'text',
  isEditing,
  setEditingCell,
  updateCellValue,
}: EditableCellProps) {
  if (isEditing) {
    if (type === 'text') {
      return (
        <textarea
          lang="en-IN"
          spellCheck={true}
          autoCorrect="on"
          autoCapitalize="sentences"
          value={value}
          onChange={(e) => {
            e.target.style.height = 'auto';
            e.target.style.height = `${e.target.scrollHeight}px`;
            updateCellValue(rowId, field, e.target.value);
          }}
          onBlur={() => setEditingCell(null)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              setEditingCell(null);
            }
            if (e.key === 'Escape') setEditingCell(null);
          }}
          className="editable-input"
          placeholder={placeholder}
          autoFocus
          rows={1}
          style={{ overflow: 'hidden', resize: 'none', width: '100%', boxSizing: 'border-box' }}
          ref={(e) => {
            if (e) {
              e.style.height = 'auto';
              e.style.height = `${e.scrollHeight}px`;
            }
          }}
        />
      );
    }
    return (
      <input
        type={type}
        value={value}
        onChange={(e) => updateCellValue(rowId, field, e.target.value)}
        onBlur={() => setEditingCell(null)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === 'Escape') setEditingCell(null);
        }}
        className="editable-input"
        placeholder={placeholder}
        autoFocus
      />
    );
  }
  const display = value || placeholder;
  return (
    <button
      type="button"
      className="editable-cell"
      title={value || 'Click to edit'}
      onClick={() => setEditingCell({ rowId, field })}
    >
      {display}
    </button>
  );
});

type VirtualRowProps = {
  row: TableRow;
  vi: any;
  rowVirtualizer: any;
  isSelected: boolean;
  isDeleting: boolean;
  isQuote: boolean;
  onToggleRow: (id: string) => () => void;
  onDeleteRow: (id: string) => () => void;
  editingCell: { rowId: string; field: string } | null;
  setEditingCell: (cell: { rowId: string; field: string } | null) => void;
  updateCellValue: (rowId: string, field: string, value: string) => void;
};

const VirtualRow = React.memo(
  function VirtualRow({
    row,
    vi,
    rowVirtualizer,
    isSelected,
    isDeleting,
    isQuote,
    onToggleRow,
    onDeleteRow,
    editingCell,
    setEditingCell,
    updateCellValue,
  }: VirtualRowProps) {
    return (
      <div
        ref={rowVirtualizer.measureElement}
        data-index={vi.index}
        data-row-id={row.id}
        className={`virtual-row ${isSelected ? 'selected' : ''}${isDeleting ? ' deleting' : ''}${isQuote ? ' is-quote' : ''}`}
        style={{
          '--grid-columns': isQuote
            ? '40px minmax(200px, 1fr) 110px 130px 76px 164px'
            : '40px minmax(200px, 1fr) 100px 120px 72px 96px 110px 164px',
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          transform: `translateY(${vi.start}px)`,
        } as React.CSSProperties}
      >
        <div className="cell checkbox">
          <div className="row-check">
            <input
              type="checkbox"
              className="compact-checkbox"
              checked={isSelected}
              onChange={onToggleRow(row.id)}
              aria-label={`Select ${row.name || 'item'}`}
            />
          </div>
        </div>
        <div className="cell cell-item" data-label="Item">
          <div className="item-cell-wrap">
            <EditableCell
              value={row.name || ''}
              rowId={row.id}
              field={'name'}
              placeholder="Item name"
              isEditing={editingCell?.rowId === row.id && editingCell?.field === 'name'}
              setEditingCell={setEditingCell}
              updateCellValue={updateCellValue}
            />
            {row.origin === 'edited' && <span className="row-origin-badge edited">Edited</span>}
            {row.origin === 'added' && <span className="row-origin-badge added">Added</span>}
          </div>
        </div>
        <div className="cell cell-size" data-label="Size">
          <EditableCell
            value={row.dimensions || ''}
            rowId={row.id}
            field={'dimensions'}
            placeholder="--"
            isEditing={editingCell?.rowId === row.id && editingCell?.field === 'dimensions'}
            setEditingCell={setEditingCell}
            updateCellValue={updateCellValue}
          />
        </div>
        <div className="cell cell-type" data-label="Type">
          <EditableCell
            value={row.type || ''}
            rowId={row.id}
            field={'type'}
            placeholder="--"
            isEditing={editingCell?.rowId === row.id && editingCell?.field === 'type'}
            setEditingCell={setEditingCell}
            updateCellValue={updateCellValue}
          />
        </div>
        <div className="cell cell-qty" data-label="Qty">
          <EditableCell
            value={row.quantity || ''}
            rowId={row.id}
            field={'quantity'}
            placeholder="1"
            type="number"
            isEditing={editingCell?.rowId === row.id && editingCell?.field === 'quantity'}
            setEditingCell={setEditingCell}
            updateCellValue={updateCellValue}
          />
        </div>
        <div className="cell cell-price" data-label="Price" style={isQuote ? { display: 'none' } : undefined}>
          <EditableCell
            value={row.unitPrice || ''}
            rowId={row.id}
            field={'unitPrice'}
            placeholder="0"
            type="number"
            isEditing={editingCell?.rowId === row.id && editingCell?.field === 'unitPrice'}
            setEditingCell={setEditingCell}
            updateCellValue={updateCellValue}
          />
        </div>
        <div
          className="cell cell-amount"
          data-label="Amount"
          style={isQuote ? { display: 'none' } : { fontWeight: '600' }}
        >
          {((parseInt(row.quantity || '1', 10) || 0) * (parseFloat(row.unitPrice || '0') || 0)).toLocaleString(
            'en-IN',
            { style: 'currency', currency: 'INR' }
          )}
        </div>
        <div className="cell row-actions">
          <button
            type="button"
            className="item-btn"
            onClick={() => setEditingCell({ rowId: row.id, field: 'name' })}
            title="Edit item"
            aria-label="Edit item"
          >
            <Edit3 size={14} aria-hidden /> <span>Edit</span>
          </button>
          <button
            type="button"
            className="item-btn danger"
            onClick={onDeleteRow(row.id)}
            title="Delete item"
            aria-label="Delete item"
          >
            <Trash2 size={14} aria-hidden /> <span>Delete</span>
          </button>
        </div>
      </div>
    );
  },
  (prev, next) => {
    return (
      prev.row === next.row &&
      prev.vi.start === next.vi.start &&
      prev.isSelected === next.isSelected &&
      prev.isDeleting === next.isDeleting &&
      prev.isQuote === next.isQuote &&
      (prev.editingCell?.rowId === prev.row.id) === (next.editingCell?.rowId === next.row.id) &&
      (prev.editingCell?.rowId === prev.row.id ? prev.editingCell?.field === next.editingCell?.field : true)
    );
  }
);

type VirtualizedBodyProps = {
  rows: TableRow[];
  isRowSelected: (id: string) => boolean;
  onToggleRow: (id: string) => () => void;
  onDeleteRow: (id: string) => () => void;
  editingCell: { rowId: string; field: string } | null;
  setEditingCell: (cell: { rowId: string; field: string } | null) => void;
  updateCellValue: (rowId: string, field: string, value: string) => void;
  deletingRows: Set<string>;
  isQuote?: boolean;
  scrollToRowId?: string | null;
  onScrolledToRow?: () => void;
};

function VirtualizedBody({
  rows,
  isRowSelected,
  onToggleRow,
  onDeleteRow,
  editingCell,
  setEditingCell,
  updateCellValue,
  deletingRows,
  isQuote,
  scrollToRowId,
  onScrolledToRow,
}: VirtualizedBodyProps) {
  const anchorRef = useRef<HTMLDivElement | null>(null);

  const rowVirtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => (anchorRef.current?.closest('.category-table-container') as HTMLElement | null) ?? null,
    estimateSize: () => (typeof window !== 'undefined' && window.innerWidth <= 760 ? 184 : 48),
    overscan: 8,
  });

  useEffect(() => {
    const onResize = () => rowVirtualizer.measure();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [rowVirtualizer]);

  useEffect(() => {
    if (!scrollToRowId) return;
    const idx = rows.findIndex((r) => r.id === scrollToRowId);
    if (idx === -1) return;
    rowVirtualizer.scrollToIndex(idx, { align: 'end' });
    let raf = 0;
    let attempts = 0;
    const tryScrollAndFocus = () => {
      const candidates = anchorRef.current?.querySelectorAll<HTMLElement>('[data-row-id]');
      const rowEl = candidates ? Array.from(candidates).find((el) => el.dataset.rowId === scrollToRowId) : undefined;
      if (rowEl) {
        rowEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        const inputEl = rowEl.querySelector<HTMLElement>('textarea, input.editable-input');
        inputEl?.focus({ preventScroll: true });
        onScrolledToRow?.();
      } else if (++attempts < 6) {
        raf = requestAnimationFrame(tryScrollAndFocus);
      } else {
        onScrolledToRow?.();
      }
    };
    raf = requestAnimationFrame(tryScrollAndFocus);
    return () => cancelAnimationFrame(raf);
  }, [scrollToRowId, rows, rowVirtualizer, onScrolledToRow]);

  const virtualItems = rowVirtualizer.getVirtualItems();
  const totalSize = rowVirtualizer.getTotalSize();

  return (
    <div ref={anchorRef} className="virtual-table-body" style={{ position: 'relative', height: totalSize }}>
      {virtualItems.map((vi) => {
        const row = rows[vi.index];
        return (
          <VirtualRow
            key={row.id}
            row={row}
            vi={vi}
            rowVirtualizer={rowVirtualizer}
            isSelected={isRowSelected(row.id)}
            isDeleting={deletingRows.has(row.id)}
            isQuote={!!isQuote}
            onToggleRow={onToggleRow}
            onDeleteRow={onDeleteRow}
            editingCell={editingCell}
            setEditingCell={setEditingCell}
            updateCellValue={updateCellValue}
          />
        );
      })}
    </div>
  );
}

function DragSortable({
  id,
  children,
}: {
  id: string;
  children: (args: { attributes: any; listeners: any; setNodeRef: any; style: React.CSSProperties }) => React.ReactNode;
}) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id });
  const style: React.CSSProperties = { transform: CSS.Transform.toString(transform), transition };
  return <>{children({ attributes, listeners, setNodeRef, style })}</>;
}

type DecoratorTemplateAccordionProps = {
  showSnack?: (message: string, variant?: 'success' | 'error' | 'info' | 'warning') => void;
  onApplyComplete?: () => void;
};

type TemplateSnapshot = {
  tableData: TableRow[];
  categories: string[];
  expandedCategories: Set<string>;
  selectedRows: Set<string>;
};

type UploadedSnapshot = TemplateSnapshot & {
  fileName: string;
  docType: 'quote' | 'invoice';
};

export default function DecoratorTemplateAccordion({
  showSnack,
  onApplyComplete,
}: DecoratorTemplateAccordionProps = {}) {
  const { getValues, watch } = useFormContext();
  const docType = watch('docType');
  const isQuote = docType === 'quote';
  const fieldArray = useContext(FieldArrayContext);
  if (!fieldArray) {
    throw new Error('DecoratorTemplateAccordion must be used within FieldArrayContext.Provider');
  }
  const { append, replace } = fieldArray;

  const BASE_WEDDING_ITEMS: TableRow[] = [
    { id: 'Wedding-0', category: 'Wedding', name: 'Entrance Flower Decoration (10ft) [Original]' },
    { id: 'Wedding-1', category: 'Wedding', name: 'Hanging Flower Decoration' },
    { id: 'Wedding-2', category: 'Wedding', name: 'Muhurtham Mandapam' },
    { id: 'Wedding-3', category: 'Wedding', name: 'Muhurtham Mandapam Pillars' },
    { id: 'Wedding-4', category: 'Wedding', name: 'Main Entrance Hanging Decoration [Original]' },
    { id: 'Wedding-5', category: 'Wedding', name: 'Center Hanging Lotus Props' },
    { id: 'Wedding-6', category: 'Wedding', name: 'Center Hanging Parrot Props' },
    { id: 'Wedding-7', category: 'Wedding', name: 'Muhurtham Mandapam Flower Decoration' },
    { id: 'Wedding-8', category: 'Wedding', name: 'Wedding Hanging Flower Decoration' },
    { id: 'Wedding-9', category: 'Wedding', name: 'Lotus Props' },
    { id: 'Wedding-10', category: 'Wedding', name: 'Welcome Table Flowers' },
    { id: 'Wedding-14', category: 'Wedding', name: 'Welcome Entry Flowers' },
    { id: 'Wedding-15', category: 'Wedding', name: 'Muhurtham Maalai', quantity: '2' },
    { id: 'Wedding-16', category: 'Wedding', name: 'Maatru Maalai', quantity: '4' },
    { id: 'Wedding-17', category: 'Wedding', name: 'Sambandhi Maalai', quantity: '4' },
    { id: 'Wedding-18', category: 'Wedding', name: 'Thozhan Mappillai Maalai', quantity: '1' },
    { id: 'Wedding-19', category: 'Wedding', name: '50 Mozham Flowers' },
    { id: 'Wedding-20', category: 'Wedding', name: 'Bride Veni', quantity: '3' },
    { id: 'Wedding-21', category: 'Wedding', name: 'Kai Sendu', quantity: '2' },
    { id: 'Wedding-22', category: 'Wedding', name: 'Pooja Flowers' },
    { id: 'Wedding-23', category: 'Wedding', name: 'Vinayagar Garland' },
  ];

  // deity-specific overrides
  const PERUMAL_SPECIFIC: TableRow[] = [
    { id: 'Wedding-11', category: 'Wedding', name: 'Perumal Thayar Statue' },
    { id: 'Wedding-12', category: 'Wedding', name: 'Perumal Thayar Garland' },
    { id: 'Wedding-13', category: 'Wedding', name: 'Perumal Thayar Theme Decoration' },
  ];

  const MEENAKSHI_SPECIFIC: TableRow[] = [
    { id: 'Wedding-11', category: 'Wedding', name: 'Meenakshi Thirukalyanam Statue' },
    { id: 'Wedding-12', category: 'Wedding', name: 'Meenakshi Thirukalyanam Garland' },
    { id: 'Wedding-13', category: 'Wedding', name: 'Meenakshi Thirukalyanam Theme Decoration' },
  ];

  // final arrays
  const PERUMAL_ITEMS: TableRow[] = [...BASE_WEDDING_ITEMS, ...PERUMAL_SPECIFIC];
  const MEENAKSHI_ITEMS: TableRow[] = [...BASE_WEDDING_ITEMS, ...MEENAKSHI_SPECIFIC];

  // Wedding mode label
  const [weddingMode, setWeddingMode] = useState<'Perumal Thayar' | 'Meenakshi Thirukalyanam'>('Perumal Thayar');
  // Build initial table rows from raw items
  const initialRows: TableRow[] = useMemo(() => {
    return (DECORATOR_ITEMS || []).map((it, i) => ({
      id: `${it.category}-${i}`,
      category: it.category,
      name: it.name,
      dimensions: it.dimensions || '',
      type: it.type || '',
      quantity: it.quantity || '',
      unitPrice: (it as any).unitPrice || '',
    }));
  }, []);

  // State: rows, categories (ordered), expanded categories, selection and editing
  const [tableData, setTableData] = useState<TableRow[]>(initialRows);
  const [categories, setCategories] = useState<string[]>(() => {
    return Array.from(new Set(initialRows.map((r) => r.category).filter(Boolean)));
  });
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set(categories));
  const [selectedRows, setSelectedRows] = useState<Set<string>>(new Set());
  const [editingCell, setEditingCell] = useState<{ rowId: string; field: string } | null>(null);
  const [showTemplate, setShowTemplate] = useState<boolean>(false);
  const [showAddCategory, setShowAddCategory] = useState(false);
  const [suggestedName, setSuggestedName] = useState('Category');
  const [confirmState, setConfirmState] = useState<{ open: boolean; category?: string; count?: number }>({
    open: false,
  });
  const [editingCategory, setEditingCategory] = useState<string | null>(null);
  const [categoryDraft, setCategoryDraft] = useState('');
  const [deletingRows, setDeletingRows] = useState<Set<string>>(new Set());
  const [pendingScrollRowId, setPendingScrollRowId] = useState<string | null>(null);
  const clearPendingScrollRow = useCallback(() => setPendingScrollRowId(null), []);
  const [templateMode, setTemplateMode] = useState<'catalog' | 'upload'>('catalog');
  const [uploadedFileName, setUploadedFileName] = useState<string>('');
  const [uploadedDocType, setUploadedDocType] = useState<'quote' | 'invoice'>('quote');
  const [uploadParsing, setUploadParsing] = useState<boolean>(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const catalogSnapshotRef = useRef<TemplateSnapshot | null>(null);
  const uploadSnapshotRef = useRef<UploadedSnapshot | null>(null);

  const watchedFormItems = watch('items') as Array<{ description?: string; unitPrice?: number | string | null }> | undefined;
  const hasExistingFormItems = useMemo(() => {
    if (!Array.isArray(watchedFormItems) || watchedFormItems.length === 0) return false;
    return watchedFormItems.some(
      (it) => (it?.description || '').trim() !== '' || (Number(it?.unitPrice) || 0) > 0
    );
  }, [watchedFormItems]);

  const openCatalogTemplate = () => {
    setUploadError(null);
    if (templateMode === 'upload') {
      uploadSnapshotRef.current = {
        fileName: uploadedFileName,
        docType: uploadedDocType,
        tableData,
        categories,
        expandedCategories: new Set(expandedCategories),
        selectedRows: new Set(selectedRows),
      };
      if (catalogSnapshotRef.current) {
        setTableData(catalogSnapshotRef.current.tableData);
        setCategories(catalogSnapshotRef.current.categories);
        setExpandedCategories(new Set(catalogSnapshotRef.current.expandedCategories));
        setSelectedRows(new Set(catalogSnapshotRef.current.selectedRows));
      } else {
        const initCats = Array.from(new Set(initialRows.map((r) => r.category).filter(Boolean)));
        setTableData(initialRows);
        setCategories(initCats);
        setExpandedCategories(new Set(initCats));
        setSelectedRows(new Set());
      }
      setTemplateMode('catalog');
    }
    setShowTemplate(true);
  };

  const triggerUploadPicker = () => {
    setUploadError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const reopenUploadedTemplate = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (!uploadSnapshotRef.current) return;
    setUploadError(null);
    if (templateMode === 'catalog') {
      catalogSnapshotRef.current = {
        tableData,
        categories,
        expandedCategories: new Set(expandedCategories),
        selectedRows: new Set(selectedRows),
      };
    }
    setTableData(uploadSnapshotRef.current.tableData);
    setCategories(uploadSnapshotRef.current.categories);
    setExpandedCategories(new Set(uploadSnapshotRef.current.expandedCategories));
    setSelectedRows(new Set(uploadSnapshotRef.current.selectedRows));
    setUploadedFileName(uploadSnapshotRef.current.fileName);
    setUploadedDocType(uploadSnapshotRef.current.docType);
    setTemplateMode('upload');
    setShowTemplate(true);
  };

  const processUploadedFile = async (file: File) => {
    setUploadParsing(true);
    setUploadError(null);
    try {
      const { parseMDecoratorPdf } = await import('../utils/mDecoratorPdfParser');
      const parsed = await parseMDecoratorPdf(file);
      if (templateMode === 'catalog') {
        catalogSnapshotRef.current = {
          tableData,
          categories,
          expandedCategories: new Set(expandedCategories),
          selectedRows: new Set(selectedRows),
        };
      }
      const nextRows: TableRow[] = parsed.rows.map((r) => ({
        id: r.id,
        category: r.category,
        name: r.name,
        dimensions: r.dimensions,
        type: r.type,
        quantity: r.quantity,
        unitPrice: r.unitPrice,
        origin: 'pdf',
      }));
      const nextCategories = parsed.categories;
      const nextExpanded = new Set(nextCategories);
      const nextSelected = new Set(nextRows.map((r) => r.id));

      uploadSnapshotRef.current = {
        fileName: parsed.fileName,
        docType: parsed.docType,
        tableData: nextRows,
        categories: nextCategories,
        expandedCategories: new Set(nextExpanded),
        selectedRows: new Set(nextSelected),
      };

      setTableData(nextRows);
      setCategories(nextCategories);
      setExpandedCategories(nextExpanded);
      setSelectedRows(nextSelected);
      setUploadedFileName(parsed.fileName);
      setUploadedDocType(parsed.docType);
      setTemplateMode('upload');
      setShowTemplate(true);
      showSnack?.(`Loaded ${nextRows.length} item(s) from ${parsed.fileName}.`, 'success');
    } catch (err: any) {
      const message = err?.message || 'Only M Decorator PDF files are accepted.';
      setUploadError(message);
      showSnack?.(message, 'error');
    } finally {
      setUploadParsing(false);
    }
  };

  const handleUploadFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await processUploadedFile(file);
  };

  const handleDropZoneDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!uploadParsing) setIsDragOver(true);
  };

  const handleDropZoneDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  };

  const handleDropZoneDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    if (uploadParsing) return;
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    await processUploadedFile(file);
  };

  // dnd-kit sensors
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { delay: 120, tolerance: 5 } }),
    useSensor(KeyboardSensor)
  );

  const grouped = useMemo(() => {
    const map = new Map<string, TableRow[]>();
    categories.forEach((c) => map.set(c, []));
    tableData.forEach((r) => {
      if (!map.has(r.category)) map.set(r.category, []);
      map.get(r.category)!.push(r);
    });
    return map;
  }, [tableData, categories]);

  // Selection helpers
  const toggleRow = (id: string) =>
    setSelectedRows((prev) => {
      const n = new Set(prev);
      if (n.has(id)) {
        n.delete(id);
      } else {
        n.add(id);
      }
      return n;
    });
  const isAllSelected = selectedRows.size === tableData.length && tableData.length > 0;
  const toggleAll = () => setSelectedRows(isAllSelected ? new Set() : new Set(tableData.map((r) => r.id)));
  const toggleCategorySelection = (category: string) => {
    const rows = grouped.get(category) || [];
    const ids = rows.map((r) => r.id);
    const allSel = ids.every((id) => selectedRows.has(id));
    setSelectedRows((prev) => {
      const n = new Set(prev);
      if (allSel) ids.forEach((id) => n.delete(id));
      else ids.forEach((id) => n.add(id));
      return n;
    });
  };

  const getRowToggle = (id: string) => () => toggleRow(id);
  const getRowDelete = (id: string) => () => deleteRow(id);

  // Editing helpers
  const updateCellValue = useCallback((rowId: string, field: string, value: string) => {
    setTableData((prev) =>
      prev.map((r) => {
        if (r.id !== rowId) return r;
        const nextOrigin = r.origin === 'pdf' ? 'edited' : r.origin;
        return { ...r, [field]: value, origin: nextOrigin };
      })
    );
  }, []);
  const addItemToCategory = (category: string) => {
    const newId = `${category}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const newRow: TableRow = {
      id: newId,
      category,
      name: '',
      dimensions: '',
      type: '',
      quantity: '1',
      unitPrice: '0',
      origin: templateMode === 'upload' ? 'added' : undefined,
    };
    setTableData((prev) => [...prev, newRow]);
    setExpandedCategories((prev) => new Set([...prev, category]));
    if (templateMode === 'upload') {
      setSelectedRows((prev) => new Set([...prev, newId]));
    }
    setEditingCell({ rowId: newId, field: 'name' });
    setPendingScrollRowId(newId);
  };
  const deleteRow = (rowId: string) => {
    setDeletingRows((prev) => new Set(prev).add(rowId));
    setEditingCell((prev) => (prev?.rowId === rowId ? null : prev));
    setTimeout(() => {
      setTableData((prev) => prev.filter((r) => r.id !== rowId));
      setSelectedRows((prev) => {
        const n = new Set(prev);
        n.delete(rowId);
        return n;
      });
      setDeletingRows((prev) => {
        const n = new Set(prev);
        n.delete(rowId);
        return n;
      });
    }, 250); // Matches CSS transition duration
  };

  // Category operations
  const openAddCategory = () => {
    const defaults = ['Entrance', 'Reception', 'Wedding', 'Category'];
    const base = defaults.find((d) => !categories.some((c) => c.toLowerCase() === d.toLowerCase())) || 'Category';
    let suggestion = base;
    let idx = 2;
    while (categories.includes(suggestion)) suggestion = `${base} ${idx++}`;
    setSuggestedName(suggestion);
    setShowAddCategory(true);
  };
  const commitAddCategory = (name: string) => {
    if (!name.trim()) return; // Prevent adding empty categories
    setCategories((prev) => [...prev, name]);
    setExpandedCategories((prev) => new Set([...prev, name]));
    setShowAddCategory(false);
  };
  const beginRenameCategory = (category: string) => {
    setEditingCategory(category);
    setCategoryDraft(category);
  };
  const cancelRenameCategory = () => {
    setEditingCategory(null);
    setCategoryDraft('');
  };
  const commitRenameCategory = (category: string) => {
    const nextName = categoryDraft.trim();
    if (!nextName || nextName === category) {
      cancelRenameCategory();
      return;
    }
    if (categories.some((c) => c !== category && c.toLowerCase() === nextName.toLowerCase())) {
      return;
    }
    setCategories((prev) => prev.map((c) => (c === category ? nextName : c)));
    setTableData((prev) => prev.map((row) => (row.category === category ? { ...row, category: nextName } : row)));
    setExpandedCategories((prev) => {
      const next = new Set(Array.from(prev).map((c) => (c === category ? nextName : c)));
      next.add(nextName);
      return next;
    });
    setEditingCategory(null);
    setCategoryDraft('');
  };
  const setWeddingVariant = (category: string, mode: 'Perumal Thayar' | 'Meenakshi Thirukalyanam') => {
    setWeddingMode(mode);
    const source = mode === 'Perumal Thayar' ? PERUMAL_ITEMS : MEENAKSHI_ITEMS;
    const scopedItems = source.map((row) => ({ ...row, category }));
    setTableData((prev) => {
      const others = prev.filter((r) => r.category !== category);
      return [...others, ...scopedItems];
    });
  };
  const performDeleteCategory = (category: string) => {
    const rows = tableData.filter((r) => r.category === category);
    const ids = new Set(rows.map((r) => r.id));
    setTableData((prev) => prev.filter((r) => r.category !== category));
    setCategories((prev) => prev.filter((c) => c !== category));
    setSelectedRows((prev) => {
      const n = new Set(prev);
      ids.forEach((id) => n.delete(id));
      return n;
    });
    setExpandedCategories((prev) => {
      const n = new Set(prev);
      n.delete(category);
      return n;
    });
  };
  const deleteCategory = (category: string) => {
    const rows = tableData.filter((r) => r.category === category);
    if (rows.length) {
      setConfirmState({ open: true, category, count: rows.length });
      return;
    }
    performDeleteCategory(category);
  };

  // Drag end to reorder categories
  const onDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    setCategories((prev) => {
      const oldIndex = prev.indexOf(String(active.id));
      const newIndex = prev.indexOf(String(over.id));
      if (oldIndex === -1 || newIndex === -1) return prev;
      return arrayMove(prev, oldIndex, newIndex);
    });
  };

  // Apply selected
  const applySelected = (mode: 'auto' | 'replace' | 'append' = 'auto') => {
    // Build selected rows ordered by the categories array so the applied template
    // preserves the user-visible category order (e.g. Entrance, Reception, Wedding).
    const orderedSelected: TableRow[] = [];
    categories.forEach((cat) => {
      const rows = grouped.get(cat) || [];
      rows.forEach((r) => {
        if (selectedRows.has(r.id)) orderedSelected.push(r);
      });
    });
    // Fallback: include any selected rows that belong to categories not present in `categories`
    const leftovers = tableData.filter((r) => selectedRows.has(r.id) && !categories.includes(r.category));
    if (leftovers.length) orderedSelected.push(...leftovers);

    const lineItems = orderedSelected.map((row) => {
      let description = row.name;
      if (row.dimensions && row.dimensions.trim() !== '') description += ` (${row.dimensions.trim()})`;
      if (row.type && row.type.trim() !== '') description += ` [${row.type.trim()}]`;
      if (row.quantity && row.quantity !== '1') description += ` (*${row.quantity})`;
      description = `${row.category} - ${description}`;
      const q = parseInt(row.quantity || '1', 10);
      const p = parseFloat(row.unitPrice || '0');
      return { description, quantity: Number.isNaN(q) ? 1 : q, unitPrice: Number.isNaN(p) ? 0 : p };
    });

    const currentItems = getValues('items') || [];
    const isBlankForm =
      currentItems.length === 0 ||
      (currentItems.length === 1 && !currentItems[0].description && !currentItems[0].unitPrice);

    if (mode === 'replace' || (mode === 'auto' && isBlankForm)) {
      replace(lineItems);
    } else {
      append(lineItems);
    }

    if (templateMode === 'upload') {
      uploadSnapshotRef.current = {
        fileName: uploadedFileName,
        docType: uploadedDocType,
        tableData,
        categories,
        expandedCategories: new Set(expandedCategories),
        selectedRows: new Set(selectedRows),
      };
    } else {
      setSelectedRows(new Set());
    }
    showSnack?.(
      mode === 'replace' || isBlankForm
        ? `Applied ${lineItems.length} item(s) to the form.`
        : `Added ${lineItems.length} item(s) to existing line items.`,
      'success'
    );
    // Close the template panel after apply for a cleaner UX and scroll to Generate PDF
    setShowTemplate(false);
    if (lineItems.length > 0) {
      onApplyComplete?.();
    }
  };

  const hiddenFileInput = (
    <input
      ref={fileInputRef}
      type="file"
      accept=".pdf,application/pdf"
      onChange={handleUploadFileChange}
      style={{ display: 'none' }}
      aria-label="Upload M Decorator PDF template"
    />
  );

  if (!showTemplate) {
    return (
      <div className="template-toggle">
        {hiddenFileInput}
        <div className={`template-entry-grid${isQuote ? '' : ' single-card'}`}>
          {isQuote && (
            <button type="button" className="template-entry-card catalog-card" onClick={openCatalogTemplate}>
              <div className="entry-card-top">
                <span className="entry-card-icon catalog">
                  <LayoutTemplate size={20} aria-hidden />
                </span>
                <span className="entry-card-badge">Built-in Catalog</span>
              </div>
              <div className="entry-card-title">Use Decorator Template</div>
              <div className="entry-card-desc">
                Browse Entrance, Reception &amp; Wedding items and pick what you need.
              </div>
              <span className="entry-card-cta">Open Catalog &rarr;</span>
            </button>
          )}

          <div className="upload-card-stack">
            <div
              role="button"
              tabIndex={0}
              aria-disabled={uploadParsing}
              className={`template-entry-card upload-card${isDragOver ? ' drag-over' : ''}${uploadParsing ? ' is-loading' : ''}`}
              onClick={() => {
                if (!uploadParsing) triggerUploadPicker();
              }}
              onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ' ') && !uploadParsing) {
                  e.preventDefault();
                  triggerUploadPicker();
                }
              }}
              onDragOver={handleDropZoneDragOver}
              onDragLeave={handleDropZoneDragLeave}
              onDrop={handleDropZoneDrop}
            >
              <div className="entry-card-top">
                <span className="entry-card-icon upload">
                  <UploadCloud size={20} aria-hidden />
                </span>
                <span className="entry-card-badge strict">M Decorator PDF Only</span>
              </div>
              <div className="entry-card-title">
                {uploadParsing ? 'Reading M Decorator PDF…' : 'Upload & Edit Template'}
              </div>
              <div className="entry-card-desc">
                {isQuote
                  ? 'Drop or upload a saved M Decorator Quote/Invoice PDF to edit its items.'
                  : 'Upload a saved M Decorator Quote or Invoice PDF to load & price items.'}
              </div>
              <div className="entry-card-footer">
                <span className="entry-card-cta">
                  <FileUp size={14} aria-hidden /> {uploadParsing ? 'Parsing…' : 'Drop PDF or Browse'}
                </span>
              </div>
            </div>
            {uploadedFileName && (
              <button
                type="button"
                className="resume-upload-btn"
                onClick={reopenUploadedTemplate}
                title={`Re-open ${uploadedFileName}`}
              >
                <FileText size={13} aria-hidden /> Resume "{uploadedFileName}"
              </button>
            )}
          </div>
        </div>
        {uploadError && (
          <div className="template-upload-error" role="alert">
            <AlertCircle size={15} aria-hidden />
            <span>{uploadError}</span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="modern-decorator-template">
      {hiddenFileInput}
      <div className="template-header">
        <div className="template-title-wrap">
          <h3>{templateMode === 'upload' ? 'Upload & Edit Template' : 'Decorator Items Template'}</h3>
        </div>
        <div className="template-actions">
          <button type="button" onClick={openAddCategory} className="toggle-all-btn" title="Add a new category">
            <Plus size={16} aria-hidden /> Add Category
          </button>
          <button type="button" onClick={toggleAll} className="toggle-all-btn">
            {isAllSelected ? 'Clear All' : 'Select All'}
          </button>
          <button
            type="button"
            onClick={() => setShowTemplate(false)}
            className="close-btn"
            title="Close template"
            aria-label="Close template"
          >
            <X size={17} aria-hidden />
          </button>
        </div>
      </div>
      {templateMode === 'upload' && uploadedFileName && (
        <div
          className={`template-source-banner${isDragOver ? ' drag-over' : ''}`}
          onDragOver={handleDropZoneDragOver}
          onDragLeave={handleDropZoneDragLeave}
          onDrop={handleDropZoneDrop}
        >
          <div className="source-banner-info">
            <FileCheck2 size={18} className="source-banner-icon" aria-hidden />
            <div className="source-banner-text">
              <div className="source-banner-title-row">
                <span className="source-banner-filename" title={uploadedFileName}>
                  {uploadedFileName}
                </span>
                <span className="source-banner-doctype">
                  {uploadedDocType === 'invoice' ? 'Invoice PDF' : 'Quote PDF'}
                </span>
              </div>
              <div className="source-banner-meta">
                {tableData.length} item(s) across {categories.length} category(s) · Pre-selected from PDF
              </div>
            </div>
          </div>
          <div className="source-banner-actions">
            <button
              type="button"
              onClick={triggerUploadPicker}
              disabled={uploadParsing}
              className="toggle-all-btn"
              title="Upload a different M Decorator PDF"
            >
              <RefreshCw size={14} aria-hidden /> {uploadParsing ? 'Reading…' : 'Replace PDF'}
            </button>
          </div>
        </div>
      )}
      {uploadError && (
        <div className="template-upload-error template-upload-error-inline" role="alert">
          <AlertCircle size={15} aria-hidden />
          <span>{uploadError}</span>
        </div>
      )}
      <div className="template-stats">
        {templateMode === 'upload'
          ? `Selected: ${selectedRows.size} of ${tableData.length} item(s) — click any field to edit`
          : `Total Selected: ${selectedRows.size} items`}
      </div>

      <DndContext sensors={sensors} onDragEnd={onDragEnd}>
        <SortableContext items={categories} strategy={verticalListSortingStrategy}>
          <Accordion.Root
            type="multiple"
            value={Array.from(expandedCategories)}
            onValueChange={(vals) => setExpandedCategories(new Set(vals))}
            className="accordion"
          >
            {categories.map((category) => {
              const rows = grouped.get(category) || [];
              const selectedCount = rows.filter((r) => selectedRows.has(r.id)).length;
              const allSelectedInCat = rows.length > 0 && selectedCount === rows.length;
              const isRenaming = editingCategory === category;
              const isWeddingCategory = rows.some((row) => row.id.startsWith('Wedding-'));
              return (
                <DragSortable key={category} id={category}>
                  {({ attributes, listeners, setNodeRef, style }) => (
                    <div ref={setNodeRef} style={style} {...attributes}>
                      <Accordion.Item value={category} className="accordion-item">
                        <Accordion.Header asChild>
                          <div className="accordion-trigger">
                            <button
                              type="button"
                              className="drag-handle"
                              title="Drag to reorder"
                              aria-label={`Drag ${category} to reorder`}
                              {...listeners}
                            >
                              <GripVertical size={16} aria-hidden />
                            </button>
                            <div className="cat-checkbox">
                              <input
                                type="checkbox"
                                className="compact-checkbox"
                                checked={allSelectedInCat}
                                onChange={() => toggleCategorySelection(category)}
                              />
                            </div>
                            <div className="accordion-title-area">
                              {isRenaming ? (
                                <input
                                  className="category-name-input"
                                  lang="en-IN"
                                  spellCheck={true}
                                  autoCorrect="on"
                                  autoCapitalize="words"
                                  value={categoryDraft}
                                  onChange={(e) => setCategoryDraft(e.target.value)}
                                  onBlur={() => commitRenameCategory(category)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') commitRenameCategory(category);
                                    if (e.key === 'Escape') cancelRenameCategory();
                                  }}
                                  aria-label={`Rename ${category}`}
                                  autoFocus
                                />
                              ) : (
                                <Accordion.Trigger className="accordion-title-btn">
                                  <span className="accordion-title">{category}</span>
                                  <span className="accordion-count">
                                    ({selectedCount}/{rows.length})
                                  </span>
                                  <ChevronDown className="accordion-chevron" size={16} aria-hidden />
                                </Accordion.Trigger>
                              )}
                              <button
                                type="button"
                                className="icon-btn rename-btn"
                                onClick={() => beginRenameCategory(category)}
                                title={`Rename ${category}`}
                                aria-label={`Rename ${category}`}
                              >
                                <Edit3 size={15} aria-hidden />
                              </button>
                            </div>
                            <div className="category-actions">
                              <button
                                type="button"
                                className={`item-btn ${allSelectedInCat ? 'selected' : ''}`}
                                onClick={() => toggleCategorySelection(category)}
                              >
                                <Check size={16} aria-hidden /> <span>{allSelectedInCat ? 'Deselect' : 'Select'}</span>
                              </button>
                              <button type="button" className="item-btn" onClick={() => addItemToCategory(category)}>
                                <Plus size={16} aria-hidden /> <span>Add Item</span>
                              </button>
                              <button
                                type="button"
                                className="item-btn danger"
                                onClick={() => deleteCategory(category)}
                              >
                                <Trash2 size={16} aria-hidden /> <span>Delete</span>
                              </button>
                            </div>
                          </div>
                        </Accordion.Header>
                        <Accordion.Content className={`accordion-content${rows.length > 60 ? ' no-anim' : ''}`}>
                          {isWeddingCategory && (
                            <div className="wedding-mode-toggle">
                              <button
                                type="button"
                                className={
                                  weddingMode === 'Perumal Thayar' ? 'wedding-mode-btn active' : 'wedding-mode-btn'
                                }
                                onClick={() => setWeddingVariant(category, 'Perumal Thayar')}
                              >
                                <IconVishnu /> Perumal Thayar
                              </button>
                              <button
                                type="button"
                                className={
                                  weddingMode === 'Meenakshi Thirukalyanam'
                                    ? 'wedding-mode-btn active'
                                    : 'wedding-mode-btn'
                                }
                                onClick={() => setWeddingVariant(category, 'Meenakshi Thirukalyanam')}
                              >
                                <IconShiva /> Meenakshi Thirukalyanam
                              </button>
                            </div>
                          )}
                          {expandedCategories.has(category) ? (
                            <div className="category-table-container">
                              <div
                                className="virtual-header"
                                style={{
                                  '--grid-columns': isQuote
                                    ? '40px minmax(200px, 1fr) 110px 130px 76px 164px'
                                    : '40px minmax(200px, 1fr) 100px 120px 72px 96px 110px 164px',
                                } as React.CSSProperties}
                              >
                                <div className="cell checkbox">
                                  <div className="row-check">
                                    <input
                                      type="checkbox"
                                      className="compact-checkbox"
                                      checked={allSelectedInCat}
                                      onChange={() => toggleCategorySelection(category)}
                                    />
                                  </div>
                                </div>
                                <div className="cell">Item</div>
                                <div className="cell">Size</div>
                                <div className="cell">Type</div>
                                <div className="cell">Qty</div>
                                <div className="cell" style={isQuote ? { display: 'none' } : undefined}>
                                  Price
                                </div>
                                <div className="cell" style={isQuote ? { display: 'none' } : undefined}>
                                  Amount
                                </div>
                                <div className="cell" style={{ textAlign: 'center' }}>
                                  Actions
                                </div>
                              </div>
                              <VirtualizedBody
                                rows={rows}
                                isRowSelected={(id: string) => selectedRows.has(id)}
                                onToggleRow={getRowToggle}
                                onDeleteRow={getRowDelete}
                                editingCell={editingCell}
                                setEditingCell={setEditingCell}
                                updateCellValue={updateCellValue}
                                deletingRows={deletingRows}
                                isQuote={isQuote}
                                scrollToRowId={pendingScrollRowId}
                                onScrolledToRow={clearPendingScrollRow}
                              />
                            </div>
                          ) : null}
                        </Accordion.Content>
                      </Accordion.Item>
                    </div>
                  )}
                </DragSortable>
              );
            })}
          </Accordion.Root>
        </SortableContext>
      </DndContext>

      <div className="template-footer">
        <div className="selected-count">
          Selected: {selectedRows.size} items
          {!isQuote && selectedRows.size > 0 && (
            <span style={{ marginLeft: '16px', color: 'var(--fg)', fontWeight: 'bold', fontVariantNumeric: 'tabular-nums' }}>
              Total:{' '}
              {tableData
                .filter((r) => selectedRows.has(r.id))
                .reduce(
                  (sum, r) => sum + (parseInt(r.quantity || '1', 10) || 0) * (parseFloat(r.unitPrice || '0') || 0),
                  0
                )
                .toLocaleString('en-IN', { style: 'currency', currency: 'INR' })}
            </span>
          )}
        </div>
        <div className="template-footer-actions">
          <button
            type="button"
            onClick={() => setSelectedRows(new Set())}
            disabled={selectedRows.size === 0}
            className="apply-template-btn danger"
          >
            Clear All
          </button>
          {hasExistingFormItems ? (
            <>
              <button
                type="button"
                onClick={() => applySelected('append')}
                disabled={selectedRows.size === 0}
                className="apply-template-btn secondary-apply"
              >
                Add to Existing ({selectedRows.size})
              </button>
              <button
                type="button"
                onClick={() => applySelected('replace')}
                disabled={selectedRows.size === 0}
                className="apply-template-btn"
              >
                Replace Items ({selectedRows.size})
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => applySelected('auto')}
              disabled={selectedRows.size === 0}
              className="apply-template-btn"
            >
              Apply Selected Items ({selectedRows.size})
            </button>
          )}
        </div>
      </div>

      {/* Add Category Modal */}
      <AddCategoryModal
        open={showAddCategory}
        defaultName={suggestedName}
        existingNames={categories}
        title="Add Category"
        onCancel={() => setShowAddCategory(false)}
        onSubmit={commitAddCategory}
      />

      {/* Confirm delete category */}
      <ConfirmDialog
        open={confirmState.open}
        title="Delete Category"
        message={
          <>
            Delete category <strong>{confirmState.category}</strong> and its {confirmState.count} item(s)?
          </>
        }
        confirmText="Delete"
        destructive
        onCancel={() => setConfirmState({ open: false })}
        onConfirm={() => {
          if (confirmState.category) performDeleteCategory(confirmState.category);
          setConfirmState({ open: false });
        }}
      />
    </div>
  );
}

// Modal portal within component tree
// Render Add Category modal at the end to avoid overflow clipping
// It is controlled by showAddCategory state
// existingNames are in categories

// Vishnu icon for Perumal Thayar
function IconVishnu() {
  return (
    <img
      src={`${import.meta.env.BASE_URL}lord-vishnu.svg`}
      alt="Lord Vishnu"
      style={{ width: '18px', height: '18px', verticalAlign: 'middle' }}
    />
  );
}

// Shiva icon for Meenakshi Thirukalyanam
function IconShiva() {
  return (
    <img
      src={`${import.meta.env.BASE_URL}lord-shiva.svg`}
      alt="Lord Shiva"
      style={{ width: '18px', height: '18px', verticalAlign: 'middle' }}
    />
  );
}
