/**
 * Toast — transient confirmation. There is exactly ONE aria-live="polite" region for the
 * whole app (Stage 2 requirement), not one per message; new messages replace the region's
 * content so screen readers announce them politely. Messages auto-dismiss after 2s
 * (docs/MOTION.md). Exposed through a context so any feature can call `toast(message)`.
 */
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';

interface ToastValue {
  toast: (message: string) => void;
}

const ToastContext = createContext<ToastValue | null>(null);

const TOAST_MS = 2000;

export function ToastProvider({ children }: { children: ReactNode }): React.JSX.Element {
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const toast = useCallback((next: string) => {
    setMessage(next);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setMessage(null), TOAST_MS);
  }, []);

  return (
    <ToastContext value={{ toast }}>
      {children}
      {/* Single polite live region, always present, positioned bottom-centre. */}
      <div
        aria-live="polite"
        aria-atomic="true"
        style={{
          position: 'fixed',
          left: '50%',
          bottom: 'var(--space-6)',
          transform: 'translateX(-50%)',
          zIndex: 'var(--z-toast)',
          pointerEvents: 'none',
        }}
      >
        {message ? <div className="toast">{message}</div> : null}
      </div>
    </ToastContext>
  );
}

export function useToast(): ToastValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within a ToastProvider');
  return ctx;
}
