import React, { useEffect } from 'react';
import clsx from 'clsx';

type ToastType = 'error' | 'info';

export interface ToastMessage {
  id: string;
  message: string;
  type?: ToastType;
}

interface ToastProps {
  toast: ToastMessage;
  onDismiss: (id: string) => void;
  duration?: number;
}

const Toast: React.FC<ToastProps> = ({ toast, onDismiss, duration = 4200 }) => {
  useEffect(() => {
    const timer = setTimeout(() => onDismiss(toast.id), duration);
    return () => clearTimeout(timer);
  }, [toast.id, onDismiss, duration]);

  const tone = toast.type === 'info' ? 'info' : 'error';

  return (
    <div
      className={clsx(
        'pointer-events-auto flex items-start gap-3 rounded-[var(--radius-md)] px-4 py-3 shadow-xl border backdrop-blur',
        tone === 'error'
          ? 'bg-[rgba(255,77,0,0.1)] border-[rgba(255,77,0,0.4)] text-[var(--color-secondary)]'
          : 'bg-[rgba(0,240,255,0.1)] border-[rgba(0,240,255,0.4)] text-[var(--color-primary)]',
      )}
    >
      <div className="text-sm leading-snug font-mono break-words flex-1">{toast.message}</div>
      <button
        onClick={() => onDismiss(toast.id)}
        className="text-xs uppercase tracking-[0.2em] font-bold text-[var(--color-text-muted)] hover:text-[var(--color-text)] transition-colors"
        aria-label="Dismiss toast"
      >
        Close
      </button>
    </div>
  );
};

interface ToastStackProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export const ToastStack: React.FC<ToastStackProps> = ({ toasts, onDismiss }) => {
  if (!toasts.length) return null;
  return (
    <div className="fixed bottom-4 right-4 z-[9999] flex flex-col gap-3 max-w-sm w-[90vw] md:w-[360px]">
      {toasts.map(toast => (
        <Toast key={toast.id} toast={toast} onDismiss={onDismiss} />
      ))}
    </div>
  );
};
