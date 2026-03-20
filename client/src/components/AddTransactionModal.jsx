import { useState, useEffect, useRef } from 'react';
import { X, Plus } from 'lucide-react';
import { fetchWithAuth, AuthError } from '../lib/api';

const PAYMENT_METHODS = [
  'Credit Card',
  'Debit Card',
  'UPI',
  'Net Banking',
  'Wallet',
  'EMI',
  'Auto-Debit',
  'Cash',
  'Other',
];

export default function AddTransactionModal({ isOpen, onClose, onSuccess, categories }) {
  const modalRef = useRef(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    merchant: '',
    amount: '',
    transaction_date: new Date().toISOString().split('T')[0],
    category_id: '',
    currency: 'INR',
    description: '',
    payment_method: '',
    bank_name: '',
  });

  // Reset form when opened
  useEffect(() => {
    if (isOpen) {
      setForm({
        merchant: '',
        amount: '',
        transaction_date: new Date().toISOString().split('T')[0],
        category_id: categories.length > 0 ? String(categories[0].id) : '',
        currency: 'INR',
        description: '',
        payment_method: '',
        bank_name: '',
      });
      setError('');
    }
  }, [isOpen, categories]);

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const handler = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [isOpen, onClose]);

  const handleBackdrop = (e) => {
    if (modalRef.current && !modalRef.current.contains(e.target)) {
      onClose();
    }
  };

  const updateField = (field, value) => {
    setForm(prev => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    // Validate
    if (!form.merchant.trim()) return setError('Merchant name is required');
    if (!form.amount || parseFloat(form.amount) <= 0) return setError('Enter a valid amount');
    if (!form.transaction_date) return setError('Date is required');
    if (!form.category_id) return setError('Select a category');

    setSubmitting(true);
    try {
      const payload = {
        merchant: form.merchant.trim(),
        amount: parseFloat(form.amount),
        transaction_date: form.transaction_date,
        category_id: parseInt(form.category_id, 10),
        currency: form.currency || 'INR',
        description: form.description.trim() || null,
        source: 'manual',
        payment_method: form.payment_method || null,
        bank_name: form.bank_name.trim() || null,
      };

      await fetchWithAuth('/transactions', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      onSuccess();
      onClose();
    } catch (err) {
      if (err instanceof AuthError) return;
      setError(err.message || 'Failed to add transaction. Please try again.');
    } finally {
      setSubmitting(false);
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
        className="refractive-edge rounded-none bg-white shadow-[0_40px_100px_-20px_rgba(0,0,0,0.15)] w-full max-w-md mx-4 max-h-[90vh] overflow-y-auto animate-scale-in"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 pt-6 pb-2">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 flex items-center justify-center bg-emerald-600/10 rounded-none">
              <Plus className="w-4 h-4 text-emerald-700" />
            </div>
            <h3 className="text-sm font-display font-semibold text-emerald-900">Add Transaction</h3>
          </div>
          <button onClick={onClose} className="text-slate-500 hover:text-emerald-900 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="refractive-divider mx-6" />

        {/* Form */}
        <form onSubmit={handleSubmit} className="px-6 py-5 space-y-4">
          {error && (
            <div className="px-3 py-2 bg-error/5 border-l-2 border-error text-error text-xs font-medium rounded-none">
              {error}
            </div>
          )}

          {/* Merchant */}
          <div>
            <label className="block text-[0.6875rem] uppercase tracking-[0.05em] font-medium text-slate-500 mb-1.5">
              Merchant <span className="text-error">*</span>
            </label>
            <input
              type="text"
              value={form.merchant}
              onChange={(e) => updateField('merchant', e.target.value)}
              placeholder="e.g. Amazon, Starbucks, Uber"
              className="w-full bg-transparent border-0 border-b border-outline-variant px-0 py-2 text-xs text-emerald-900 placeholder:text-slate-400 focus:outline-none focus:border-b-2 focus:border-primary rounded-none"
              autoFocus
            />
          </div>

          {/* Amount */}
          <div>
            <label className="block text-[0.6875rem] uppercase tracking-[0.05em] font-medium text-slate-500 mb-1.5">
              Amount (₹) <span className="text-error">*</span>
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={form.amount}
              onChange={(e) => updateField('amount', e.target.value)}
              placeholder="0.00"
              className="w-full bg-transparent border-0 border-b border-outline-variant px-0 py-2 text-xs font-mono text-emerald-900 placeholder:text-slate-400 focus:outline-none focus:border-b-2 focus:border-primary rounded-none"
            />
          </div>

          {/* Date + Category row */}
          <div className="flex gap-3">
            <div className="flex-1">
              <label className="block text-[0.6875rem] uppercase tracking-[0.05em] font-medium text-slate-500 mb-1.5">
                Date <span className="text-error">*</span>
              </label>
              <input
                type="date"
                value={form.transaction_date}
                onChange={(e) => updateField('transaction_date', e.target.value)}
                className="w-full bg-transparent border-0 border-b border-outline-variant px-0 py-2 text-xs font-mono text-emerald-900 focus:outline-none focus:border-b-2 focus:border-primary rounded-none"
              />
            </div>
            <div className="flex-1">
              <label className="block text-[0.6875rem] uppercase tracking-[0.05em] font-medium text-slate-500 mb-1.5">
                Category <span className="text-error">*</span>
              </label>
              <select
                value={form.category_id}
                onChange={(e) => updateField('category_id', e.target.value)}
                className="w-full bg-transparent border-0 border-b border-outline-variant px-0 py-2 text-xs text-emerald-900 focus:outline-none focus:border-b-2 focus:border-primary rounded-none"
              >
                <option value="">Select...</option>
                {categories.map(cat => (
                  <option key={cat.id} value={String(cat.id)}>{cat.name}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Payment Method + Bank row */}
          <div className="flex gap-3">
            <div className="flex-1">
              <label className="block text-[0.6875rem] uppercase tracking-[0.05em] font-medium text-slate-500 mb-1.5">
                Payment Method
              </label>
              <select
                value={form.payment_method}
                onChange={(e) => updateField('payment_method', e.target.value)}
                className="w-full bg-transparent border-0 border-b border-outline-variant px-0 py-2 text-xs text-emerald-900 focus:outline-none focus:border-b-2 focus:border-primary rounded-none"
              >
                <option value="">None</option>
                {PAYMENT_METHODS.map(p => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>
            <div className="flex-1">
              <label className="block text-[0.6875rem] uppercase tracking-[0.05em] font-medium text-slate-500 mb-1.5">
                Bank Name
              </label>
              <input
                type="text"
                value={form.bank_name}
                onChange={(e) => updateField('bank_name', e.target.value)}
                placeholder="e.g. HDFC, SBI"
                className="w-full bg-transparent border-0 border-b border-outline-variant px-0 py-2 text-xs text-emerald-900 placeholder:text-slate-400 focus:outline-none focus:border-b-2 focus:border-primary rounded-none"
              />
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="block text-[0.6875rem] uppercase tracking-[0.05em] font-medium text-slate-500 mb-1.5">
              Description
            </label>
            <textarea
              value={form.description}
              onChange={(e) => updateField('description', e.target.value)}
              placeholder="Optional notes about this transaction..."
              rows={2}
              className="w-full bg-transparent border-0 border-b border-outline-variant px-0 py-2 text-xs text-emerald-900 placeholder:text-slate-400 focus:outline-none focus:border-b-2 focus:border-primary resize-none rounded-none"
            />
          </div>

          {/* Actions */}
          <div className="refractive-divider" />
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-[0.6875rem] uppercase tracking-[0.05em] font-medium text-slate-500 hover:text-emerald-900 transition-all rounded-none"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="glass-button-glow flex items-center gap-2 px-4 py-2 text-[0.6875rem] uppercase tracking-[0.05em] font-medium text-white transition-all disabled:opacity-50 rounded-none"
            >
              {submitting ? (
                <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <Plus className="w-3 h-3" />
              )}
              Add Transaction
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
