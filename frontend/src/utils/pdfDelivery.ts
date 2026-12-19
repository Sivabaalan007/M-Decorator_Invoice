export const PDF_REQUEST_TIMEOUT_MS = 65000;

export interface PlatformInfo {
  isAppleTouch: boolean;
  isSafariFamily: boolean;
  isStandalonePwa: boolean;
}

export function detectPlatform(): PlatformInfo {
  if (typeof navigator === 'undefined' || typeof window === 'undefined') {
    return { isAppleTouch: false, isSafariFamily: false, isStandalonePwa: false };
  }
  const ua = navigator.userAgent || '';
  const isAppleTouch =
    /iP(ad|hone|od)/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isSafariFamily =
    /^((?!chrome|android).)*safari/i.test(ua) || /CriOS|FxiOS|EdgiOS/i.test(ua);
  const isStandalonePwa =
    window.matchMedia?.('(display-mode: standalone)').matches === true ||
    Boolean((navigator as { standalone?: boolean }).standalone);

  return { isAppleTouch, isSafariFamily, isStandalonePwa };
}

/**
 * On iOS/iPadOS browser tabs, opening an empty window synchronously inside the tap
 * gesture lets us navigate it to the PDF Blob URL after the async API call completes.
 * Avoids SFSafariViewController trap in standalone PWA mode.
 */
export function openPdfPlaceholder(platform: PlatformInfo): Window | null {
  if (!platform.isAppleTouch || !platform.isSafariFamily || platform.isStandalonePwa) {
    return null;
  }
  const popup = window.open('', '_blank');
  if (popup) {
    try {
      popup.document.title = 'Preparing PDF…';
      popup.document.body.innerHTML = `
        <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100dvh;font-family:-apple-system,BlinkMacSystemFont,sans-serif;background:rgba(250,247,240,0.95);">
          <div style="border:6px solid #e6dfd2;border-top:6px solid #c9a227;border-radius:50%;width:52px;height:52px;animation:spin 1s linear infinite;"></div>
          <div style="margin-top:18px;font-size:1.1rem;color:#231e19;">Generating PDF, please wait…</div>
          <style>@keyframes spin {0%{transform:rotate(0deg);}100%{transform:rotate(360deg);}}</style>
        </div>
      `;
    } catch {
      // Cross-origin or blocked DOM write; safe to ignore.
    }
  }
  return popup;
}

export function closePdfPlaceholder(popup: Window | null): void {
  if (popup && !popup.closed) {
    try {
      popup.close();
    } catch {
      // ignore
    }
  }
}

export function base64ToPdfBlob(base64Data: string): Blob {
  const byteCharacters = atob(base64Data);
  const bytes = new Uint8Array(byteCharacters.length);
  for (let i = 0; i < byteCharacters.length; i++) {
    bytes[i] = byteCharacters.charCodeAt(i);
  }
  return new Blob([bytes], { type: 'application/pdf' });
}

export function triggerPdfDownload(
  blob: Blob,
  filename: string,
  popupRef: Window | null = null,
  platform: PlatformInfo = detectPlatform()
): void {
  const url = URL.createObjectURL(blob);

  if (platform.isAppleTouch && platform.isSafariFamily && popupRef && !popupRef.closed) {
    popupRef.location.href = url;
    // Keep Blob URL alive long enough for iOS PDF viewer's Share / Save to Files menu.
    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    return;
  }

  closePdfPlaceholder(popupRef);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener noreferrer';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
    a.remove();
  }, 4000);
}

export type ShareAttemptResult = 'shared' | 'cancelled' | 'unsupported' | 'gesture-expired';

export async function trySharePdfFile(file: File, shareText: string): Promise<ShareAttemptResult> {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
    return 'unsupported';
  }
  let canShareFile = true;
  if (typeof navigator.canShare === 'function') {
    try {
      canShareFile = navigator.canShare({ files: [file] });
    } catch {
      canShareFile = false;
    }
  }
  if (!canShareFile) {
    return 'unsupported';
  }
  try {
    await navigator.share({
      files: [file],
      title: file.name,
      text: shareText,
    });
    return 'shared';
  } catch (err: unknown) {
    if (err instanceof Error && err.name === 'AbortError') {
      return 'cancelled';
    }
    // On mobile browsers, async network fetch can consume the user gesture window (NotAllowedError).
    return 'gesture-expired';
  }
}
