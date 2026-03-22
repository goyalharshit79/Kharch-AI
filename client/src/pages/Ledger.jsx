import { useState, useEffect, useMemo, useRef } from 'react';
import { Search, Filter, ChevronDown, ChevronUp, ChevronLeft, ChevronRight, Trash2, Plus, CreditCard, Building2, Calendar, X, Pencil, Check } from 'lucide-react';
import { fetchWithAuth, AuthError } from '../lib/api';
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

  // Pagination
  const PAGE_SIZE = 20;
  const [currentPage, setCurrentPage] = useState(1);

  const filterRef = useRef(null);
  const dateRef = useRef(null);

  // Inline edit state
  const [editingId, setEditingId] = useState(null);
  const [editCategory, setEditCategory] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [categories, setCategories] = useState([]);
  const [saving, setSaving] = useState(false);

  // Track all transactions (fetched when on "All" tab) to derive used categories
  const [allTransactions, setAllTransactions] = useState([]);

  // Build tabs dynamically — only show categories the user has transactions for
  const tabs = useMemo(() => {
    const usedCategories = new Set(allTransactions.map(tx => tx.category_name).filter(Boolean));
    const base = [{ label: 'All', value: '' }];
    const catTabs = categories
      .filter(c => c.name !== 'Other' && usedCategories.has(c.name))
      .map(c => ({ label: c.name, value: c.name }));
    if (usedCategories.has('Other')) {
      const otherCat = categories.find(c => c.name === 'Other');
      if (otherCat) catTabs.push({ label: 'Other', value: 'Other' });
    }
    return [...base, ...catTabs];
  }, [categories, allTransactions]);

  // Reset to "All" if active tab's category no longer has transactions
  useEffect(() => {
    if (activeTab && !tabs.find(t => t.value === activeTab)) {
      setActiveTab('');
    }
  }, [tabs]);

  const loadAllTransactions = async () => {
    try {
      const data = await fetchWithAuth('/transactions');
      setAllTransactions(data);
      return data;
    } catch (error) {
      if (error instanceof AuthError) return [];
      return [];
    }
  };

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
      if (error instanceof AuthError) return;
      addToast('Could not load transactions. Please try refreshing.', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Load all transactions on mount to derive used categories for tabs
  useEffect(() => {
    loadAllTransactions();
  }, []);

  useEffect(() => {
    loadTransactions();
  }, [activeTab]);

  // Reload transactions when email sync completes (even if user navigated away and back)
  useEffect(() => {
    return onSyncComplete(() => {
      loadAllTransactions();
      loadTransactions();
    });
  }, [onSyncComplete]);

  // Load categories for the edit dropdown
  useEffect(() => {
    const loadCategories = async () => {
      try {
        const data = await fetchWithAuth('/categories');
        setCategories(data);
      } catch (err) {
        if (err instanceof AuthError) return;
        addToast('Could not load categories.', 'error');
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

  // Reset to page 1 whenever filters/search/tab change
  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, search, filterPayment, filterBank, amountMin, amountMax, dateFrom, dateTo]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginatedTxns = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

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
      setAllTransactions(prev => prev.filter(tx => tx.id !== id));
      addToast(`Deleted transaction: ${merchant}`, 'success');
    } catch (error) {
      if (error instanceof AuthError) return;
      addToast(error.message || 'Failed to delete transaction', 'error');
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
      setAllTransactions(prev => prev.map(t => t.id === txId ? { ...t, ...updated } : t));
      cancelEditing();
    } catch (error) {
      if (error instanceof AuthError) return;
      addToast(error.message || 'Failed to save changes', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAddSuccess = () => {
    loadAllTransactions();
    loadTransactions();
    addToast('Transaction added successfully', 'success');
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-8 space-y-8 scrollbar-hide">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h2 className="text-[3.5rem] font-display font-medium text-emerald-900 leading-tight">The Ledger</h2>
          <p className="text-slate-500 text-[0.6875rem] uppercase tracking-[0.2em] mt-2 font-medium">Detailed Transaction History</p>
        </div>
        <div className="flex items-center gap-3">
          <EmailSyncButton />
          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-2 px-5 py-2.5 glass-panel refractive-edge text-[0.6875rem] uppercase font-bold tracking-widest text-emerald-900 hover:bg-white/40 transition-all w-fit"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Transaction
          </button>
        </div>
      </div>

      {/* Filters & Tabs */}
      <div className="space-y-6">
        <div className="flex flex-wrap items-center gap-2 md:gap-1 overflow-x-auto scrollbar-hide">
          {tabs.map(tab => (
            <button
              key={tab.value}
              onClick={() => setActiveTab(tab.value)}
              className={`px-5 py-2.5 text-[0.6875rem] uppercase font-bold tracking-widest transition-all relative whitespace-nowrap ${
                activeTab === tab.value ? 'glass-panel refractive-edge text-emerald-900' : 'text-slate-500 hover:bg-white/40 hover:text-emerald-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col md:flex-row items-center gap-4">
          <div className="relative flex-1 w-full">
            <Search className="absolute left-0 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search transactions, merchants, or amounts..."
              className="w-full bg-transparent border-b border-outline-variant pl-7 pr-4 py-2.5 text-[0.875rem] text-emerald-900 placeholder:text-slate-400 focus:outline-none focus:border-primary transition-colors"
            />
          </div>
          <div className="flex items-center gap-2 w-full md:w-auto">
            {/* Filters dropdown */}
            <div className="relative flex-1 md:flex-none" ref={filterRef}>
              <button
                onClick={() => { setShowFilters(!showFilters); setShowDatePicker(false); }}
                className={`w-full flex items-center justify-center gap-2 px-5 py-2.5 text-[0.6875rem] uppercase font-bold tracking-widest transition-all ${
                  filterPayment || filterBank || amountMin || amountMax
                    ? 'glass-panel refractive-edge text-primary'
                    : 'glass-panel refractive-edge text-slate-500 hover:bg-white/40'
                }`}
              >
                <Filter className="w-3 h-3" />
                Filters
                {(filterPayment || filterBank || amountMin || amountMax) && (
                  <span className="w-4 h-4 bg-primary text-white text-[9px] flex items-center justify-center">
                    {[filterPayment, filterBank, amountMin || amountMax ? 'amt' : ''].filter(Boolean).length}
                  </span>
                )}
                {showFilters ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              </button>

              {showFilters && (
                <div className="absolute right-0 top-full mt-2 w-64 glass-panel refractive-edge z-30">
                  <div className="p-4 space-y-4">
                    <div>
                      <label className="block text-[0.6875rem] uppercase tracking-widest font-bold text-slate-400 mb-2">Payment Method</label>
                      <select
                        value={filterPayment}
                        onChange={(e) => setFilterPayment(e.target.value)}
                        className="w-full bg-transparent border-b border-outline-variant px-3 py-2 text-[0.875rem] text-emerald-900 focus:outline-none focus:border-primary"
                      >
                        <option value="">All Methods</option>
                        {uniquePayments.map(p => (
                          <option key={p} value={p}>{p}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[0.6875rem] uppercase tracking-widest font-bold text-slate-400 mb-2">Bank</label>
                      <select
                        value={filterBank}
                        onChange={(e) => setFilterBank(e.target.value)}
                        className="w-full bg-transparent border-b border-outline-variant px-3 py-2 text-[0.875rem] text-emerald-900 focus:outline-none focus:border-primary"
                      >
                        <option value="">All Banks</option>
                        {uniqueBanks.map(b => (
                          <option key={b} value={b}>{b}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[0.6875rem] uppercase tracking-widest font-bold text-slate-400 mb-2">Amount Range</label>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          value={amountMin}
                          onChange={(e) => setAmountMin(e.target.value)}
                          placeholder="Min"
                          min="0"
                          className="w-full bg-transparent border-b border-outline-variant px-3 py-2 text-[0.875rem] font-mono text-emerald-900 focus:outline-none focus:border-primary"
                        />
                        <span className="text-slate-400 text-xs">—</span>
                        <input
                          type="number"
                          value={amountMax}
                          onChange={(e) => setAmountMax(e.target.value)}
                          placeholder="Max"
                          min="0"
                          className="w-full bg-transparent border-b border-outline-variant px-3 py-2 text-[0.875rem] font-mono text-emerald-900 focus:outline-none focus:border-primary"
                        />
                      </div>
                    </div>

                    {(filterPayment || filterBank || amountMin || amountMax) && (
                      <button
                        onClick={() => { setFilterPayment(''); setFilterBank(''); setAmountMin(''); setAmountMax(''); }}
                        className="w-full py-2 text-[0.6875rem] uppercase font-bold tracking-widest text-red-600 hover:bg-white/40 transition-all"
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
                className={`w-full flex items-center justify-center gap-2 px-5 py-2.5 text-[0.6875rem] uppercase font-bold tracking-widest transition-all ${
                  dateFrom || dateTo
                    ? 'glass-panel refractive-edge text-primary'
                    : 'glass-panel refractive-edge text-slate-500 hover:bg-white/40'
                }`}
              >
                <Calendar className="w-3 h-3" />
                Date
                {(dateFrom || dateTo) && (
                  <span className="w-4 h-4 bg-primary text-white text-[9px] flex items-center justify-center">!</span>
                )}
                {showDatePicker ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              </button>

              {showDatePicker && (
                <div className="absolute right-0 top-full mt-2 w-72 glass-panel refractive-edge z-30">
                  <div className="p-4 space-y-4">
                    <div>
                      <label className="block text-[0.6875rem] uppercase tracking-widest font-bold text-slate-400 mb-2">From</label>
                      <input
                        type="date"
                        value={dateFrom}
                        onChange={(e) => setDateFrom(e.target.value)}
                        className="w-full bg-transparent border-b border-outline-variant px-3 py-2 text-[0.875rem] text-emerald-900 focus:outline-none focus:border-primary font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[0.6875rem] uppercase tracking-widest font-bold text-slate-400 mb-2">To</label>
                      <input
                        type="date"
                        value={dateTo}
                        onChange={(e) => setDateTo(e.target.value)}
                        className="w-full bg-transparent border-b border-outline-variant px-3 py-2 text-[0.875rem] text-emerald-900 focus:outline-none focus:border-primary font-mono"
                      />
                    </div>

                    {/* Quick presets */}
                    <div className="flex flex-wrap gap-2 pt-2">
                      <div className="refractive-divider mb-2" />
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
                          className="px-3 py-1 glass-panel refractive-edge text-[0.6875rem] uppercase font-bold tracking-widest text-slate-500 hover:bg-white/40 hover:text-emerald-900 transition-all"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>

                    {(dateFrom || dateTo) && (
                      <button
                        onClick={() => { setDateFrom(''); setDateTo(''); }}
                        className="w-full py-2 text-[0.6875rem] uppercase font-bold tracking-widest text-red-600 hover:bg-white/40 transition-all"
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
            <span className="text-[0.6875rem] uppercase tracking-widest font-bold text-slate-400">Active:</span>
            {filterPayment && (
              <span className="flex items-center gap-1 px-3 py-1 glass-panel refractive-edge text-[0.6875rem] font-bold text-emerald-800">
                <CreditCard className="w-3 h-3" />
                {filterPayment}
                <button onClick={() => setFilterPayment('')} className="hover:text-red-600"><X className="w-3 h-3" /></button>
              </span>
            )}
            {filterBank && (
              <span className="flex items-center gap-1 px-3 py-1 glass-panel refractive-edge text-[0.6875rem] font-bold text-emerald-800">
                <Building2 className="w-3 h-3" />
                {filterBank}
                <button onClick={() => setFilterBank('')} className="hover:text-red-600"><X className="w-3 h-3" /></button>
              </span>
            )}
            {(amountMin || amountMax) && (
              <span className="flex items-center gap-1 px-3 py-1 glass-panel refractive-edge text-[0.6875rem] font-bold font-mono text-emerald-800">
                Amount: {amountMin || '0'} — {amountMax || '∞'}
                <button onClick={() => { setAmountMin(''); setAmountMax(''); }} className="hover:text-red-600"><X className="w-3 h-3" /></button>
              </span>
            )}
            {(dateFrom || dateTo) && (
              <span className="flex items-center gap-1 px-3 py-1 glass-panel refractive-edge text-[0.6875rem] font-bold font-mono text-emerald-800">
                <Calendar className="w-3 h-3" />
                {dateFrom || '...'} → {dateTo || '...'}
                <button onClick={() => { setDateFrom(''); setDateTo(''); }} className="hover:text-red-600"><X className="w-3 h-3" /></button>
              </span>
            )}
            <button
              onClick={clearAllFilters}
              className="text-[0.6875rem] uppercase font-bold tracking-widest text-red-600 hover:underline ml-2"
            >
              Clear All
            </button>
          </div>
        )}
      </div>

      {/* Table */}
      <div className="glass-panel refractive-edge overflow-hidden">
        <div className="overflow-x-auto scrollbar-hide min-h-[300px] relative">
          {loading && (
            <div className="absolute inset-0 bg-white/30 flex items-center justify-center z-10 backdrop-blur-sm">
              <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
            </div>
          )}

          <table className="w-full text-left border-collapse min-w-[800px]">
            <thead>
              <tr className="bg-surface-container-low/50">
                <th className="px-8 py-5 text-[0.6875rem] uppercase tracking-[0.05em] font-bold text-slate-500">Date</th>
                <th className="px-8 py-5 text-[0.6875rem] uppercase tracking-[0.05em] font-bold text-slate-500">Merchant</th>
                <th className="px-8 py-5 text-[0.6875rem] uppercase tracking-[0.05em] font-bold text-slate-500">Category</th>
                <th className="px-8 py-5 text-[0.6875rem] uppercase tracking-[0.05em] font-bold text-slate-500">Payment</th>
                <th className="px-8 py-5 text-[0.6875rem] uppercase tracking-[0.05em] font-bold text-slate-500">Bank</th>
                <th className="px-8 py-5 text-[0.6875rem] uppercase tracking-[0.05em] font-bold text-slate-500 text-right">Amount</th>
                <th className="px-8 py-5 text-[0.6875rem] uppercase tracking-[0.05em] font-bold text-slate-500 text-right"></th>
              </tr>
            </thead>
            <tbody>
              {!loading && filtered.length === 0 ? (
                <tr>
                  <td colSpan="7" className="px-8 py-12 text-center text-slate-400 font-mono text-[0.875rem]">
                    {transactions.length > 0 && activeFilterCount > 0
                      ? 'No transactions match the current filters'
                      : 'No transactions found'}
                  </td>
                </tr>
              ) : paginatedTxns.map(tx => (
                <tr key={tx.id} className="border-b border-outline-variant/30 hover:bg-white/40 transition-colors group">
                  <td className="px-8 py-5 text-[0.875rem] font-mono text-slate-500">{new Date(tx.transaction_date || tx.date).toLocaleDateString()}</td>
                  <td className="px-8 py-5 text-[0.875rem] font-semibold text-emerald-900">{tx.merchant}</td>
                  <td className="px-8 py-5">
                    {editingId === tx.id ? (
                      <select
                        value={editCategory}
                        onChange={(e) => setEditCategory(e.target.value)}
                        className="text-[0.6875rem] uppercase font-bold px-3 py-1 bg-white/40 backdrop-blur-sm border border-primary/40 outline-none text-emerald-900"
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
                        className="px-3 py-1 bg-surface-container-high text-[0.6875rem] uppercase tracking-[0.05em] font-bold text-slate-600 hover:bg-white/60 hover:text-emerald-900 transition-all cursor-pointer"
                      >
                        {tx.category_name || 'Uncategorized'}
                      </button>
                    )}
                  </td>
                  <td className="px-8 py-5">
                    {tx.payment_method ? (
                      <button
                        onClick={() => setFilterPayment(tx.payment_method)}
                        className="flex items-center gap-1.5 text-[0.6875rem] text-slate-500 font-medium hover:text-primary transition-colors cursor-pointer"
                      >
                        <CreditCard className="w-3 h-3" />
                        {tx.payment_method}
                      </button>
                    ) : (
                      <span className="text-[0.6875rem] text-slate-400/50 italic">—</span>
                    )}
                  </td>
                  <td className="px-8 py-5">
                    {tx.bank_name ? (
                      <button
                        onClick={() => setFilterBank(tx.bank_name)}
                        className="flex items-center gap-1.5 text-[0.6875rem] text-slate-500 font-medium hover:text-primary transition-colors cursor-pointer"
                      >
                        <Building2 className="w-3 h-3" />
                        {tx.bank_name}
                      </button>
                    ) : (
                      <span className="text-[0.6875rem] text-slate-400/50 italic">—</span>
                    )}
                  </td>
                  <td className={`px-8 py-5 text-[0.875rem] font-bold text-right ${tx.amount > 0 ? 'text-red-600' : 'text-emerald-950'}`}>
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
                        className="w-24 text-right text-[0.875rem] font-bold px-2 py-1 bg-white/40 backdrop-blur-sm border border-primary/40 outline-none text-emerald-950"
                      />
                    ) : (
                      <span
                        onDoubleClick={() => startEditing(tx)}
                        title="Double-click to edit"
                        className="cursor-pointer font-display"
                      >
                        {tx.amount > 0 ? '-' : ''}{tx.amount.toLocaleString('en-IN', { style: 'currency', currency: 'INR' })}
                      </span>
                    )}
                  </td>
                  <td className="px-8 py-5 text-right">
                    {editingId === tx.id ? (
                      <div className="flex items-center gap-1 justify-end">
                        <button
                          onClick={() => saveEditing(tx.id)}
                          disabled={saving}
                          className="text-emerald-700 hover:text-emerald-900 transition-colors"
                          title="Save"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          onClick={cancelEditing}
                          className="text-slate-400 hover:text-red-600 transition-colors"
                          title="Cancel"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1 justify-end">
                        <button
                          onClick={() => startEditing(tx)}
                          className="text-slate-400 hover:text-primary transition-colors opacity-0 group-hover:opacity-100"
                          title="Edit"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget({ id: tx.id, merchant: tx.merchant })}
                          className="text-slate-400 hover:text-red-600 transition-colors opacity-0 group-hover:opacity-100"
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

        {/* Footer with pagination */}
        {!loading && (
          <div className="px-8 py-4 glass-panel border-t border-outline-variant/30 flex flex-col sm:flex-row items-center justify-between gap-4">
            <span className="text-[0.6875rem] font-mono text-slate-400 uppercase tracking-widest">
              {filtered.length} transaction{filtered.length !== 1 ? 's' : ''}
              {activeFilterCount > 0 && ` (of ${transactions.length} total)`}
              {' · '}Total: {filtered.reduce((sum, tx) => sum + tx.amount, 0).toLocaleString('en-IN', { style: 'currency', currency: 'INR' })}
            </span>

            {totalPages > 1 && (
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="p-1.5 text-slate-500 hover:text-emerald-900 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                {Array.from({ length: totalPages }, (_, i) => i + 1)
                  .filter(page => page === 1 || page === totalPages || Math.abs(page - currentPage) <= 1)
                  .reduce((acc, page, idx, arr) => {
                    if (idx > 0 && page - arr[idx - 1] > 1) {
                      acc.push('...');
                    }
                    acc.push(page);
                    return acc;
                  }, [])
                  .map((item, idx) =>
                    item === '...' ? (
                      <span key={`dots-${idx}`} className="px-1 text-slate-400 text-xs">...</span>
                    ) : (
                      <button
                        key={item}
                        onClick={() => setCurrentPage(item)}
                        className={`min-w-[28px] h-7 text-[0.6875rem] font-bold transition-all ${
                          currentPage === item
                            ? 'glass-panel refractive-edge text-emerald-900'
                            : 'text-slate-500 hover:text-emerald-900 hover:bg-white/40'
                        }`}
                      >
                        {item}
                      </button>
                    )
                  )}

                <button
                  onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  className="p-1.5 text-slate-500 hover:text-emerald-900 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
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
