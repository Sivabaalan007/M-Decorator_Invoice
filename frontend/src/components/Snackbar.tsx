import React, { useEffect } from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';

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

  const ariaLive = variant === 'error' ? 'assertive' : 'polite';

  return (
    <div className={'snackbar-root' + (open ? ' open' : '')} aria-live={ariaLive}>
      <div className={`snackbar snackbar-${variant}`}>
        <span className="snackbar-icon" aria-hidden>
          {variant === 'success' && <CheckCircle2 size={16} />}
          {variant === 'error' && <XCircle size={16} />}
          {variant === 'info' && <Info size={16} />}
          {variant === 'warning' && <AlertTriangle size={16} />}
        </span>
        <span className="snackbar-message">{message}</span>
        <button type="button" className="snackbar-close" onClick={onClose} aria-label="Close notification">
          <X size={15} aria-hidden />
        </button>
      </div>
    </div>
  );
}
