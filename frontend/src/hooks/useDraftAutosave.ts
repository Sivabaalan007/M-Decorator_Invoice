import { useCallback, useEffect, useRef, useState } from 'react';
import type { UseFormReset, UseFormWatch } from 'react-hook-form';
import { auth } from '../auth/firebase';

const DRAFT_KEY_PREFIX = 'mdecorator:invoice-draft:v1';
const SAVE_DEBOUNCE_MS = 1500;

function getDraftStorageKey(): string {
  const uid = auth?.currentUser?.uid;
  return uid ? `${DRAFT_KEY_PREFIX}:${uid}` : DRAFT_KEY_PREFIX;
}

interface DraftEnvelope<T, P = unknown> {
  savedAt: string;
  data: T;
  pkg?: P;
}

function hasMeaningfulPackageContent(pkg: unknown): boolean {
  if (!pkg || typeof pkg !== 'object') return false;
  const p = pkg as { pkgTouched?: boolean; pkgSets?: Array<{ items?: unknown[]; entries?: unknown[] }> };
  if (typeof p.pkgTouched === 'boolean') {
    return p.pkgTouched && Array.isArray(p.pkgSets) && p.pkgSets.length > 0;
  }
  return Array.isArray(p.pkgSets) && p.pkgSets.length > 0;
}

function hasMeaningfulContent(data: Record<string, any>, pkg?: unknown): boolean {
  const items = data.items;
  const hasItem = Array.isArray(items) && items.some((it) => String(it?.description || '').trim());
  const hasClient = String(data.client?.name || '').trim() || String(data.client?.phone || '').trim();
  const hasNotes = String(data.notes || '').trim();
  // Receipts have no line items or client name by default, so payment info must also
  // count as meaningful content or receipt drafts never get autosaved.
  const hasPayment = Boolean(data.payment?.amount) || String(data.payment?.date || '').trim();
  return Boolean(hasItem || hasClient || hasNotes || hasPayment || hasMeaningfulPackageContent(pkg));
}

function readDraft<T, P>(): DraftEnvelope<T, P> | null {
  try {
    const raw = localStorage.getItem(getDraftStorageKey());
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DraftEnvelope<T, P>;
    if (!parsed?.data || !hasMeaningfulContent(parsed.data as Record<string, any>, parsed.pkg)) return null;
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Debounced localStorage draft autosave for a react-hook-form instance + optional Packages tab state.
 * Detects an existing draft on mount (without applying it) so the caller can
 * prompt the user before overwriting in-progress form state.
 */
export function useDraftAutosave<T extends Record<string, any>, P = unknown>(
  watch: UseFormWatch<T>,
  reset: UseFormReset<T>,
  getValues: () => T,
  pkgState?: P,
  onRestorePkg?: (pkg: P | undefined, data: T) => void
) {
  const [pendingDraft, setPendingDraft] = useState<DraftEnvelope<T, P> | null>(() => readDraft<T, P>());
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const timerRef = useRef<number | null>(null);
  const suppressNextSaveRef = useRef(false);
  const restoredPkgJsonRef = useRef<string | null>(null);
  const pkgRef = useRef<P | undefined>(pkgState);
  const isFirstPkgEffectRef = useRef(true);
  pkgRef.current = pkgState;

  const scheduleSave = useCallback(
    (values: T) => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        try {
          if (hasMeaningfulContent(values as Record<string, any>, pkgRef.current)) {
            const envelope: DraftEnvelope<T, P> = {
              savedAt: new Date().toISOString(),
              data: values,
              ...(pkgRef.current !== undefined ? { pkg: pkgRef.current } : {}),
            };
            localStorage.setItem(getDraftStorageKey(), JSON.stringify(envelope));
            setLastSavedAt(new Date());
          }
        } catch {
          // localStorage unavailable or full; autosave is best-effort only.
        }
      }, SAVE_DEBOUNCE_MS);
    },
    []
  );

  useEffect(() => {
    const subscription = watch((values) => {
      if (suppressNextSaveRef.current) {
        suppressNextSaveRef.current = false;
        return;
      }
      scheduleSave(values as T);
    });
    return () => {
      subscription.unsubscribe();
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [watch, scheduleSave]);

  // Also autosave when Packages tab state changes
  useEffect(() => {
    if (isFirstPkgEffectRef.current) {
      isFirstPkgEffectRef.current = false;
      return;
    }
    if (pkgState === undefined) return;
    if (restoredPkgJsonRef.current !== null) {
      const serialized = JSON.stringify(pkgState);
      if (serialized === restoredPkgJsonRef.current) {
        restoredPkgJsonRef.current = null;
        return;
      }
      restoredPkgJsonRef.current = null;
    }
    scheduleSave(getValues());
  }, [pkgState, getValues, scheduleSave]);

  const restoreDraft = useCallback(() => {
    if (pendingDraft) {
      suppressNextSaveRef.current = true;
      restoredPkgJsonRef.current = pendingDraft.pkg !== undefined ? JSON.stringify(pendingDraft.pkg) : null;
      reset(pendingDraft.data);
      onRestorePkg?.(pendingDraft.pkg, pendingDraft.data);
      setLastSavedAt(new Date(pendingDraft.savedAt));
    }
    setPendingDraft(null);
  }, [pendingDraft, reset, onRestorePkg]);

  const discardDraft = useCallback(() => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    try {
      localStorage.removeItem(getDraftStorageKey());
      localStorage.removeItem(DRAFT_KEY_PREFIX);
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
      localStorage.removeItem(getDraftStorageKey());
      localStorage.removeItem(DRAFT_KEY_PREFIX);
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
