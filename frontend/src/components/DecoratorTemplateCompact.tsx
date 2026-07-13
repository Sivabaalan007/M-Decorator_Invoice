import React, { useMemo, useState } from 'react';
import AddCategoryModal from './AddCategoryModal';
import ConfirmDialog from './ConfirmDialog';
import { DndContext, DragEndEvent, PointerSensor, KeyboardSensor, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, arrayMove, verticalListSortingStrategy, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

// Sortable item wrapper for each category row (module scope)
type SortableCategoryProps = Readonly<{ id: string; children: (args: { listeners: any }) => React.ReactNode }>;
function SortableCategory(props: SortableCategoryProps) {
  const { id, children } = props;
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 10 : undefined,
  };
  return (
    <li ref={setNodeRef} style={style} {...attributes} className={`category-section${isDragging ? ' dragging' : ''}`}>
      {children({ listeners })}
    </li>
  );
}

interface TableRow {
  id: string;
  category: string;
  name: string;
  dimensions?: string;
  type?: string;
  quantity?: string;
  isSelected: boolean;
}

interface DecoratorTemplateProps {
  onApplyTemplate: (
    selectedItems: {
      description: string;
      quantity: number;
      unitPrice: number;
    }[]
  ) => void;
}

interface EditableCellProps {
  value: string;
  rowId: string;
  field: string;
  placeholder?: string;
  type?: string;
  suffix?: string;
  options?: string[];
  editingCell: { rowId: string; field: string } | null;
  setEditingCell: (cell: { rowId: string; field: string } | null) => void;
  updateCellValue: (rowId: string, field: string, value: string) => void;
}
function EditableCell(props: Readonly<EditableCellProps>) {
  const {
    value,
    rowId,
    field,
    placeholder = '',
    type = 'text',
    suffix = '',
    options,
    editingCell,
    setEditingCell,
    updateCellValue,
  } = props;
  const isEditing = editingCell?.rowId === rowId && editingCell?.field === field;

  if (isEditing) {
    if (options) {
      return (
        <select
          value={value}
          onChange={(e) => updateCellValue(rowId, field, e.target.value)}
          onBlur={() => setEditingCell(null)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === 'Escape') {
              setEditingCell(null);
            }
          }}
          className="editable-select"
          autoFocus
        >
          <option value="">{placeholder}</option>
          {options.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      );
    }

    if (type === 'text') {
      return (
        <textarea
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
          if (e.key === 'Enter' || e.key === 'Escape') {
            setEditingCell(null);
          }
        }}
        className="editable-input"
        placeholder={placeholder}
        autoFocus
      />
    );
  }

  const displayValue = value || placeholder;
  const fullValue = suffix && value ? `${value}${suffix}` : displayValue;

  return (
    <button
      type="button"
      className="editable-cell"
      onClick={() => setEditingCell({ rowId, field })}
      title="Click to edit"
    >
      {fullValue}
    </button>
  );
}

