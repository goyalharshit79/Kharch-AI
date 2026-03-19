import { useState, useEffect, useMemo, useRef } from 'react';
import { Search, Filter, ChevronDown, ChevronUp, Trash2, Plus, CreditCard, Building2, Calendar, X, Pencil, Check } from 'lucide-react';
import { fetchWithAuth } from '../lib/api';
import { useEmailSync } from '../contexts/EmailSyncContext';
import { useToast } from '../contexts/ToastContext';
import EmailSyncButton from '../components/EmailSyncButton';
import AddTransactionModal from '../components/AddTransactionModal';
import ConfirmModal from '../components/ConfirmModal';

export default function Ledger() {
  const { onSyncComplete } = useEmailSync();
  const { addToast } = useToast();
  const [activeTab, setActiveTab] = useState('');
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null); // { id, merchant } or null

  // Filter state
  const [showFilters, setShowFilters] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [filterPayment, setFilterPayment] = useState('');
  const [filterBank, setFilterBank] = useState('');
  const [amountMin, setAmountMin] = useState('');
  const [amountMax, setAmountMax] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const filterRef = useRef(null);
  const dateRef = useRef(null);

  // Inline edit state
  const [editingId, setEditingId] = useState(null);
  const [editCategory, setEditCategory] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [categories, setCategories] = useState([]);
  const [saving, setSaving] = useState(false);

  // Build tabs dynamically from fetched categories
  const tabs = useMemo(() => {
    const base = [{ label: 'All', value: '' }];
    const catTabs = categories
      .filter(c => c.name !== 'Other') // Other is always last / not a tab
      .map(c => ({ label: c.name, value: c.name }));
    return [...base, ...catTabs];
  }, [categories]);

  const loadTransactions = async () => {
    setLoading(true);
    try {
      let url = '/transactions';
      const params = new URLSearchParams();
      if (activeTab) params.append('category', activeTab);

      if (params.toString()) {
        url += `?${params.toString()}`;
      }

      const data = await fetchWithAuth(url);
      setTransactions(data);
    } catch (error) {
      console.error('Failed to load transactions:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTransactions();
  }, [activeTab]);

  // Reload transactions when email sync completes (even if user navigated away and back)
  useEffect(() => {
    return onSyncComplete(loadTransactions);
  }, [onSyncComplete]);

  // Load categories for the edit dropdown
  useEffect(() => {
    const loadCategories = async () => {
      try {
        const data = await fetchWithAuth('/categories');
        setCategories(data);
      } catch (err) {
        console.error('Failed to load categories:', err);
      }
    };
    loadCategories();
  }, []);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClick = (e) => {
      if (filterRef.current && !filterRef.current.contains(e.target)) setShowFilters(false);
      if (dateRef.current && !dateRef.current.contains(e.target)) setShowDatePicker(false);
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  // Derive unique payment methods and banks from loaded transactions for filter dropdowns
  const uniquePayments = useMemo(() => {
    const set = new Set();
    transactions.forEach(tx => { if (tx.payment_method) set.add(tx.payment_method); });
    return [...set].sort();
  }, [transactions]);

  const uniqueBanks = useMemo(() => {
    const set = new Set();
    transactions.forEach(tx => { if (tx.bank_name) set.add(tx.bank_name); });
    return [...set].sort();
  }, [transactions]);

  // Client-side filtering (search, payment, bank, amount range, date range)
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter(tx => {
      // Search: match merchant name or amount
      if (q) {
        const merchantMatch = (tx.merchant || '').toLowerCase().includes(q);
        const amountStr = String(Math.abs(tx.amount));
        const amountMatch = amountStr.includes(q);
        const descMatch = (tx.description || '').toLowerCase().includes(q);
        if (!merchantMatch && !amountMatch && !descMatch) return false;
      }
      if (filterPayment && tx.payment_method !== filterPayment) return false;
      if (filterBank && tx.bank_name !== filterBank) return false;
      if (amountMin !== '' && Math.abs(tx.amount) < parseFloat(amountMin)) return false;
      if (amountMax !== '' && Math.abs(tx.amount) > parseFloat(amountMax)) return false;
      if (dateFrom) {
        const txDate = (tx.transaction_date || tx.date || '').slice(0, 10);
        if (txDate < dateFrom) return false;
      }
      if (dateTo) {
        const txDate = (tx.transaction_date || tx.date || '').slice(0, 10);
        if (txDate > dateTo) return false;
      }
      return true;
    });
  }, [transactions, search, filterPayment, filterBank, amountMin, amountMax, dateFrom, dateTo]);

  const activeFilterCount = [filterPayment, filterBank, amountMin, amountMax, dateFrom, dateTo].filter(Boolean).length;

  const clearAllFilters = () => {
    setFilterPayment('');
    setFilterBank('');
    setAmountMin('');
    setAmountMax('');
    setDateFrom('');
    setDateTo('');
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    const { id, merchant } = deleteTarget;
    setDeleteTarget(null);

    try {
      await fetchWithAuth(`/transactions/${id}`, { method: 'DELETE' });
      setTransactions(prev => prev.filter(tx => tx.id !== id));
      addToast(`Deleted transaction: ${merchant}`, 'success');
    } catch (error) {
      console.error('Failed to delete transaction:', error);
      addToast('Failed to delete transaction', 'error');
    }
  };

  // Inline edit handlers
  const startEditing = (tx) => {
    setEditingId(tx.id);
    setEditCategory(String(tx.category_id));
    setEditAmount(String(tx.amount));
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditCategory('');
    setEditAmount('');
  };

  const saveEditing = async (txId) => {
    setSaving(true);
    try {
      const updates = {};
      // Find original
      const orig = transactions.find(t => t.id === txId);
      if (!orig) return;

      const newCatId = parseInt(editCategory, 10);
      const newAmount = parseFloat(editAmount);

      if (newCatId !== orig.category_id) updates.category_id = newCatId;
      if (!isNaN(newAmount) && newAmount !== orig.amount) updates.amount = newAmount;

      if (Object.keys(updates).length === 0) {
        cancelEditing();
        return;
      }

      const updated = await fetchWithAuth(`/transactions/${txId}`, {
        method: 'PATCH',
        body: JSON.stringify(updates)
      });

      // Replace in local state
      setTransactions(prev => prev.map(t => t.id === txId ? { ...t, ...updated } : t));
      cancelEditing();
    } catch (error) {
      console.error('Failed to update transaction:', error);
      addToast('Failed to save changes', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAddSuccess = () => {
    loadTransactions();
    addToast('Transaction added successfully', 'success');
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-8 space-y-8 scrollbar-hide">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h2 className="text-3xl md:text-4xl font-display font-medium text-pure-black italic">The Ledger</h2>
          <p className="text-text-muted text-[10px] md:text-xs uppercase tracking-[0.2em] mt-2 font-medium">Detailed Transaction History</p>
        </div>
        <div className="flex items-center gap-3">
          <EmailSyncButton />
          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-2 px-4 py-2 border-2 border-pure-black text-[10px] uppercase font-bold tracking-widest hover:bg-pure-black hover:text-surface transition-all w-fit"
          >
            <Plus className="w-3 h-3" />
            Add Transaction
          </button>
        </div>
      </div>

      {/* Filters & Tabs */}
      <div className="space-y-6">
        <div className="flex flex-wrap items-center gap-2 md:gap-4 border-b border-border-color overflow-x-auto scrollbar-hide">
          {tabs.map(tab => (
            <button
              key={tab.value}
              onClick={() => setActiveTab(tab.value)}
              className={`px-4 py-3 text-[10px] uppercase font-bold tracking-widest transition-all relative whitespace-nowrap ${
                activeTab === tab.value ? 'text-pure-black' : 'text-text-muted hover:text-pure-black'
              }`}
            >
              {tab.label}
              {activeTab === tab.value && <div className="absolute bottom-0 left-0 right-0 h-1 bg-pure-black" />}
            </button>
          ))}
        </div>

        <div className="flex flex-col md:flex-row items-center gap-4">
          <div className="relative flex-1 w-full">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search transactions, merchants, or amounts..."
              className="w-full bg-surface border-2 border-pure-black pl-10 pr-4 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-primary/20"
            />
          </div>
          <div className="flex items-center gap-2 w-full md:w-auto">
            {/* Filters dropdown */}
            <div className="relative flex-1 md:flex-none" ref={filterRef}>
              <button
                onClick={() => { setShowFilters(!showFilters); setShowDatePicker(false); }}
                className={`w-full flex items-center justify-center gap-2 px-4 py-2 border-2 text-[10px] uppercase font-bold tracking-widest transition-all ${
                  filterPayment || filterBank || amountMin || amountMax
                    ? 'border-primary text-primary bg-primary/5'
                    : 'border-pure-black'
                }`}
              >
                <Filter className="w-3 h-3" />
                Filters
                {(filterPayment || filterBank || amountMin || amountMax) && (
                  <span className="w-4 h-4 bg-primary text-surface rounded-full text-[9px] flex items-center justify-center">
                    {[filterPayment, filterBank, amountMin || amountMax ? 'amt' : ''].filter(Boolean).length}
                  </span>
                )}
                {showFilters ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              </button>

              {showFilters && (
                <div className="absolute right-0 top-full mt-2 w-64 bg-surface border-2 border-pure-black z-30 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                  <div className="p-4 space-y-4">
                    <div>
                      <label className="block text-[10px] uppercase tracking-widest font-bold text-text-muted mb-2">Payment Method</label>
                      <select
                        value={filterPayment}
                        onChange={(e) => setFilterPayment(e.target.value)}
                        className="w-full border-2 border-border-color bg-background-light px-3 py-2 text-xs focus:outline-none focus:border-pure-black"
                      >
                        <option value="">All Methods</option>
                        {uniquePayments.map(p => (
                          <option key={p} value={p}>{p}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[10px] uppercase tracking-widest font-bold text-text-muted mb-2">Bank</label>
                      <select
                        value={filterBank}
                        onChange={(e) => setFilterBank(e.target.value)}
                        className="w-full border-2 border-border-color bg-background-light px-3 py-2 text-xs focus:outline-none focus:border-pure-black"
                      >
                        <option value="">All Banks</option>
                        {uniqueBanks.map(b => (
                          <option key={b} value={b}>{b}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[10px] uppercase tracking-widest font-bold text-text-muted mb-2">Amount Range</label>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          value={amountMin}
                          onChange={(e) => setAmountMin(e.target.value)}
                          placeholder="Min"
                          min="0"
                          className="w-full border-2 border-border-color bg-background-light px-3 py-2 text-xs font-mono focus:outline-none focus:border-pure-black"
                        />
                        <span className="text-text-muted text-xs">—</span>
                        <input
                          type="number"
                          value={amountMax}
                          onChange={(e) => setAmountMax(e.target.value)}
                          placeholder="Max"
                          min="0"
                          className="w-full border-2 border-border-color bg-background-light px-3 py-2 text-xs font-mono focus:outline-none focus:border-pure-black"
                        />
                      </div>
                    </div>

                    {(filterPayment || filterBank || amountMin || amountMax) && (
                      <button
                        onClick={() => { setFilterPayment(''); setFilterBank(''); setAmountMin(''); setAmountMax(''); }}
                        className="w-full py-2 text-[10px] uppercase font-bold tracking-widest text-red-600 hover:bg-red-50 transition-all"
                      >
                        Clear Filters
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Date picker dropdown */}
            <div className="relative flex-1 md:flex-none" ref={dateRef}>
              <button
                onClick={() => { setShowDatePicker(!showDatePicker); setShowFilters(false); }}
                className={`w-full flex items-center justify-center gap-2 px-4 py-2 border-2 text-[10px] uppercase font-bold tracking-widest transition-all ${
                  dateFrom || dateTo
                    ? 'border-primary text-primary bg-primary/5'
                    : 'border-pure-black'
                }`}
              >
                <Calendar className="w-3 h-3" />
                Date
                {(dateFrom || dateTo) && (
                  <span className="w-4 h-4 bg-primary text-surface rounded-full text-[9px] flex items-center justify-center">!</span>
                )}
                {showDatePicker ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              </button>

              {showDatePicker && (
                <div className="absolute right-0 top-full mt-2 w-72 bg-surface border-2 border-pure-black z-30 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                  <div className="p-4 space-y-4">
                    <div>
                      <label className="block text-[10px] uppercase tracking-widest font-bold text-text-muted mb-2">From</label>
                      <input
                        type="date"
                        value={dateFrom}
                        onChange={(e) => setDateFrom(e.target.value)}
                        className="w-full border-2 border-border-color bg-background-light px-3 py-2 text-xs focus:outline-none focus:border-pure-black font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase tracking-widest font-bold text-text-muted mb-2">To</label>
                      <input
                        type="date"
                        value={dateTo}
                        onChange={(e) => setDateTo(e.target.value)}
                        className="w-full border-2 border-border-color bg-background-light px-3 py-2 text-xs focus:outline-none focus:border-pure-black font-mono"
                      />
                    </div>

                    {/* Quick presets */}
                    <div className="flex flex-wrap gap-2 pt-2 border-t border-border-color">
                      {[
                        { label: '7d', days: 7 },
                        { label: '30d', days: 30 },
                        { label: '90d', days: 90 },
                        { label: 'This month', days: 'month' },
                      ].map(preset => (
                        <button
                          key={preset.label}
                          onClick={() => {
                            const today = new Date();
                            const to = today.toISOString().split('T')[0];
                            let from;
                            if (preset.days === 'month') {
                              from = new Date(today.getFullYear(), today.getMonth(), 1).toISOString().split('T')[0];
                            } else {
                              from = new Date(today - preset.days * 86400000).toISOString().split('T')[0];
                            }
                            setDateFrom(from);
                            setDateTo(to);
                          }}
                          className="px-3 py-1 border border-border-color text-[9px] uppercase font-bold tracking-widest hover:bg-pure-black hover:text-surface transition-all"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>

                    {(dateFrom || dateTo) && (
                      <button
                        onClick={() => { setDateFrom(''); setDateTo(''); }}
                        className="w-full py-2 text-[10px] uppercase font-bold tracking-widest text-red-600 hover:bg-red-50 transition-all"
                      >
                        Clear Dates
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Active filter pills */}
        {activeFilterCount > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] uppercase tracking-widest font-bold text-text-muted">Active:</span>
            {filterPayment && (
              <span className="flex items-center gap-1 px-2 py-1 bg-primary/10 border border-primary/30 text-[10px] font-bold text-primary">
                <CreditCard className="w-3 h-3" />
                {filterPayment}
                <button onClick={() => setFilterPayment('')} className="hover:text-red-600"><X className="w-3 h-3" /></button>
              </span>
            )}
            {filterBank && (
              <span className="flex items-center gap-1 px-2 py-1 bg-primary/10 border border-primary/30 text-[10px] font-bold text-primary">
                <Building2 className="w-3 h-3" />
                {filterBank}
                <button onClick={() => setFilterBank('')} className="hover:text-red-600"><X className="w-3 h-3" /></button>
              </span>
            )}
            {(amountMin || amountMax) && (
              <span className="flex items-center gap-1 px-2 py-1 bg-primary/10 border border-primary/30 text-[10px] font-bold font-mono text-primary">
                Amount: {amountMin || '0'} — {amountMax || '∞'}
                <button onClick={() => { setAmountMin(''); setAmountMax(''); }} className="hover:text-red-600"><X className="w-3 h-3" /></button>
              </span>
            )}
            {(dateFrom || dateTo) && (
              <span className="flex items-center gap-1 px-2 py-1 bg-primary/10 border border-primary/30 text-[10px] font-bold font-mono text-primary">
                <Calendar className="w-3 h-3" />
                {dateFrom || '...'} → {dateTo || '...'}
                <button onClick={() => { setDateFrom(''); setDateTo(''); }} className="hover:text-red-600"><X className="w-3 h-3" /></button>
              </span>
            )}
            <button
              onClick={clearAllFilters}
              className="text-[10px] uppercase font-bold tracking-widest text-red-600 hover:underline ml-2"
            >
              Clear All
            </button>
          </div>
        )}
      </div>

      {/* Table */}
      <div className="border-2 border-pure-black bg-surface overflow-hidden">
        <div className="overflow-x-auto scrollbar-hide min-h-[300px] relative">
          {loading && (
            <div className="absolute inset-0 bg-surface/50 flex items-center justify-center z-10 backdrop-blur-sm">
              <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
            </div>
          )}

          <table className="w-full text-left border-collapse min-w-[800px]">
            <thead>
              <tr className="bg-background-light border-b-2 border-pure-black">
                <th className="px-5 py-4 text-[10px] uppercase tracking-widest font-bold">Date</th>
                <th className="px-5 py-4 text-[10px] uppercase tracking-widest font-bold">Merchant</th>
                <th className="px-5 py-4 text-[10px] uppercase tracking-widest font-bold">Category</th>
                <th className="px-5 py-4 text-[10px] uppercase tracking-widest font-bold">Payment</th>
                <th className="px-5 py-4 text-[10px] uppercase tracking-widest font-bold">Bank</th>
                <th className="px-5 py-4 text-[10px] uppercase tracking-widest font-bold text-right">Amount</th>
                <th className="px-5 py-4 text-[10px] uppercase tracking-widest font-bold text-right"></th>
              </tr>
            </thead>
            <tbody>
              {!loading && filtered.length === 0 ? (
                <tr>
                  <td colSpan="7" className="px-6 py-12 text-center text-text-muted font-mono text-xs">
                    {transactions.length > 0 && activeFilterCount > 0
                      ? 'No transactions match the current filters'
                      : 'No transactions found'}
                  </td>
                </tr>
              ) : filtered.map(tx => (
                <tr key={tx.id} className="border-b border-border-color hover:bg-background-light/50 transition-colors group">
                  <td className="px-5 py-4 text-xs font-mono text-text-muted">{new Date(tx.transaction_date || tx.date).toLocaleDateString()}</td>
                  <td className="px-5 py-4 text-xs font-medium text-pure-black">{tx.merchant}</td>
                  <td className="px-5 py-4">
                    {editingId === tx.id ? (
                      <select
                        value={editCategory}
                        onChange={(e) => setEditCategory(e.target.value)}
                        className="text-[10px] uppercase font-bold px-2 py-1 bg-surface border-2 border-primary rounded outline-none"
                        autoFocus
                      >
                        {categories.map(cat => (
                          <option key={cat.id} value={String(cat.id)}>{cat.name}</option>
                        ))}
                      </select>
                    ) : (
                      <button
                        onClick={() => setActiveTab(tx.category_name || '')}
                        onDoubleClick={() => startEditing(tx)}
                        title="Double-click to edit"
                        className="text-[9px] uppercase font-bold px-2 py-1 bg-background-light border border-border-color rounded hover:bg-primary hover:text-surface hover:border-primary transition-all cursor-pointer"
                      >
                        {tx.category_name || 'Uncategorized'}
                      </button>
                    )}
                  </td>
                  <td className="px-5 py-4">
                    {tx.payment_method ? (
                      <button
                        onClick={() => setFilterPayment(tx.payment_method)}
                        className="flex items-center gap-1.5 text-[10px] text-text-muted font-medium hover:text-primary transition-colors cursor-pointer"
                      >
                        <CreditCard className="w-3 h-3" />
                        {tx.payment_method}
                      </button>
                    ) : (
                      <span className="text-[10px] text-text-muted/50 italic">—</span>
                    )}
                  </td>
                  <td className="px-5 py-4">
                    {tx.bank_name ? (
                      <button
                        onClick={() => setFilterBank(tx.bank_name)}
                        className="flex items-center gap-1.5 text-[10px] text-text-muted font-medium hover:text-primary transition-colors cursor-pointer"
                      >
                        <Building2 className="w-3 h-3" />
                        {tx.bank_name}
                      </button>
                    ) : (
                      <span className="text-[10px] text-text-muted/50 italic">—</span>
                    )}
                  </td>
                  <td className={`px-5 py-4 text-xs font-bold text-right ${tx.amount > 0 ? 'text-red-600' : 'text-pure-black'}`}>
                    {editingId === tx.id ? (
                      <input
                        type="number"
                        step="0.01"
                        value={editAmount}
                        onChange={(e) => setEditAmount(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') saveEditing(tx.id);
                          if (e.key === 'Escape') cancelEditing();
                        }}
                        className="w-24 text-right text-xs font-bold px-2 py-1 bg-surface border-2 border-primary rounded outline-none"
                      />
                    ) : (
                      <span
                        onDoubleClick={() => startEditing(tx)}
                        title="Double-click to edit"
                        className="cursor-pointer"
                      >
                        {tx.amount > 0 ? '-' : ''}{tx.amount.toLocaleString('en-IN', { style: 'currency', currency: tx.currency || 'INR' })}
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-4 text-right">
                    {editingId === tx.id ? (
                      <div className="flex items-center gap-1 justify-end">
                        <button
                          onClick={() => saveEditing(tx.id)}
                          disabled={saving}
                          className="text-green-600 hover:text-green-800 transition-colors"
                          title="Save"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          onClick={cancelEditing}
                          className="text-text-muted hover:text-red-600 transition-colors"
                          title="Cancel"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1 justify-end">
                        <button
                          onClick={() => startEditing(tx)}
                          className="text-text-muted hover:text-primary transition-colors opacity-0 group-hover:opacity-100"
                          title="Edit"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget({ id: tx.id, merchant: tx.merchant })}
                          className="text-text-muted hover:text-red-600 transition-colors opacity-0 group-hover:opacity-100"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Footer with count */}
        {!loading && (
          <div className="px-5 py-3 bg-background-light border-t border-border-color flex items-center justify-between">
            <span className="text-[10px] font-mono text-text-muted uppercase tracking-widest">
              {filtered.length} transaction{filtered.length !== 1 ? 's' : ''}
              {activeFilterCount > 0 && ` (of ${transactions.length} total)`}
            </span>
            <span className="text-[10px] font-mono font-bold text-pure-black">
              Total: {(() => {
                const total = filtered.reduce((sum, tx) => sum + tx.amount, 0);
                const currencies = filtered.map(tx => tx.currency || 'INR');
                const dominant = currencies.sort((a, b) =>
                  currencies.filter(c => c === b).length - currencies.filter(c => c === a).length
                )[0] || 'INR';
                return total.toLocaleString(dominant === 'INR' ? 'en-IN' : 'en-US', { style: 'currency', currency: dominant });
              })()}
            </span>
          </div>
        )}
      </div>

      {/* Add Transaction Modal */}
      <AddTransactionModal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        onSuccess={handleAddSuccess}
        categories={categories}
      />

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={!!deleteTarget}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTarget(null)}
        title="Delete Transaction"
        message={deleteTarget ? `Are you sure you want to delete the transaction from "${deleteTarget.merchant}"? This action cannot be undone.` : ''}
        confirmLabel="Yes, Delete"
        cancelLabel="Cancel"
      />
    </div>
  );
}
