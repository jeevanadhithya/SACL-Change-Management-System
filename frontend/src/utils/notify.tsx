import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, X } from 'lucide-react';

export interface ToastItem {
  id: string;
  type: 'success' | 'error';
  message: string;
  durationMs: number;
}

type ToastListener = (toasts: ToastItem[]) => void;

let activeToasts: ToastItem[] = [];
const listeners = new Set<ToastListener>();
const timers = new Map<string, ReturnType<typeof setTimeout>>();

function emitToasts() {
  const snapshot = [...activeToasts];
  listeners.forEach((listener) => listener(snapshot));
}

export function dismissToast(id: string) {
  const timer = timers.get(id);
  if (timer) {
    clearTimeout(timer);
    timers.delete(id);
  }
  activeToasts = activeToasts.filter((t) => t.id !== id);
  emitToasts();
}

function pushToast(type: 'success' | 'error', message: string, durationMs: number) {
  const text = (message || '').trim();
  if (!text) return;

  const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const item: ToastItem = { id, type, message: text, durationMs };
  activeToasts = [item, ...activeToasts].slice(0, 4);
  emitToasts();

  const timer = setTimeout(() => {
    dismissToast(id);
  }, durationMs);
  timers.set(id, timer);
}

/**
 * Displays a top-right green success toast notification with a check symbol
 * that automatically vanishes after a short duration.
 */
export function notifySuccess(message: string) {
  pushToast('success', message, 3600);
}

/**
 * Displays a top-right red error/warning toast notification with a warning symbol
 * that automatically vanishes after a short duration.
 */
export function notifyError(message: string) {
  pushToast('error', message, 4400);
}

/**
 * Self-contained top-right Toast container (zero external dependency required).
 */
export function Toaster() {
  const [toasts, setToasts] = useState<ToastItem[]>(activeToasts);

  useEffect(() => {
    const listener: ToastListener = (next) => setToasts(next);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-label="Notifications"
      className="fixed top-4 right-4 z-[100] flex flex-col gap-2 w-full max-w-sm pointer-events-none px-4 sm:px-0 no-print"
    >
      {toasts.map((item) => {
        const isSuccess = item.type === 'success';
        return (
          <div
            key={item.id}
            role={isSuccess ? 'status' : 'alert'}
            className={`pointer-events-auto flex items-start gap-3 px-4 py-3 rounded-xl border shadow-[0_10px_28px_rgba(16,24,40,0.14)] transition-all ${
              isSuccess
                ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                : 'bg-red-50 border-red-300 text-red-950'
            }`}
          >
            {isSuccess ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            )}
            <p className="flex-1 text-xs font-semibold leading-5 break-words">{item.message}</p>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => dismissToast(item.id)}
              className={`w-6 h-6 -mr-1 -mt-0.5 rounded-lg flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                isSuccess
                  ? 'text-emerald-700 hover:bg-emerald-100'
                  : 'text-red-700 hover:bg-red-100'
              }`}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
