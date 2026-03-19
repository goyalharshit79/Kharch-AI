import { createContext, useContext, useState, useCallback, useRef } from 'react';
import { X, CheckCircle, AlertTriangle, Info, XCircle } from 'lucide-react';

const ToastContext = createContext();

let toastId = 0;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef({});

  const removeToast = useCallback((id) => {
    if (timersRef.current[id]) {
      clearTimeout(timersRef.current[id]);
      delete timersRef.current[id];
    }
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const addToast = useCallback((message, type = 'success', duration = 5000) => {
    const id = ++toastId;
    setToasts(prev => [...prev, { id, message, type }]);

    timersRef.current[id] = setTimeout(() => {
      removeToast(id);
    }, duration);

    return id;
  }, [removeToast]);

  return (
    <ToastContext.Provider value={{ addToast, removeToast }}>
      {children}

      {/* Toast Container — bottom-left */}
      <div className="fixed bottom-6 left-6 z-[9999] flex flex-col gap-3 pointer-events-none">
        {toasts.map(t => (
          <ToastItem key={t.id} toast={t} onDismiss={() => removeToast(t.id)} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

const TOAST_STYLES = {
  success: {
    bg: 'bg-red-600',
    icon: CheckCircle,
    border: 'border-red-700',
  },
  error: {
    bg: 'bg-red-600',
    icon: XCircle,
    border: 'border-red-700',
  },
  warning: {
    bg: 'bg-red-600',
    icon: AlertTriangle,
    border: 'border-red-700',
  },
  info: {
    bg: 'bg-red-600',
    icon: Info,
    border: 'border-red-700',
  },
};

function ToastItem({ toast, onDismiss }) {
  const style = TOAST_STYLES[toast.type] || TOAST_STYLES.success;
  const Icon = style.icon;

  return (
    <div
      className={`pointer-events-auto flex items-center gap-3 px-5 py-3 ${style.bg} text-white border ${style.border} shadow-[4px_4px_0px_0px_rgba(0,0,0,0.3)] min-w-[300px] max-w-[420px] animate-slide-in-left`}
    >
      <Icon className="w-5 h-5 shrink-0" />
      <span className="text-xs font-semibold uppercase tracking-wider flex-1">{toast.message}</span>
      <button
        onClick={onDismiss}
        className="shrink-0 hover:opacity-70 transition-opacity"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within a ToastProvider');
  return ctx;
}
