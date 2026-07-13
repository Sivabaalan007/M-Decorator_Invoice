import React, { useEffect } from 'react';

type SnackVariant = 'success' | 'error' | 'info' | 'warning';

export interface SnackbarProps {
  open: boolean;
  message: string;
  variant?: SnackVariant;
  autoHideDuration?: number; // ms
  onClose?: () => void;
}

export default function Snackbar({ open, message, variant = 'info', autoHideDuration = 3000, onClose }: SnackbarProps) {
  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => onClose?.(), autoHideDuration);
    return () => window.clearTimeout(t);
  }, [open, autoHideDuration, onClose]);

  // ARIA: errors are assertive, others polite
  const ariaLive = variant === 'error' ? 'assertive' : 'polite';

  return (
    <div className={'snackbar-root' + (open ? ' open' : '')} aria-live={ariaLive}>
      <div className={`snackbar snackbar-${variant}`}>
        <span className="snackbar-icon" aria-hidden>
          {variant === 'success' && '✔'}
          {variant === 'error' && '✖'}
          {variant === 'info' && 'ℹ'}
          {variant === 'warning' && '!'}
        </span>
        <span className="snackbar-message">{message}</span>
        <button className="snackbar-close" onClick={onClose} aria-label="Close notification">
          ×
        </button>
      </div>
    </div>
  );
}
