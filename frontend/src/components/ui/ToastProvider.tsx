'use client';

import {
  createContext,
  useCallback,
  useState,
  type ReactNode,
} from 'react';
import { CheckCircle, XCircle, Info, AlertTriangle, X } from 'lucide-react';
import { generateId } from '@/lib/utils';
import styles from './Toast.module.css';

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  message: string;
  duration?: number;
}

interface ToastContextValue {
  toast: (options: Omit<ToastItem, 'id'>) => void;
}

export const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback((options: Omit<ToastItem, 'id'>) => {
    const id = generateId();
    const item: ToastItem = { id, duration: 3000, ...options };

    setToasts((prev) => {
      const next = [...prev, item];
      // Max 3 visible — remove oldest
      return next.length > 3 ? next.slice(next.length - 3) : next;
    });

    setTimeout(() => dismiss(id), item.duration);
  }, [dismiss]);

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div className="toast-container" aria-live="polite">
        {toasts.map((t) => (
          <ToastItem key={t.id} item={t} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

function ToastItem({ item, onDismiss }: { item: ToastItem; onDismiss: (id: string) => void }) {
  const Icon =
    item.type === 'success'
      ? CheckCircle
      : item.type === 'error'
      ? XCircle
      : item.type === 'warning'
      ? AlertTriangle
      : Info;

  return (
    <div
      className={`${styles.toast} ${styles[`toast-${item.type}`]}`}
      role="alert"
    >
      <Icon size={16} className={styles.icon} />
      <span className={styles.message}>{item.message}</span>
      <button
        className={styles.closeBtn}
        onClick={() => onDismiss(item.id)}
        aria-label="Dismiss notification"
      >
        <X size={14} />
      </button>
    </div>
  );
}
