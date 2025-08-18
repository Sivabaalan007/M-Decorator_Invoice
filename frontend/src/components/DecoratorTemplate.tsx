import React, { useState } from "react";

interface DecoratorItem {
  category: string;
  items: string[];
}

interface DecoratorTemplateProps {
  onApplyTemplate: (selectedItems: { description: string; quantity: number; unitPrice: number }[]) => void;
}

interface EditableSegment {
  text: string;
  isEditable: boolean;
  type: "text" | "number" | "dimension" | "type" | "quantity";
}

interface ParsedItem {
  originalText: string;
  segments: EditableSegment[];
}

interface EditableItem {
  originalText: string;
  parsedItem: ParsedItem;
  isEditing: boolean;
}

const DECORATOR_TEMPLATE: DecoratorItem[] = [
  {
    category: "Entrance",
    items: [
      "Bride's Board",
      "Parents' Board",
      "Modern Type Board (with Flower Decoration)",
      "Plantain Tree (*4)",
      "Entrance Mugappu Pandal [First Gate] 22ft",
      "Entrance Mugappu Pandal [Second Gate] 22ft",
      "Entrance Vinayagar with Garland",
      "Main Entrance Decoration",
    ],
  },
  {
    category: "Reception",
    items: [
      "Reception Backdrop [Original + Artificial]",
      "Stage Flower Garden (22ft) (Original)",
      "Stick Lights",
      "Hanging Flowers (Artificial)",
      "Selfie Booth Floor Mat",
      "Stage Props",
      "Reception Stage LED Bird Props",
      "Reception Stage Green Leaf Decoration",
      "Reception Backdrop Cloth",
      "Reception Floor Mat (60ft)",
      "Reception Hall Cloth Hanging Scallop (90ft) (Double)",
      "Reception Stage Floor Mat (18×20ft)",
      "Bride's Sofa",
      "Staircase Cloth Decoration",
      "Bouquet (*2)",
      "Entrance Flower Decoration (10ft) [Original]",
      "Hanging Crystal Lights",
      "Selfie Booth",
      "Music Stage (8×16)",
      "Music Stage Flower Decoration",
      "Music Stage Floor Mat",
      "Selfie Booth Flower Decoration",
      "Selfie Booth Lights",
      "Square Panel",
      "Garden Cloth (25ft)",
      "50 Mozham Flowers",
      "Selfie Booth Props",
      "Vinayagar Maalai (*2)",
      "Reception Welcome Entrance Flower",
      "Flower Pots (*4)",
      "Car Flower Decoration (Original Flowers)",
      "Reception Chandelier Lights",
      "Vinayagar Statue",
      "Reception Maalai (*2)",
    ],
  },
  // Wedding category handled by toggle below
];

