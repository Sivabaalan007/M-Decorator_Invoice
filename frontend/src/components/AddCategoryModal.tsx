import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

export interface AddCategoryModalProps {
  open: boolean;
  defaultName: string;
  existingNames: string[];
  title?: string;
  onCancel: () => void;
  onSubmit: (name: string) => void;
}

export default function AddCategoryModal({
  open,
  defaultName,
  existingNames,
  title = 'Add Category',
  onCancel,
  onSubmit,
}: AddCategoryModalProps) {
  const [name, setName] = useState(defaultName);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setName(defaultName);
    setError(null);
    const t = setTimeout(() => inputRef.current?.focus(), 0);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      clearTimeout(t);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, defaultName, onCancel]);

  const validate = (raw: string) => {
    const val = raw.trim();
    if (!val) return 'Please enter a category name.';
    if (existingNames.some((c) => c.toLowerCase() === val.toLowerCase())) return 'Category already exists.';
    return null;
  };

  const handleSubmit = () => {
    const err = validate(name);
    if (err) {
      setError(err);
      return;
    }
    onSubmit(name.trim());
  };

  if (!open) return null;

  return (
    <div
      className="modal-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <dialog open className="modal-dialog" aria-labelledby="add-category-title">
        <div className="modal-header">
          <h4 id="add-category-title">{title}</h4>
          <button type="button" className="modal-close" onClick={onCancel} aria-label="Close">
            <X size={18} aria-hidden />
          </button>
        </div>
        <div className="modal-body">
          <label className="modal-label">
            Category name
            <input
              ref={inputRef}
              type="text"
              lang="en-IN"
              spellCheck={true}
              autoCorrect="on"
              autoCapitalize="words"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSubmit();
              }}
              placeholder="e.g., Entrance, Reception"
              className="modal-input"
            />
          </label>
          {error ? (
            <div className="modal-error" role="alert">
              {error}
            </div>
          ) : null}
        </div>
        <div className="modal-actions">
          <button type="button" className="btn-secondary" onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className="btn-primary" onClick={handleSubmit}>
            Add
          </button>
        </div>
      </dialog>
    </div>
  );
}
