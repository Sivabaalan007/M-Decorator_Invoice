import React, { useEffect } from 'react';
import { Download, Share2, X } from 'lucide-react';
import { triggerPdfDownload } from '../utils/pdfDelivery';

export interface ShareReadyModalProps {
  file: File | null;
  docLabel?: string;
  onClose: () => void;
  onShared?: () => void;
  onDownloadFallback?: () => void;
  showSnack?: (message: string, variant?: 'success' | 'error' | 'info' | 'warning') => void;
}

export default function ShareReadyModal({
  file,
  docLabel = 'document',
  onClose,
  onShared,
  onDownloadFallback,
  showSnack,
}: ShareReadyModalProps) {
  useEffect(() => {
    if (!file) return;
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
  }, [file, onClose]);

  if (!file) return null;

  const handleShareNow = async () => {
    if (!navigator.share) {
      triggerPdfDownload(file, file.name);
      onDownloadFallback?.();
      showSnack?.('Direct sharing is unavailable on this browser. PDF downloaded instead.', 'info');
      onClose();
      return;
    }

    try {
      await navigator.share({
        files: [file],
        title: file.name,
        text: `Please find attached your ${docLabel} from M DECORATOR. Kindly review and let us know if you have any questions.`,
      });
      onShared?.();
      showSnack?.('Shared successfully.', 'success');
      onClose();
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') {
        onClose();
        return;
      }
      triggerPdfDownload(file, file.name);
      onDownloadFallback?.();
      showSnack?.('Could not open share sheet. PDF downloaded instead.', 'warning');
      onClose();
    }
  };

  const handleDownloadInstead = () => {
    triggerPdfDownload(file, file.name);
    onDownloadFallback?.();
    showSnack?.('PDF downloaded successfully.', 'success');
    onClose();
  };

  return (
    <div
      className="modal-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <dialog open className="modal-dialog share-ready-dialog" aria-labelledby="share-ready-title">
        <div className="modal-header">
          <h4 id="share-ready-title">Document Ready to Share</h4>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
            <X size={18} aria-hidden />
          </button>
        </div>
        <div className="modal-body" style={{ textAlign: 'center' }}>
          <p style={{ margin: '4px 0 0', color: 'var(--muted)', fontSize: '14px', lineHeight: 1.5 }}>
            Your PDF is ready. Tap below to share it directly via WhatsApp, Email, or save it to your device.
          </p>
        </div>
        <div className="modal-actions share-ready-actions">
          <button type="button" className="btn-secondary" onClick={handleDownloadInstead}>
            <Download size={16} aria-hidden /> Download
          </button>
          <button type="button" className="btn-primary" onClick={handleShareNow}>
            <Share2 size={16} aria-hidden /> Share Now
          </button>
        </div>
      </dialog>
    </div>
  );
}
