import React, { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';

export interface ToastItem {
  id: string;
  type: 'success' | 'error';
  message: string;
  durationMs: number;
}

type ToastListener = (toasts: ToastItem[]) => void;

interface ToastTimerMeta {
  timeoutId: ReturnType<typeof setTimeout> | null;
  startedAt: number;
  remainingMs: number;
  paused: boolean;
}

let activeToasts: ToastItem[] = [];
const listeners = new Set<ToastListener>();
const timerMeta = new Map<string, ToastTimerMeta>();

function emitToasts() {
  const snapshot = [...activeToasts];
  listeners.forEach((listener) => listener(snapshot));
}

function clearToastTimer(id: string) {
  const meta = timerMeta.get(id);
  if (meta?.timeoutId) {
    clearTimeout(meta.timeoutId);
  }
  timerMeta.delete(id);
}

export function dismissToast(id: string) {
  clearToastTimer(id);
  activeToasts = activeToasts.filter((t) => t.id !== id);
  emitToasts();
}

function scheduleDismiss(id: string, delayMs: number) {
  const meta = timerMeta.get(id);
  if (!meta) return;
  if (meta.timeoutId) {
    clearTimeout(meta.timeoutId);
  }
  meta.startedAt = Date.now();
  meta.remainingMs = delayMs;
  meta.paused = false;
  meta.timeoutId = setTimeout(() => {
    dismissToast(id);
  }, Math.max(0, delayMs));
}

export function pauseToast(id: string) {
  const meta = timerMeta.get(id);
  if (!meta || meta.paused) return;
  if (meta.timeoutId) {
    clearTimeout(meta.timeoutId);
    meta.timeoutId = null;
  }
  const elapsed = Date.now() - meta.startedAt;
  meta.remainingMs = Math.max(0, meta.remainingMs - elapsed);
  meta.paused = true;
}

export function resumeToast(id: string) {
  const meta = timerMeta.get(id);
  if (!meta || !meta.paused) return;
  scheduleDismiss(id, meta.remainingMs);
}

function pushToast(type: 'success' | 'error', message: string, durationMs: number) {
  const text = (message || '').trim();
  if (!text) return;

  if (activeToasts.some((t) => t.type === type && t.message === text)) {
    return;
  }

  const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const item: ToastItem = { id, type, message: text, durationMs };
  activeToasts = [item, ...activeToasts].slice(0, 4);
  timerMeta.set(id, {
    timeoutId: null,
    startedAt: Date.now(),
    remainingMs: durationMs,
    paused: false,
  });
  scheduleDismiss(id, durationMs);
  emitToasts();
}

/**
 * Displays a top-right solid green success toast notification with a white circle
 * check icon and bottom countdown loading bar.
 */
export function notifySuccess(message: string) {
  pushToast('success', message, 3600);
}

/**
 * Displays a top-right solid coral-red error toast notification with a white circle
 * exclamation icon and bottom countdown loading bar.
 */
export function notifyError(message: string) {
  pushToast('error', message, 4800);
}

function ExclamationGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} fill="none" aria-hidden="true">
      <path
        d="M8 3.6v5.2"
        stroke="currentColor"
        strokeWidth="2.3"
        strokeLinecap="round"
      />
      <circle cx="8" cy="11.9" r="1.25" fill="currentColor" />
    </svg>
  );
}

function ToastCard({ item }: { item: ToastItem }) {
  const [paused, setPaused] = useState(false);
  const isSuccess = item.type === 'success';

  return (
    <div
      role={isSuccess ? 'status' : 'alert'}
      onMouseEnter={() => {
        setPaused(true);
        pauseToast(item.id);
      }}
      onMouseLeave={() => {
        setPaused(false);
        resumeToast(item.id);
      }}
      className={`toast-enter pointer-events-auto relative overflow-hidden rounded-[6px] shadow-[0_8px_22px_rgba(16,24,40,0.22)] text-white w-fit max-w-full ${
        isSuccess ? 'bg-[#1EA72D]' : 'bg-[#E3644B]'
      }`}
    >
      <div className="flex items-center gap-2.5 pl-3 pr-2 py-2.5">
        <span
          className={`w-[20px] h-[20px] rounded-full bg-white flex items-center justify-center shrink-0 shadow-xs ${
            isSuccess ? 'text-[#1EA72D]' : 'text-[#E3644B]'
          }`}
        >
          {isSuccess ? (
            <Check className="w-3 h-3" strokeWidth={3.2} />
          ) : (
            <ExclamationGlyph className="w-3.5 h-3.5" />
          )}
        </span>

        <p className="text-[13px] font-medium leading-[1.35] tracking-[-0.005em] text-white break-words">
          {item.message}
        </p>

        <button
          type="button"
          aria-label="Dismiss notification"
          onClick={() => dismissToast(item.id)}
          className="w-6 h-6 shrink-0 rounded flex items-center justify-center text-white/80 hover:text-white hover:bg-white/15 transition-colors cursor-pointer ml-0.5"
        >
          <X className="w-3.5 h-3.5" strokeWidth={2.5} />
        </button>
      </div>

      {/* Animated Countdown Loading Bar */}
      <div className="h-[3px] w-full bg-white/25 overflow-hidden" aria-hidden="true">
        <div
          className="toast-progress-bar h-full w-full bg-white/85"
          style={{
            animationDuration: `${item.durationMs}ms`,
            animationPlayState: paused ? 'paused' : 'running',
          }}
        />
      </div>
    </div>
  );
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
      className="fixed top-[72px] right-4 z-[120] flex flex-col items-end gap-2 max-w-[calc(100vw-2rem)] sm:max-w-[380px] pointer-events-none no-print"
    >
      {toasts.map((item) => (
        <ToastCard key={item.id} item={item} />
      ))}
    </div>
  );
}
