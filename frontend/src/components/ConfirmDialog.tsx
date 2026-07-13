import React, { useEffect, useRef } from 'react';

export interface ConfirmDialogProps {
  open: boolean;
  title?: string;
  message: string | React.ReactNode;
  confirmText?: string;
  cancelText?: string;
  destructive?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export default function ConfirmDialog({
  open,
  title = 'Confirm',
  message,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  destructive = false,
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  const cancelBtnRef = useRef<HTMLButtonElement | null>(null);
  const confirmBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    // Focus the confirm button by default for quick Enter confirmation
    const t = setTimeout(() => confirmBtnRef.current?.focus(), 0);
    return () => clearTimeout(t);
  }, [open]);

  if (!open) return null;

  return (
    <div className="modal-overlay">
      <dialog open className="modal-dialog" aria-labelledby="confirm-title" aria-describedby="confirm-message">
        <div className="modal-header">
          <h4 id="confirm-title">{title}</h4>
          <button type="button" className="modal-close" onClick={onCancel} aria-label="Close">
            ×
          </button>
        </div>
        <div className="modal-body">
          <div id="confirm-message" className="modal-message">
            {typeof message === 'string' ? <p>{message}</p> : message}
          </div>
        </div>
        <div className="modal-actions">
          <button ref={cancelBtnRef} type="button" className="btn-secondary" onClick={onCancel}>
            {' '}
            {cancelText}{' '}
          </button>
          <button
            ref={confirmBtnRef}
            type="button"
            className={destructive ? 'btn-danger' : 'btn-primary'}
            onClick={onConfirm}
            onKeyDown={(e) => {
              if (e.key === 'Enter') onConfirm();
              if (e.key === 'Escape') onCancel();
            }}
          >
            {confirmText}
          </button>
        </div>
      </dialog>
    </div>
  );
}