const rawData = [
  // Entrance
  { category: 'Entrance', name: "Bride's Board" },
  { category: 'Entrance', name: "Parents' Board" },
  {
    category: 'Entrance',
    name: 'Modern Type Board',
    type: 'with Flower Decoration',
  },
  { category: 'Entrance', name: 'Plantain Tree', quantity: '4' },
  {
    category: 'Entrance',
    name: 'Entrance Mugappu Pandal',
    type: 'First Gate',
    dimensions: '22ft',
  },
  {
    category: 'Entrance',
    name: 'Entrance Mugappu Pandal',
    type: 'Second Gate',
    dimensions: '22ft',
  },
  { category: 'Entrance', name: 'Entrance Vinayagar', type: 'with Garland' },
  { category: 'Entrance', name: 'Main Entrance Decoration' },

  // Reception
  {
    category: 'Reception',
    name: 'Reception Backdrop',
    type: 'Original + Artificial',
  },
  {
    category: 'Reception',
    name: 'Stage Flower Garden',
    dimensions: '22ft',
    type: 'Original',
  },
  { category: 'Reception', name: 'Stick Lights' },
  { category: 'Reception', name: 'Hanging Flowers', type: 'Artificial' },
  { category: 'Reception', name: 'Selfie Booth Floor Mat' },
  { category: 'Reception', name: 'Stage Props' },
  { category: 'Reception', name: 'Reception Stage LED Bird Props' },
  { category: 'Reception', name: 'Reception Stage Green Leaf Decoration' },
  { category: 'Reception', name: 'Reception Backdrop Cloth' },
  { category: 'Reception', name: 'Reception Floor Mat', dimensions: '60ft' },
  {
    category: 'Reception',
    name: 'Reception Hall Cloth Hanging Scallop',
    dimensions: '90ft',
    type: 'Double',
  },
  {
    category: 'Reception',
    name: 'Reception Stage Floor Mat',
    dimensions: '18×20ft',
  },
  { category: 'Reception', name: "Bride's Sofa" },
  { category: 'Reception', name: 'Staircase Cloth Decoration' },
  { category: 'Reception', name: 'Bouquet', quantity: '2' },
  {
    category: 'Reception',
    name: 'Entrance Flower Decoration',
    dimensions: '10ft',
    type: 'Original',
  },
  { category: 'Reception', name: 'Hanging Crystal Lights' },
  { category: 'Reception', name: 'Selfie Booth' },
  { category: 'Reception', name: 'Music Stage', dimensions: '8×16' },
  { category: 'Reception', name: 'Music Stage Flower Decoration' },
  { category: 'Reception', name: 'Music Stage Floor Mat' },
  { category: 'Reception', name: 'Selfie Booth Flower Decoration' },
  { category: 'Reception', name: 'Selfie Booth Lights' },
  { category: 'Reception', name: 'Square Panel' },
  { category: 'Reception', name: 'Garden Cloth', dimensions: '25ft' },
  { category: 'Reception', name: 'Mozham Flowers', quantity: '50' },
  { category: 'Reception', name: 'Selfie Booth Props' },
  { category: 'Reception', name: 'Vinayagar Maalai', quantity: '2' },
  { category: 'Reception', name: 'Reception Welcome Entrance Flower' },
  { category: 'Reception', name: 'Flower Pots', quantity: '4' },
  {
    category: 'Reception',
    name: 'Car Flower Decoration',
    type: 'Original Flowers',
  },
  { category: 'Reception', name: 'Reception Chandelier Lights' },
  { category: 'Reception', name: 'Vinayagar Statue' },
  { category: 'Reception', name: 'Reception Maalai', quantity: '2' },

  // Wedding
  {
    category: 'Wedding',
    name: 'Entrance Flower Decoration',
    dimensions: '10ft',
    type: 'Original',
  },
  { category: 'Wedding', name: 'Hanging Flower Decoration' },
  { category: 'Wedding', name: 'Muhurtham Mandapam' },
  { category: 'Wedding', name: 'Muhurtham Mandapam Pillars' },
  {
    category: 'Wedding',
    name: 'Main Entrance Hanging Decoration',
    type: 'Original',
  },
  { category: 'Wedding', name: 'Center Hanging Lotus Props' },
  { category: 'Wedding', name: 'Center Hanging Parrot Props' },
  { category: 'Wedding', name: 'Muhurtham Mandapam Flower Decoration' },
  { category: 'Wedding', name: 'Wedding Hanging Flower Decoration' },
  { category: 'Wedding', name: 'Lotus Props' },
  { category: 'Wedding', name: 'Welcome Table Flowers' },
  { category: 'Wedding', name: 'Perumal Thayar Statue' },
  { category: 'Wedding', name: 'Perumal Thayar Garland' },
  { category: 'Wedding', name: 'Perumal Thayar Theme Decoration' },
  { category: 'Wedding', name: 'Welcome Entry Flowers' },
  { category: 'Wedding', name: 'Muhurtham Maalai', quantity: '2' },
  { category: 'Wedding', name: 'Maatru Maalai', quantity: '4' },
  { category: 'Wedding', name: 'Sambandhi Maalai', quantity: '4' },
  { category: 'Wedding', name: 'Thozhan Mappillai Maalai', quantity: '1' },
  { category: 'Wedding', name: 'Mozham Flowers', quantity: '50' },
  { category: 'Wedding', name: 'Bride Veni', quantity: '3' },
  { category: 'Wedding', name: 'Kai Sendu', quantity: '2' },
  { category: 'Wedding', name: 'Pooja Flowers' },
  { category: 'Wedding', name: 'Vinayagar Garland' },
];

