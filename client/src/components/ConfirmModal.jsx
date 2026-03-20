import { useEffect, useRef } from 'react';
import { AlertTriangle, X } from 'lucide-react';

export default function ConfirmModal({
  isOpen,
  onConfirm,
  onCancel,
  title = 'Are you sure?',
  message = 'This action cannot be undone.',
  confirmLabel = 'Yes, Delete',
  cancelLabel = 'Cancel',
}) {
  const modalRef = useRef(null);

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const handler = (e) => {
      if (e.key === 'Escape') onCancel();
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [isOpen, onCancel]);

  // Close on outside click
  const handleBackdrop = (e) => {
    if (modalRef.current && !modalRef.current.contains(e.target)) {
      onCancel();
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[9998] flex items-center justify-center bg-black/60 backdrop-blur-md"
      onMouseDown={handleBackdrop}
    >
      <div
        ref={modalRef}
        className="refractive-edge rounded-none bg-white shadow-[0_40px_100px_-20px_rgba(0,0,0,0.15)] w-full max-w-sm mx-4 animate-scale-in"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 pt-6 pb-2">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 flex items-center justify-center bg-error/10 rounded-none">
              <AlertTriangle className="w-5 h-5 text-error" />
            </div>
            <h3 className="text-sm font-display font-semibold text-emerald-900">{title}</h3>
          </div>
          <button onClick={onCancel} className="text-slate-500 hover:text-emerald-900 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-4">
          <p className="text-xs text-slate-500 leading-relaxed">{message}</p>
        </div>

        {/* Actions */}
        <div className="refractive-divider mx-6" />
        <div className="flex items-center justify-end gap-3 px-6 py-4">
          <button
            onClick={onCancel}
            className="px-4 py-2 text-[0.6875rem] uppercase tracking-[0.05em] font-medium text-slate-500 hover:text-emerald-900 transition-all rounded-none"
          >
            {cancelLabel}
          </button>
          <button
            onClick={onConfirm}
            className="px-4 py-2 text-[0.6875rem] uppercase tracking-[0.05em] font-medium bg-error text-white hover:bg-error/90 transition-all rounded-none"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
