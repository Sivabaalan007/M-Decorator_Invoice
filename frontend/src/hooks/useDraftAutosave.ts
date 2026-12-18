import { useCallback, useEffect, useRef, useState } from 'react';
import type { UseFormReset, UseFormWatch } from 'react-hook-form';

const DRAFT_KEY = 'mdecorator:invoice-draft:v1';
const SAVE_DEBOUNCE_MS = 1500;

interface DraftEnvelope<T> {
  savedAt: string;
  data: T;
}

function hasMeaningfulContent(data: Record<string, any>): boolean {
  const items = data.items;
  const hasItem = Array.isArray(items) && items.some((it) => String(it?.description || '').trim());
  const hasClient = String(data.client?.name || '').trim() || String(data.client?.phone || '').trim();
  const hasNotes = String(data.notes || '').trim();
  // Receipts have no line items or client name by default, so payment info must also
  // count as meaningful content or receipt drafts never get autosaved.
  const hasPayment = Boolean(data.payment?.amount) || String(data.payment?.date || '').trim();
  return Boolean(hasItem || hasClient || hasNotes || hasPayment);
}

function readDraft<T>(): DraftEnvelope<T> | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DraftEnvelope<T>;
    if (!parsed?.data || !hasMeaningfulContent(parsed.data as Record<string, any>)) return null;
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Debounced localStorage draft autosave for a react-hook-form instance.
 * Detects an existing draft on mount (without applying it) so the caller can
 * prompt the user before overwriting in-progress form state.
 */
export function useDraftAutosave<T extends Record<string, any>>(
  watch: UseFormWatch<T>,
  reset: UseFormReset<T>
) {
  const [pendingDraft, setPendingDraft] = useState<DraftEnvelope<T> | null>(() => readDraft<T>());
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const timerRef = useRef<number | null>(null);
  const suppressNextSaveRef = useRef(false);

  useEffect(() => {
    const subscription = watch((values) => {
      if (suppressNextSaveRef.current) {
        suppressNextSaveRef.current = false;
        return;
      }
      if (timerRef.current) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        try {
          if (hasMeaningfulContent(values as Record<string, any>)) {
            const envelope: DraftEnvelope<T> = { savedAt: new Date().toISOString(), data: values as T };
            localStorage.setItem(DRAFT_KEY, JSON.stringify(envelope));
            setLastSavedAt(new Date());
          }
        } catch {
          // localStorage unavailable or full; autosave is best-effort only.
        }
      }, SAVE_DEBOUNCE_MS);
    });
    return () => {
      subscription.unsubscribe();
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [watch]);

  const restoreDraft = useCallback(() => {
    if (pendingDraft) {
      suppressNextSaveRef.current = true;
      reset(pendingDraft.data);
      setLastSavedAt(new Date(pendingDraft.savedAt));
    }
    setPendingDraft(null);
  }, [pendingDraft, reset]);

  const discardDraft = useCallback(() => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {
      // ignore
    }
    setPendingDraft(null);
  }, []);

  const clearDraft = useCallback(() => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {
      // ignore
    }
    setLastSavedAt(null);
  }, []);

  return {
    draftAvailable: pendingDraft !== null,
    draftSavedAt: pendingDraft?.savedAt ?? null,
    restoreDraft,
    discardDraft,
    clearDraft,
    lastSavedAt,
  };
}