export default function DecoratorTemplate({ onApplyTemplate }: DecoratorTemplateProps) {
  // FULL wedding items for Perumal Thayar
  const COMMON_ITEMS = [
    "Entrance Flower Decoration (10ft) [Original]",
    "Hanging Flower Decoration",
    "Muhurtham Mandapam",
    "Muhurtham Mandapam Pillars",
    "Main Entrance Hanging Decoration [Original]",
    "Center Hanging Lotus Props",
    "Center Hanging Parrot Props",
    "Muhurtham Mandapam Flower Decoration",
    "Wedding Hanging Flower Decoration",
    "Lotus Props",
    "Welcome Table Flowers",
    "Welcome Entry Flowers",
    "Muhurtham Maalai (*2)",
    "Maatru Maalai (*4)",
    "Sambandhi Maalai (*4)",
    "Thozhan Mappillai Maalai (*1)",
    "50 Mozham Flowers",
    "Bride Veni (*3)",
    "Kai Sendu (*2)",
    "Pooja Flowers",
    "Vinayagar Garland",
  ];

  const PERUMAL_ITEMS = [...COMMON_ITEMS, "Perumal Thayar Statue", "Perumal Thayar Garland", "Perumal Thayar Theme Decoration"];

  const MEENAKSHI_ITEMS = [...COMMON_ITEMS, "Meenakshi Thirukalyanam Statue", "Meenakshi Thirukalyanam Garland", "Meenakshi Thirukalyanam Theme Decoration"];
  const [weddingMode, setWeddingMode] = useState<"perumal" | "meenakshi">("perumal");
  const [selectedItems, setSelectedItems] = useState<Set<string>>(new Set());
  // Expand only the first category on initial open for better UX
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(() => new Set([DECORATOR_TEMPLATE[0]?.category || ""]));
  const [showTemplate, setShowTemplate] = useState(false);
  const [editableItems, setEditableItems] = useState<Map<string, EditableItem>>(new Map());

  // Parse item text into editable segments
  const parseItemText = (text: string): ParsedItem => {
    const segments: EditableSegment[] = [];

    // Patterns to identify editable parts
    const patterns = [
      { regex: /\(\*(\d+)\)/g, type: "quantity" as const }, // (*4)
      { regex: /(\d+)\s*ft/gi, type: "dimension" as const }, // 22ft, 10 ft
      { regex: /(\d+)x(\d+)/g, type: "dimension" as const }, // 8x16
      { regex: /\[?\b(Original|Artificial)\b\]?/gi, type: "type" as const }, // Original, Artificial
      { regex: /\((\d+)\)/g, type: "number" as const }, // (2), (4)
      { regex: /(\d+)\s+/g, type: "number" as const }, // standalone numbers
    ];

    let lastIndex = 0;
    const matches: Array<{ start: number; end: number; text: string; type: EditableSegment["type"] }> = [];

    // Find all matches
    patterns.forEach(({ regex, type }) => {
      let match;
      while ((match = regex.exec(text)) !== null) {
        matches.push({
          start: match.index,
          end: match.index + match[0].length,
          text: match[0],
          type,
        });
      }
    });

    // Sort matches by position
    matches.sort((a, b) => a.start - b.start);

    // Remove overlapping matches (keep the first one)
    const filteredMatches = matches.filter((match, index) => {
      if (index === 0) return true;
      const prevMatch = matches[index - 1];
      return match.start >= prevMatch.end;
    });

    // Build segments
    filteredMatches.forEach((match) => {
      // Add text before match
      if (match.start > lastIndex) {
        segments.push({
          text: text.slice(lastIndex, match.start),
          isEditable: false,
          type: "text",
        });
      }

      // Add editable match
      segments.push({
        text: match.text,
        isEditable: true,
        type: match.type,
      });

      lastIndex = match.end;
    });

    // Add remaining text
    if (lastIndex < text.length) {
      segments.push({
        text: text.slice(lastIndex),
        isEditable: false,
        type: "text",
      });
    }

    // If no matches found, treat as single non-editable segment
    if (segments.length === 0) {
      segments.push({
        text: text,
        isEditable: false,
        type: "text",
      });
    }

    return { originalText: text, segments };
  };

  // Initialize editable items from template and wedding items
  React.useEffect(() => {
    const itemsMap = new Map<string, EditableItem>();
    DECORATOR_TEMPLATE.forEach((category) => {
      category.items.forEach((item) => {
        itemsMap.set(item, {
          originalText: item,
          parsedItem: parseItemText(item),
          isEditing: false,
        });
      });
    });
    PERUMAL_ITEMS.forEach((item) => {
      itemsMap.set(item, {
        originalText: item,
        parsedItem: parseItemText(item),
        isEditing: false,
      });
    });
    MEENAKSHI_ITEMS.forEach((item) => {
      itemsMap.set(item, {
        originalText: item,
        parsedItem: parseItemText(item),
        isEditing: false,
      });
    });
    setEditableItems(itemsMap);
  }, []);

  const getCurrentText = (itemKey: string): string => {
    const item = editableItems.get(itemKey);
    if (!item) return itemKey;
    return item.parsedItem.segments.map((segment) => segment.text).join("");
  };

  const updateSegment = (itemKey: string, segmentIndex: number, newText: string) => {
    const updated = new Map(editableItems);
    const item = updated.get(itemKey);
    if (item) {
      item.parsedItem.segments[segmentIndex].text = newText;
      updated.set(itemKey, item);
      setEditableItems(updated);
    }
  };

  const resetToOriginal = (itemKey: string) => {
    const updated = new Map(editableItems);
    const item = updated.get(itemKey);
    if (item) {
      item.parsedItem = parseItemText(item.originalText);
      updated.set(itemKey, item);
      setEditableItems(updated);

      // Update selected items if this item was selected
      const currentText = getCurrentText(itemKey);
      if (selectedItems.has(currentText)) {
        const newSelected = new Set(selectedItems);
        newSelected.delete(currentText);
        newSelected.add(item.originalText);
        setSelectedItems(newSelected);
      }
    }
  };

  const toggleItem = (itemKey: string) => {
    const itemText = getCurrentText(itemKey);

    const newSelected = new Set(selectedItems);
    if (newSelected.has(itemText)) {
      newSelected.delete(itemText);
    } else {
      newSelected.add(itemText);
    }
    setSelectedItems(newSelected);
  };

  const toggleAll = () => {
    if (selectedItems.size === 0) {
      // Select all items (use current text)
      const allItems = DECORATOR_TEMPLATE.flatMap((category) => category.items.map((item) => getCurrentText(item)));
      setSelectedItems(new Set(allItems));
    } else {
      // Deselect all items
      setSelectedItems(new Set());
    }
  };

  const handleSegmentChange = (itemKey: string, segmentIndex: number, newText: string) => {
    updateSegment(itemKey, segmentIndex, newText);
  };

  const handleToggleItem = (itemKey: string) => {
    toggleItem(itemKey);
  };

  const handleResetItem = (itemKey: string) => {
    resetToOriginal(itemKey);
  };

  const createSegmentChangeHandler = (itemKey: string, index: number) => {
    return (e: React.ChangeEvent<HTMLInputElement>) => {
      handleSegmentChange(itemKey, index, e.target.value);
    };
  };

  const createToggleHandler = (itemKey: string) => {
    return () => handleToggleItem(itemKey);
  };

  const createResetHandler = (itemKey: string) => {
    return () => handleResetItem(itemKey);
  };

  const findCategoryForItem = (itemText: string): string => {
    for (const category of DECORATOR_TEMPLATE) {
      for (const originalItem of category.items) {
        const currentText = getCurrentText(originalItem);
        if (currentText === itemText) {
          return category.category;
        }
      }
    }
    return "";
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

  const applyTemplate = () => {
    const lineItems = Array.from(selectedItems).map((itemText) => {
      const categoryName = findCategoryForItem(itemText);
      return {
        description: categoryName ? `${categoryName} - ${itemText}` : itemText,
        quantity: 1,
        unitPrice: 0,
      };
    });
    onApplyTemplate(lineItems);
    setShowTemplate(false);
    setSelectedItems(new Set());
  };

  if (!showTemplate) {
    return (
      <div className="template-toggle">
        <button
          type="button"
          className="template-btn"
          onClick={() => setShowTemplate(true)}
        >
          <IconTemplate /> Use Decorator Template
        </button>
      </div>
    );
  }

  return (
    <div className="decorator-template">
      <div className="template-header">
        <h3>Decorator Items Template</h3>
        <div className="template-actions">
          <button
            type="button"
            onClick={toggleAll}
            className="toggle-all-btn"
          >
            {selectedItems.size === 0 ? "Select All" : "Clear All"}
          </button>
          <button
            type="button"
            onClick={() => setShowTemplate(false)}
            className="close-btn"
          >
            ✕
          </button>
        </div>
      </div>
      <div style={{ marginBottom: "16px", display: "flex", gap: "12px", alignItems: "center" }}>
        <span style={{ fontWeight: 500 }}>Wedding Mode:</span>
        <button
          type="button"
          style={{
            padding: "6px 16px",
            borderRadius: "6px",
            border: weddingMode === "perumal" ? "2px solid #2563eb" : "1px solid #e5e7eb",
            background: weddingMode === "perumal" ? "#eff6ff" : "#fff",
            color: weddingMode === "perumal" ? "#2563eb" : "#222",
            fontWeight: 500,
            cursor: "pointer",
            marginRight: "8px",
          }}
          onClick={() => setWeddingMode("perumal")}
        >
          Perumal Thayar
        </button>
        <button
          type="button"
          style={{
            padding: "6px 16px",
            borderRadius: "6px",
            border: weddingMode === "meenakshi" ? "2px solid #be185d" : "1px solid #e5e7eb",
            background: weddingMode === "meenakshi" ? "#fce7f3" : "#fff",
            color: weddingMode === "meenakshi" ? "#be185d" : "#222",
            fontWeight: 500,
            cursor: "pointer",
          }}
          onClick={() => setWeddingMode("meenakshi")}
        >
          Meenakshi Thirukalyanam
        </button>
      </div>
      <div className="template-content">
        {DECORATOR_TEMPLATE.map((category) => (
          <div
            key={category.category}
            className="category-section-improved"
          >
            {/* ...existing code for category rendering... */}
            {/* ...existing code... */}
          </div>
        ))}
        {/* Wedding category, replaced by toggle */}
        <div className="category-section-improved">
          <div className="category-header-improved">
            <button
              type="button"
              className={`category-toggle-improved ${expandedCategories.has("Wedding") ? "expanded" : ""}`}
              onClick={() => toggleCategory("Wedding")}
            >
              <div className="category-name-section">
                <span className={`category-indicator-improved ${expandedCategories.has("Wedding") ? "expanded" : ""}`}>▶</span>
                <span>Wedding ({weddingMode === "perumal" ? "Perumal Thayar" : "Meenakshi Thirukalyanam"})</span>
              </div>
              <span className="category-count-improved">
                {
                  (weddingMode === "perumal" ? PERUMAL_ITEMS : MEENAKSHI_ITEMS).filter((item) => {
                    const itemText = getCurrentText(item);
                    return selectedItems.has(itemText);
                  }).length
                }
                /{(weddingMode === "perumal" ? PERUMAL_ITEMS : MEENAKSHI_ITEMS).length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                const items = (weddingMode === "perumal" ? PERUMAL_ITEMS : MEENAKSHI_ITEMS).map((item) => getCurrentText(item));
                const allSelected = items.every((item) => selectedItems.has(item));
                const newSelected = new Set(selectedItems);
                if (allSelected) {
                  items.forEach((item) => newSelected.delete(item));
                } else {
                  items.forEach((item) => newSelected.add(item));
                }
                setSelectedItems(newSelected);
              }}
              className="select-all-improved"
            >
              {(weddingMode === "perumal" ? PERUMAL_ITEMS : MEENAKSHI_ITEMS).every((item) => selectedItems.has(getCurrentText(item))) ? "Deselect All" : "Select All"}
            </button>
          </div>
          {expandedCategories.has("Wedding") && (
            <div className="category-table-new">
              <table className="items-table">
                <thead>
                  <tr>
                    <th style={{ width: "50px", textAlign: "center" }}>Select</th>
                    <th>Item Description</th>
                    <th style={{ width: "80px", textAlign: "center" }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {(weddingMode === "perumal" ? PERUMAL_ITEMS : MEENAKSHI_ITEMS).map((item) => {
                    const editableItem = editableItems.get(item);
                    const currentText = getCurrentText(item);
                    const isSelected = selectedItems.has(currentText);
                    const hasChanges = editableItem && currentText !== editableItem.originalText;
                    return (
                      <tr
                        key={item}
                        className={isSelected ? "selected-row" : ""}
                      >
                        <td style={{ textAlign: "center" }}>
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={createToggleHandler(item)}
                            style={{
                              width: "16px",
                              height: "16px",
                              cursor: "pointer",
                            }}
                          />
                        </td>
                        <td>
                          <div className="editable-segments">
                            {editableItem?.parsedItem.segments.map((segment, index) => (
                              <span
                                key={`${item}-segment-${index}`}
                                className="segment"
                              >
                                {segment.isEditable ? (
                                  <input
                                    type="text"
                                    value={segment.text}
                                    onChange={createSegmentChangeHandler(item, index)}
                                    className={`editable-segment ${segment.type}`}
                                    title={`Edit ${segment.type}`}
                                    style={{
                                      minWidth: "40px",
                                      width: `${Math.max(40, segment.text.length * 8 + 10)}px`,
                                      padding: "2px 4px",
                                      border: "1px solid #e5e7eb",
                                      borderRadius: "3px",
                                      fontSize: "13px",
                                      background: "#f8fafc",
                                    }}
                                  />
                                ) : (
                                  <span className="static-text">{segment.text}</span>
                                )}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td style={{ textAlign: "center" }}>
                          {hasChanges && (
                            <button
                              type="button"
                              onClick={createResetHandler(item)}
                              title="Reset to original"
                              style={{
                                fontSize: "11px",
                                padding: "4px 8px",
                                borderRadius: "4px",
                                border: "1px solid #f59e0b",
                                background: "transparent",
                                color: "#f59e0b",
                                cursor: "pointer",
                                transition: "all 0.2s",
                              }}
                              onMouseEnter={(e) => {
                                e.currentTarget.style.background = "#fef3c7";
                              }}
                              onMouseLeave={(e) => {
                                e.currentTarget.style.background = "transparent";
                              }}
                            >
                              ↺
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
      <div className="template-footer">
        <div className="selected-count">Selected: {selectedItems.size} items</div>
        <button
          type="button"
          onClick={applyTemplate}
          disabled={selectedItems.size === 0}
          className="apply-template-btn"
        >
          Apply Selected Items ({selectedItems.size})
        </button>
      </div>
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
      <rect
        x="3"
        y="3"
        width="18"
        height="18"
        rx="2"
      />
      <path d="M7 7h10M7 12h6M7 17h8" />
    </svg>
  );
}
