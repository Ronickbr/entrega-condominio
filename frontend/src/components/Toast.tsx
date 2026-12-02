import { createContext, useContext, useState, ReactNode, useCallback, useMemo, useEffect, useRef } from 'react';
import { CheckCircle, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';

interface Toast {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message?: string;
}

interface ToastContextType {
  showToast: (type: Toast['type'], title: string, message?: string) => void;
  hideToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  const hideToast = useCallback((id: string) => {
    const timer = timers.current.get(id);
    if (timer) clearTimeout(timer);
    timers.current.delete(id);
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (type: Toast['type'], title: string, message?: string) => {
      const id = Math.random().toString(36).substr(2, 9);
      setToasts((prev) => [...prev, { id, type, title, message }]);
      timers.current.set(id, setTimeout(() => hideToast(id), 5000));
    },
    [hideToast]
  );

  useEffect(() => {
    const activeTimers = timers.current;
    return () => { activeTimers.forEach(clearTimeout); activeTimers.clear(); };
  }, []);
  const actions = useMemo(() => ({ showToast, hideToast }), [showToast, hideToast]);

  return (
    <ToastContext.Provider value={actions}>
      {children}
      <ToastContainer toasts={toasts} hideToast={hideToast} />
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast deve ser usado dentro de ToastProvider');
  }
  return context;
}

function ToastContainer({ toasts, hideToast }: { toasts: Toast[]; hideToast: (id: string) => void }) {

  const iconConfig = {
    success: {
      icon: <CheckCircle size={18} className="text-success" aria-hidden="true" />,
      bg: 'bg-success-light',
    },
    error: {
      icon: <AlertCircle size={18} className="text-danger" aria-hidden="true" />,
      bg: 'bg-danger-light',
    },
    warning: {
      icon: <AlertTriangle size={18} className="text-warning" aria-hidden="true" />,
      bg: 'bg-warning-light',
    },
    info: {
      icon: <Info size={18} className="text-info" aria-hidden="true" />,
      bg: 'bg-info-light',
    },
  };

  return (
    <div className="toast-container" role="region" aria-live="polite" aria-label="Notificações">
      {toasts.map((toast) => {
        const cfg = iconConfig[toast.type];
        return (
          <div key={toast.id} className={`toast ${toast.type}`} role="alert">
            <span className={`p-1.5 rounded-full shrink-0 ${cfg.bg}`}>
              {cfg.icon}
            </span>
            <div className="flex-1 min-w-0 pt-0.5">
              <p className="text-sm font-semibold text-foreground leading-snug">
                {toast.title}
              </p>
              {toast.message && (
                <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                  {toast.message}
                </p>
              )}
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-icon btn-sm shrink-0 -mr-1 -mt-1"
              onClick={() => hideToast(toast.id)}
              aria-label="Fechar notificação"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
