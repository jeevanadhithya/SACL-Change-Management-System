import { useEffect, useRef } from 'react';

/**
 * Silently persists form edits in the background without displaying UI indicators.
 * Flushes pending edits on unmount so print views and tab switches never lose data.
 */
export function useSilentFormAutoSave<T>({
  form,
  externalData,
  readOnly,
  onSyncExternal,
  onSilentSave,
  onDraftChange,
  delayMs = 500,
}: {
  form: T;
  externalData: T;
  readOnly: boolean;
  onSyncExternal: (next: T) => void;
  onSilentSave?: (latest: T) => Promise<void>;
  onDraftChange?: (latest: T) => void;
  delayMs?: number;
}) {
  const latestFormRef = useRef<T>(form);
  latestFormRef.current = form;

  const onSilentSaveRef = useRef(onSilentSave);
  onSilentSaveRef.current = onSilentSave;

  const onSyncExternalRef = useRef(onSyncExternal);
  onSyncExternalRef.current = onSyncExternal;

  const onDraftChangeRef = useRef(onDraftChange);
  onDraftChangeRef.current = onDraftChange;

  const readOnlyRef = useRef(readOnly);
  readOnlyRef.current = readOnly;

  const lastSavedJsonRef = useRef<string>(JSON.stringify(externalData));
  const pendingExternalSyncJsonRef = useRef<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Sync external data into local state only when it did not originate from our own save
  useEffect(() => {
    const incomingJson = JSON.stringify(externalData);
    if (incomingJson !== lastSavedJsonRef.current) {
      lastSavedJsonRef.current = incomingJson;
      pendingExternalSyncJsonRef.current = incomingJson;
      onSyncExternalRef.current(externalData);
    }
  }, [externalData]);

  // Notify parent of latest draft and schedule debounced silent save
  useEffect(() => {
    if (readOnly) {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      return;
    }

    const currentJson = JSON.stringify(form);
    if (pendingExternalSyncJsonRef.current !== null) {
      if (currentJson === pendingExternalSyncJsonRef.current) {
        pendingExternalSyncJsonRef.current = null;
      }
      return;
    }

    if (currentJson === lastSavedJsonRef.current) return;

    onDraftChangeRef.current?.(form);

    if (!onSilentSaveRef.current) return;

    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }

    timerRef.current = setTimeout(() => {
      const snapshot = latestFormRef.current;
      const snapshotJson = JSON.stringify(snapshot);
      if (snapshotJson === lastSavedJsonRef.current) return;
      lastSavedJsonRef.current = snapshotJson;
      void onSilentSaveRef.current?.(snapshot).catch(() => {
        // Reset marker on failure so a subsequent edit retries cleanly
        lastSavedJsonRef.current = '';
      });
    }, delayMs);

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [form, readOnly, delayMs]);

  // Flush any unsaved edits immediately on unmount (e.g. switching tabs or closing)
  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      if (readOnlyRef.current || !onSilentSaveRef.current) return;
      if (pendingExternalSyncJsonRef.current !== null) return;
      const snapshot = latestFormRef.current;
      const snapshotJson = JSON.stringify(snapshot);
      if (snapshotJson !== lastSavedJsonRef.current) {
        lastSavedJsonRef.current = snapshotJson;
        void onSilentSaveRef.current(snapshot).catch(() => {
          // Ignore unmount save errors silently
        });
      }
    };
  }, []);
}