export default function DecoratorTemplate(props: Readonly<DecoratorTemplateProps>) {
  const { onApplyTemplate } = props;
  const [showTemplate, setShowTemplate] = useState(false);
  const [selectedRows, setSelectedRows] = useState<Set<string>>(new Set());
  const [editingCell, setEditingCell] = useState<{
    rowId: string;
    field: string;
  } | null>(null);
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(
    new Set(['Entrance', 'Reception', 'Wedding'])
  );
  // Track categories in an ordered list so we can re-arrange them
  const [categories, setCategories] = useState<string[]>(() => Array.from(new Set(rawData.map((r) => r.category))));
  const [showAddCategory, setShowAddCategory] = useState(false);
  const [suggestedName, setSuggestedName] = useState('Category');
  const [confirmState, setConfirmState] = useState<{ open: boolean; category?: string; count?: number }>({
    open: false,
  });
  // dnd-kit sensors for mouse/touch/keyboard
  // Sensors: on mobile, prefer a small press delay instead of movement distance
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        // A short press helps avoid scroll/tap conflicts on touch devices
        delay: 120,
        tolerance: 5,
      },
    }),
    useSensor(KeyboardSensor)
  );
  const sortableItems = useMemo(() => categories, [categories]);
  const [tableData, setTableData] = useState<TableRow[]>(() =>
    rawData.map((item, index) => ({
      id: `${item.category}-${index}`,
      category: item.category,
      name: item.name,
      dimensions: item.dimensions || '',
      type: item.type || '',
      quantity: item.quantity || '',
      isSelected: false,
    }))
  );

  const toggleRowSelection = (rowId: string) => {
    const newSelected = new Set(selectedRows);
    if (newSelected.has(rowId)) {
      newSelected.delete(rowId);
    } else {
      newSelected.add(rowId);
    }
    setSelectedRows(newSelected);
  };

  const updateCellValue = (rowId: string, field: string, value: string) => {
    setTableData((prev) => prev.map((row) => (row.id === rowId ? { ...row, [field]: value } : row)));
  };

  const toggleAllSelection = () => {
    if (selectedRows.size === tableData.length) {
      setSelectedRows(new Set());
    } else {
      setSelectedRows(new Set(tableData.map((row) => row.id)));
    }
  };

  const toggleCategory = (category: string) => {
    const newExpanded = new Set(expandedCategories);
    if (newExpanded.has(category)) {
      newExpanded.delete(category);
    } else {
      newExpanded.add(category);
    }
    setExpandedCategories(newExpanded);
  };

  const toggleCategorySelection = (category: string) => {
    const categoryRows = tableData.filter((row) => row.category === category);
    const categoryRowIds = categoryRows.map((row) => row.id);
    const allSelected = categoryRowIds.every((id) => selectedRows.has(id));

    const newSelected = new Set(selectedRows);
    if (allSelected) {
      categoryRowIds.forEach((id) => newSelected.delete(id));
    } else {
      categoryRowIds.forEach((id) => newSelected.add(id));
    }
    setSelectedRows(newSelected);
  };

  // Add a new category (e.g., Entrance 2, Reception 2, Wedding 2)
  const openAddCategory = () => {
    const defaults = ['Entrance', 'Reception', 'Wedding', 'Category'];
    const base = defaults.find((d) => !categories.some((c) => c.toLowerCase() === d.toLowerCase())) || 'Category';
    let suggestion = base;
    let idx = 2;
    while (categories.includes(suggestion)) {
      suggestion = `${base} ${idx++}`;
    }
    setSuggestedName(suggestion);
    setShowAddCategory(true);
  };
  const commitAddCategory = (name: string) => {
    setCategories((prev) => [...prev, name]);
    setExpandedCategories((prev) => new Set([...prev, name]));
    setShowAddCategory(false);
  };

  // Delete a category and its items
  const performDeleteCategory = (category: string) => {
    const rows = tableData.filter((r) => r.category === category);
    const rowIds = new Set(rows.map((r) => r.id));
    setTableData((prev) => prev.filter((r) => r.category !== category));
    setSelectedRows((prev) => {
      const next = new Set(prev);
      rowIds.forEach((id) => next.delete(id));
      return next;
    });
    setCategories((prev) => prev.filter((c) => c !== category));
    setExpandedCategories((prev) => {
      const n = new Set(prev);
      n.delete(category);
      return n;
    });
    if (editingCell && rowIds.has(editingCell.rowId)) setEditingCell(null);
  };
  const deleteCategory = (category: string) => {
    const rows = tableData.filter((r) => r.category === category);
    if (rows.length) {
      setConfirmState({ open: true, category, count: rows.length });
      return;
    }
    performDeleteCategory(category);
  };

  // (Arrow-based reordering removed in favor of drag-and-drop)

  // dnd-kit drag end handler to reorder categories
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

  // Add a new item to a given category
  const addItemToCategory = (category: string) => {
    const newId = `${category}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const newRow: TableRow = {
      id: newId,
      category,
      name: '',
      dimensions: '',
      type: '',
      quantity: '1',
      isSelected: false,
    };
    setTableData((prev) => [newRow, ...prev]);
    setExpandedCategories((prev) => new Set([...prev, category]));
    setEditingCell({ rowId: newId, field: 'name' });
  };

  // Delete a row by id
  const deleteRow = (rowId: string) => {
    setTableData((prev) => prev.filter((r) => r.id !== rowId));
    setSelectedRows((prev) => {
      const s = new Set(prev);
      s.delete(rowId);
      return s;
    });
    if (editingCell?.rowId === rowId) setEditingCell(null);
  };

  // Handler factories to keep JSX clean (avoid nested inline functions)
  const getRowToggleHandler = (id: string) => () => toggleRowSelection(id);
  const getRowDeleteHandler = (id: string) => () => deleteRow(id);

  const applyTemplate = () => {
    const selectedData = tableData.filter((row) => selectedRows.has(row.id));
    const lineItems = selectedData.map((row) => {
      let description = row.name;
      // Include dimensions as entered (avoid forcing suffix; keep user's format)
      if (row.dimensions && row.dimensions.trim() !== '') description += ` (${row.dimensions.trim()})`;
      if (row.type && row.type.trim() !== '') description += ` [${row.type.trim()}]`;
      if (row.quantity && row.quantity !== '1') description += ` (*${row.quantity})`;

      // Prefix category for quote grouping: "Category - Item"
      description = `${row.category} - ${description}`;

      return {
        description,
        quantity: 1,
        unitPrice: 0,
      };
    });

    onApplyTemplate(lineItems);
    setShowTemplate(false);
    setSelectedRows(new Set());
  };

  const getDataByCategory = () => {
    // Ensure empty categories are also present and keep order
    const grouped: Record<string, TableRow[]> = {};
    categories.forEach((cat) => {
      grouped[cat] = [];
    });
    tableData.forEach((row) => {
      if (!grouped[row.category]) grouped[row.category] = [];
      grouped[row.category].push(row);
    });
    return grouped;
  };

  if (!showTemplate) {
    return (
      <div className="template-toggle">
        <button type="button" className="template-btn" onClick={() => setShowTemplate(true)}>
          <IconTemplate /> Use Decorator Template
        </button>
      </div>
    );
  }

  const dataByCategory = getDataByCategory();

  return (
    <div className="decorator-template-compact">
      <div className="template-header">
        <h3>Decorator Items Template</h3>
        <div className="template-actions">
          <button type="button" onClick={openAddCategory} className="toggle-all-btn" title="Add a new category">
            + Add Category
          </button>
          <button type="button" onClick={toggleAllSelection} className="toggle-all-btn">
            {selectedRows.size === 0 ? 'Select All' : 'Clear All'}
          </button>
          <button type="button" onClick={() => setShowTemplate(false)} className="close-btn">
            ✕
          </button>
        </div>
      </div>

      <div className="template-stats">Total Selected: {selectedRows.size} items</div>

      <DndContext sensors={sensors} onDragEnd={onDragEnd}>
        <SortableContext items={sortableItems} strategy={verticalListSortingStrategy}>
          <ul className="template-content" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
            {categories.map((category, index) => {
              const rows = dataByCategory[category] || [];
              const isExpanded = expandedCategories.has(category);
              const selectedCount = rows.filter((row) => selectedRows.has(row.id)).length;
              const allSelected = selectedCount === rows.length;

              return (
                <SortableCategory key={category} id={category}>
                  {({ listeners }) => (
                    <>
                      {/* Header */}
                      <div className="category-header">
                        <button
                          type="button"
                          className="drag-handle"
                          title="Drag to reorder"
                          aria-label={`Drag ${category} to reorder`}
                          style={{ cursor: 'grab', padding: '0 6px', background: 'transparent', border: 'none' }}
                          {...listeners}
                        >
                          ⋮⋮
                        </button>
                        <button type="button" className="category-toggle" onClick={() => toggleCategory(category)}>
                          <span className="toggle-icon">{isExpanded ? '▼' : '▶'}</span>
                          <span className="category-name">{category}</span>
                          <span className="category-count">
                            ({selectedCount}/{rows.length})
                          </span>
                        </button>
                        <div className="category-tools" style={{ display: 'flex', gap: 8 }}>
                          <button
                            type="button"
                            className="category-select-btn danger"
                            onClick={() => deleteCategory(category)}
                            title={`Delete ${category}`}
                          >
                            Delete
                          </button>
                        </div>
                        <button
                          type="button"
                          className="category-select-btn"
                          onClick={() => toggleCategorySelection(category)}
                        >
                          {allSelected ? 'Deselect All' : 'Select All'}
                        </button>
                        <button
                          type="button"
                          className="category-select-btn"
                          onClick={() => addItemToCategory(category)}
                          title={`Add item to ${category}`}
                        >
                          + Add Item
                        </button>
                      </div>

                      {isExpanded && (
                        <div className="category-table-container">
                          <table className="decorator-table">
                            <thead>
                              <tr>
                                <th style={{ width: '40px' }}>
                                  <input
                                    type="checkbox"
                                    className="compact-checkbox"
                                    checked={allSelected}
                                    onChange={() => toggleCategorySelection(category)}
                                  />
                                </th>
                                <th style={{ width: '260px' }}>Item</th>
                                <th style={{ width: '80px' }}>Size</th>
                                <th style={{ width: '120px' }}>Type</th>
                                <th style={{ width: '60px' }}>Qty</th>
                                <th style={{ width: '170px', textAlign: 'center' }}>Actions</th>
                              </tr>
                            </thead>
                            <tbody>
                              {rows.map((row) => (
                                <tr key={row.id} className={selectedRows.has(row.id) ? 'selected' : ''}>
                                  <td>
                                    <input
                                      type="checkbox"
                                      className="compact-checkbox"
                                      checked={selectedRows.has(row.id)}
                                      onChange={getRowToggleHandler(row.id)}
                                    />
                                  </td>
                                  <td>
                                    <EditableCell
                                      value={row.name || ''}
                                      rowId={row.id}
                                      field="name"
                                      placeholder="Item name"
                                      editingCell={editingCell}
                                      setEditingCell={setEditingCell}
                                      updateCellValue={updateCellValue}
                                    />
                                  </td>
                                  <td>
                                    <EditableCell
                                      value={row.dimensions || ''}
                                      rowId={row.id}
                                      field="dimensions"
                                      placeholder="--"
                                      suffix=""
                                      editingCell={editingCell}
                                      setEditingCell={setEditingCell}
                                      updateCellValue={updateCellValue}
                                    />
                                  </td>
                                  <td>
                                    <EditableCell
                                      value={row.type || ''}
                                      rowId={row.id}
                                      field="type"
                                      placeholder="--"
                                      editingCell={editingCell}
                                      setEditingCell={setEditingCell}
                                      updateCellValue={updateCellValue}
                                    />
                                  </td>
                                  <td>
                                    <EditableCell
                                      value={row.quantity || ''}
                                      rowId={row.id}
                                      field="quantity"
                                      placeholder="1"
                                      type="number"
                                      editingCell={editingCell}
                                      setEditingCell={setEditingCell}
                                      updateCellValue={updateCellValue}
                                    />
                                  </td>
                                  <td
                                    className="row-actions"
                                    style={{ display: 'flex', gap: '8px', justifyContent: 'center' }}
                                  >
                                    <button
                                      type="button"
                                      className="item-btn"
                                      onClick={() => setEditingCell({ rowId: row.id, field: 'name' })}
                                      title="Edit item"
                                    >
                                      <svg
                                        width="14"
                                        height="14"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                      >
                                        <path d="M12 20h9"></path>
                                        <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>
                                      </svg>{' '}
                                      <span>Edit</span>
                                    </button>
                                    <button
                                      type="button"
                                      className="item-btn danger"
                                      onClick={getRowDeleteHandler(row.id)}
                                      title="Delete item"
                                    >
                                      <svg
                                        width="14"
                                        height="14"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                      >
                                        <path d="M3 6h18"></path>
                                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2 2v2"></path>
                                      </svg>{' '}
                                      <span>Delete</span>
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </>
                  )}
                </SortableCategory>
              );
            })}
          </ul>
        </SortableContext>
      </DndContext>

      <div className="template-footer">
        <div className="selected-count">Selected: {selectedRows.size} items</div>
        <button type="button" onClick={applyTemplate} disabled={selectedRows.size === 0} className="apply-template-btn">
          Apply Selected Items ({selectedRows.size})
        </button>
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

function IconTemplate() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M7 7h10M7 12h6M7 17h8" />
    </svg>
  );
}
