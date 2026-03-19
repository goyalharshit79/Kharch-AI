import { useState, useEffect, useRef } from 'react';
import { X, Plus } from 'lucide-react';
import { fetchWithAuth } from '../lib/api';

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
      setError(err.message || 'Failed to add transaction');
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[9998] flex items-center justify-center bg-black/30 backdrop-blur-sm"
      onMouseDown={handleBackdrop}
    >
      <div
        ref={modalRef}
        className="bg-surface border-2 border-pure-black shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] w-full max-w-md mx-4 max-h-[90vh] overflow-y-auto animate-scale-in"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 pt-6 pb-2 border-b border-border-color">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 flex items-center justify-center bg-primary/10 border border-primary/30">
              <Plus className="w-4 h-4 text-primary" />
            </div>
            <h3 className="text-sm font-display font-semibold text-pure-black">Add Transaction</h3>
          </div>
          <button onClick={onClose} className="text-text-muted hover:text-pure-black transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="px-6 py-5 space-y-4">
          {error && (
            <div className="px-3 py-2 bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
              {error}
            </div>
          )}

          {/* Merchant */}
          <div>
            <label className="block text-[10px] uppercase tracking-widest font-bold text-text-muted mb-1.5">
              Merchant <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={form.merchant}
              onChange={(e) => updateField('merchant', e.target.value)}
              placeholder="e.g. Amazon, Starbucks, Uber"
              className="w-full border-2 border-pure-black px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-primary/30"
              autoFocus
            />
          </div>

          {/* Amount + Currency row */}
          <div className="flex gap-3">
            <div className="flex-1">
              <label className="block text-[10px] uppercase tracking-widest font-bold text-text-muted mb-1.5">
                Amount <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={form.amount}
                onChange={(e) => updateField('amount', e.target.value)}
                placeholder="0.00"
                className="w-full border-2 border-pure-black px-3 py-2 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-primary/30"
              />
            </div>
            <div className="w-24">
              <label className="block text-[10px] uppercase tracking-widest font-bold text-text-muted mb-1.5">
                Currency
              </label>
              <select
                value={form.currency}
                onChange={(e) => updateField('currency', e.target.value)}
                className="w-full border-2 border-pure-black px-3 py-2 text-xs bg-surface focus:outline-none focus:ring-1 focus:ring-primary/30"
              >
                <option value="INR">INR</option>
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
                <option value="GBP">GBP</option>
              </select>
            </div>
          </div>

          {/* Date + Category row */}
          <div className="flex gap-3">
            <div className="flex-1">
              <label className="block text-[10px] uppercase tracking-widest font-bold text-text-muted mb-1.5">
                Date <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                value={form.transaction_date}
                onChange={(e) => updateField('transaction_date', e.target.value)}
                className="w-full border-2 border-pure-black px-3 py-2 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-primary/30"
              />
            </div>
            <div className="flex-1">
              <label className="block text-[10px] uppercase tracking-widest font-bold text-text-muted mb-1.5">
                Category <span className="text-red-500">*</span>
              </label>
              <select
                value={form.category_id}
                onChange={(e) => updateField('category_id', e.target.value)}
                className="w-full border-2 border-pure-black px-3 py-2 text-xs bg-surface focus:outline-none focus:ring-1 focus:ring-primary/30"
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
              <label className="block text-[10px] uppercase tracking-widest font-bold text-text-muted mb-1.5">
                Payment Method
              </label>
              <select
                value={form.payment_method}
                onChange={(e) => updateField('payment_method', e.target.value)}
                className="w-full border-2 border-border-color px-3 py-2 text-xs bg-surface focus:outline-none focus:border-pure-black"
              >
                <option value="">None</option>
                {PAYMENT_METHODS.map(p => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>
            <div className="flex-1">
              <label className="block text-[10px] uppercase tracking-widest font-bold text-text-muted mb-1.5">
                Bank Name
              </label>
              <input
                type="text"
                value={form.bank_name}
                onChange={(e) => updateField('bank_name', e.target.value)}
                placeholder="e.g. HDFC, SBI"
                className="w-full border-2 border-border-color px-3 py-2 text-xs focus:outline-none focus:border-pure-black"
              />
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="block text-[10px] uppercase tracking-widest font-bold text-text-muted mb-1.5">
              Description
            </label>
            <textarea
              value={form.description}
              onChange={(e) => updateField('description', e.target.value)}
              placeholder="Optional notes about this transaction..."
              rows={2}
              className="w-full border-2 border-border-color px-3 py-2 text-xs focus:outline-none focus:border-pure-black resize-none"
            />
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-2 border-t border-border-color">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-[10px] uppercase font-bold tracking-widest border-2 border-border-color hover:border-pure-black transition-all"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex items-center gap-2 px-4 py-2 text-[10px] uppercase font-bold tracking-widest bg-pure-black text-surface border-2 border-pure-black hover:bg-primary hover:border-primary transition-all disabled:opacity-50"
            >
              {submitting ? (
                <div className="w-3 h-3 border-2 border-surface border-t-transparent rounded-full animate-spin" />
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
