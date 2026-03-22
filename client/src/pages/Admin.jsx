import { useState, useEffect, useRef } from 'react';
import { fetchWithAuth, AuthError } from '../lib/api';
import { useNavigate } from 'react-router-dom';
import {
  Shield, Users, CreditCard, Receipt, Search, X, Save,
  ChevronDown, Crown, Zap, UserX, Clock, Eye
} from 'lucide-react';

const TIER_OPTIONS = [
  { value: 'pro', label: 'Pro', color: 'emerald' },
  { value: 'plus', label: 'Plus', color: 'blue' },
  { value: 'trial', label: 'Trial', color: 'amber' },
  { value: 'basic', label: 'Free', color: 'slate' },
];

function tierBadge(tier) {
  const map = {
    pro: { bg: 'bg-emerald-100', text: 'text-emerald-800', icon: Crown },
    plus: { bg: 'bg-blue-100', text: 'text-blue-800', icon: Zap },
    trial: { bg: 'bg-amber-100', text: 'text-amber-800', icon: Clock },
  };
  const style = map[tier] || { bg: 'bg-slate-100', text: 'text-slate-600', icon: UserX };
  const Icon = style.icon;
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 ${style.bg} ${style.text} text-[10px] uppercase font-bold tracking-wider`}>
      <Icon className="w-3 h-3" />
      {tier || 'free'}
    </span>
  );
}

function subStatusBadge(status) {
  if (!status) return <span className="text-[10px] text-slate-400 uppercase tracking-wider">—</span>;
  const map = {
    active: 'bg-emerald-100 text-emerald-800',
    created: 'bg-blue-100 text-blue-800',
    cancelled: 'bg-red-100 text-red-800',
    past_due: 'bg-amber-100 text-amber-800',
    expired: 'bg-slate-100 text-slate-600',
  };
  return (
    <span className={`inline-flex px-2 py-0.5 ${map[status] || 'bg-slate-100 text-slate-600'} text-[10px] uppercase font-bold tracking-wider`}>
      {status}
    </span>
  );
}

function StatCard({ icon: Icon, label, value, accent = 'emerald' }) {
  return (
    <div className="glass-panel refractive-edge p-6 hover:bg-white/60 transition-all cursor-default group">
      <div className="flex items-center gap-2 mb-4">
        <Icon className={`w-4 h-4 text-${accent}-700`} />
        <p className="uppercase tracking-[0.1em] text-[0.6875rem] text-slate-500 font-bold group-hover:text-emerald-700 transition-colors">
          {label}
        </p>
      </div>
      <h4 className="font-display text-[2.5rem] leading-tight text-emerald-900 font-medium">{value}</h4>
    </div>
  );
}

function EditUserModal({ user, onClose, onSave }) {
  const modalRef = useRef(null);
  const [form, setForm] = useState({
    full_name: user.full_name || '',
    email: user.email || '',
    tier: user.tier || 'basic',
    company: user.company || '',
    role: user.role || '',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [onClose]);

  const handleBackdrop = (e) => {
    if (modalRef.current && !modalRef.current.contains(e.target)) onClose();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      // Only send changed fields
      const updates = {};
      if (form.full_name !== (user.full_name || '')) updates.full_name = form.full_name;
      if (form.email !== (user.email || '')) updates.email = form.email;
      if (form.tier !== (user.tier || 'basic')) updates.tier = form.tier;
      if (form.company !== (user.company || '')) updates.company = form.company || null;
      if (form.role !== (user.role || '')) updates.role = form.role || null;

      if (Object.keys(updates).length === 0) { onClose(); return; }

      const updated = await fetchWithAuth(`/admin/users/${user.id}`, {
        method: 'PATCH',
        body: JSON.stringify(updates),
      });
      onSave(updated);
    } catch (err) {
      console.error('[Admin] Update error:', err);
      alert('Failed to update user: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[9998] flex items-center justify-center bg-black/60 backdrop-blur-md"
      onMouseDown={handleBackdrop}
    >
      <div
        ref={modalRef}
        className="refractive-edge rounded-none bg-white shadow-[0_40px_100px_-20px_rgba(0,0,0,0.15)] w-full max-w-md mx-4 animate-scale-in"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 pt-6 pb-2">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 flex items-center justify-center bg-primary/10 rounded-none">
              <Eye className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h3 className="text-sm font-display font-semibold text-emerald-900">Edit User</h3>
              <p className="text-[10px] text-slate-400 font-mono">{user.id.slice(0, 8)}...</p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-500 hover:text-emerald-900 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="refractive-divider mx-6 my-2" />

        {/* Form */}
        <form onSubmit={handleSubmit} className="px-6 py-4 space-y-4">
          {/* Avatar + name preview */}
          <div className="flex items-center gap-3 mb-2">
            {user.avatar_url ? (
              <img src={user.avatar_url} alt="" referrerPolicy="no-referrer" className="w-10 h-10 rounded-none border border-outline-variant object-cover" />
            ) : (
              <div className="w-10 h-10 bg-emerald-50 border border-outline-variant flex items-center justify-center text-sm font-bold text-emerald-700 uppercase rounded-none">
                {(user.full_name || user.email || '?').charAt(0)}
              </div>
            )}
            <div>
              <p className="text-sm font-medium text-emerald-900">{user.full_name || 'Unnamed'}</p>
              <p className="text-[10px] text-slate-400 font-mono">{user.email}</p>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[0.6875rem] uppercase font-bold text-slate-500 tracking-[0.1em]">Full Name</label>
            <input
              type="text"
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              className="w-full bg-transparent border-0 border-b border-outline-variant px-0 py-2 text-xs text-emerald-900 placeholder:text-slate-400 focus:outline-none focus:border-b-2 focus:border-primary rounded-none"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[0.6875rem] uppercase font-bold text-slate-500 tracking-[0.1em]">Email</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full bg-transparent border-0 border-b border-outline-variant px-0 py-2 text-xs text-emerald-900 placeholder:text-slate-400 focus:outline-none focus:border-b-2 focus:border-primary rounded-none"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[0.6875rem] uppercase font-bold text-slate-500 tracking-[0.1em]">Tier</label>
            <div className="relative">
              <select
                value={form.tier}
                onChange={(e) => setForm({ ...form, tier: e.target.value })}
                className="w-full bg-transparent border-0 border-b border-outline-variant px-0 py-2 text-xs text-emerald-900 focus:outline-none focus:border-b-2 focus:border-primary rounded-none appearance-none cursor-pointer"
              >
                {TIER_OPTIONS.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-0 top-2.5 pointer-events-none" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-[0.6875rem] uppercase font-bold text-slate-500 tracking-[0.1em]">Company</label>
              <input
                type="text"
                value={form.company}
                onChange={(e) => setForm({ ...form, company: e.target.value })}
                placeholder="Optional"
                className="w-full bg-transparent border-0 border-b border-outline-variant px-0 py-2 text-xs text-emerald-900 placeholder:text-slate-400 focus:outline-none focus:border-b-2 focus:border-primary rounded-none"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[0.6875rem] uppercase font-bold text-slate-500 tracking-[0.1em]">Role</label>
              <input
                type="text"
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                placeholder="Optional"
                className="w-full bg-transparent border-0 border-b border-outline-variant px-0 py-2 text-xs text-emerald-900 placeholder:text-slate-400 focus:outline-none focus:border-b-2 focus:border-primary rounded-none"
              />
            </div>
          </div>

          {/* Actions */}
          <div className="refractive-divider -mx-6 mt-4" />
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
              disabled={saving}
              className="glass-button-glow px-4 py-2 text-[0.6875rem] uppercase tracking-[0.05em] font-medium text-white rounded-none disabled:opacity-50 flex items-center gap-2"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function Admin() {
  const navigate = useNavigate();
  const [isAdmin, setIsAdmin] = useState(null); // null = loading
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [editingUser, setEditingUser] = useState(null);

  // Check admin access first
  useEffect(() => {
    async function checkAdmin() {
      try {
        const data = await fetchWithAuth('/admin/check');
        if (!data.is_admin) {
          navigate('/dashboard', { replace: true });
          return;
        }
        setIsAdmin(true);
      } catch (error) {
        if (error instanceof AuthError) return;
        navigate('/dashboard', { replace: true });
      }
    }
    checkAdmin();
  }, [navigate]);

  // Load data once confirmed admin
  useEffect(() => {
    if (!isAdmin) return;

    async function loadData() {
      try {
        const [statsData, usersData] = await Promise.all([
          fetchWithAuth('/admin/stats'),
          fetchWithAuth('/admin/users'),
        ]);
        setStats(statsData);
        setUsers(usersData);
      } catch (error) {
        if (error instanceof AuthError) return;
        console.error('[Admin] Load error:', error);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [isAdmin]);

  const handleSaveUser = (updated) => {
    setUsers((prev) => prev.map((u) => (u.id === updated.id ? { ...u, ...updated } : u)));
    setEditingUser(null);
  };

  // Filter users
  const filtered = users.filter((u) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      (u.full_name || '').toLowerCase().includes(q) ||
      (u.email || '').toLowerCase().includes(q) ||
      (u.tier || '').toLowerCase().includes(q) ||
      (u.id || '').toLowerCase().includes(q)
    );
  });

  const memberSince = (dateStr) => {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    const now = new Date();
    const diffMs = now - d;
    const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    if (days < 1) return 'Today';
    if (days === 1) return '1 day';
    if (days < 30) return `${days} days`;
    const months = Math.floor(days / 30);
    if (months === 1) return '1 month';
    if (months < 12) return `${months} months`;
    const years = Math.floor(months / 12);
    return years === 1 ? '1 year' : `${years} years`;
  };

  // Loading / access check
  if (isAdmin === null) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="animate-spin w-8 h-8 border-4 border-emerald-600 border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-8 scrollbar-hide">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 mb-8 refractive-edge border-t-0 border-l-0 border-r-0">
        <div>
          <h2 className="text-3xl md:text-4xl font-display font-medium text-emerald-900 italic">Admin Console</h2>
          <p className="text-slate-500 text-[0.6875rem] uppercase tracking-[0.1em] mt-2 font-bold">Platform management & user oversight</p>
        </div>
        <div className="flex items-center gap-2 px-3 py-1.5 bg-emerald-50 border border-emerald-200">
          <Shield className="w-4 h-4 text-emerald-600" />
          <span className="text-[0.6875rem] uppercase tracking-[0.1em] font-bold text-emerald-600">Admin Access</span>
        </div>
      </div>

      {/* Stats Grid */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 md:gap-4 mb-8">
          <StatCard icon={Users} label="Total Users" value={stats.total_users} />
          <StatCard icon={Crown} label="Pro" value={stats.pro_users} />
          <StatCard icon={Zap} label="Plus" value={stats.plus_users} />
          <StatCard icon={Clock} label="Trial" value={stats.trial_users} />
          <StatCard icon={UserX} label="Free" value={stats.free_users} />
          <StatCard icon={Receipt} label="Transactions" value={stats.total_transactions.toLocaleString('en-IN')} />
        </div>
      )}

      {/* Users Section */}
      <section className="glass-panel refractive-edge rounded-none p-6 md:p-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <h3 className="text-[0.6875rem] uppercase tracking-[0.1em] font-bold text-slate-500 flex items-center gap-2">
            <Users className="w-4 h-4 text-emerald-700" />
            All Users ({filtered.length})
          </h3>

          {/* Search */}
          <div className="relative w-full md:w-72">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-0 top-2.5" />
            <input
              type="text"
              placeholder="Search by name, email, tier..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-transparent border-0 border-b border-outline-variant pl-6 pr-6 py-2 text-xs text-emerald-900 placeholder:text-slate-400 focus:outline-none focus:border-b-2 focus:border-primary rounded-none"
            />
            {search && (
              <button onClick={() => setSearch('')} className="absolute right-0 top-2.5 text-slate-400 hover:text-emerald-900">
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin w-6 h-6 border-3 border-emerald-600 border-t-transparent rounded-full" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-xs text-slate-400">No users found.</p>
          </div>
        ) : (
          <div className="space-y-1">
            {/* Table header (desktop) */}
            <div className="hidden md:grid md:grid-cols-[auto_1fr_1fr_80px_80px_80px_80px_60px] gap-4 items-center px-4 py-2 text-[10px] uppercase tracking-[0.1em] font-bold text-slate-400">
              <span className="w-8" />
              <span>Name</span>
              <span>Email</span>
              <span>Tier</span>
              <span>Sub</span>
              <span>Txns</span>
              <span>Member</span>
              <span />
            </div>

            <div className="refractive-divider" />

            {/* User rows */}
            {filtered.map((user) => (
              <div
                key={user.id}
                className="group grid grid-cols-1 md:grid-cols-[auto_1fr_1fr_80px_80px_80px_80px_60px] gap-2 md:gap-4 items-center px-4 py-3 hover:bg-primary/[0.03] transition-colors border-b border-outline-variant/20 last:border-0"
              >
                {/* Avatar */}
                <div className="hidden md:block">
                  {user.avatar_url ? (
                    <img src={user.avatar_url} alt="" referrerPolicy="no-referrer" className="w-8 h-8 rounded-none border border-outline-variant/40 object-cover" />
                  ) : (
                    <div className="w-8 h-8 bg-emerald-50 border border-outline-variant/40 flex items-center justify-center text-[10px] font-bold text-emerald-700 uppercase rounded-none">
                      {(user.full_name || user.email || '?').charAt(0)}
                    </div>
                  )}
                </div>

                {/* Name (mobile: includes avatar) */}
                <div className="flex items-center gap-3 md:block">
                  <div className="md:hidden">
                    {user.avatar_url ? (
                      <img src={user.avatar_url} alt="" referrerPolicy="no-referrer" className="w-8 h-8 rounded-none border border-outline-variant/40 object-cover" />
                    ) : (
                      <div className="w-8 h-8 bg-emerald-50 border border-outline-variant/40 flex items-center justify-center text-[10px] font-bold text-emerald-700 uppercase rounded-none">
                        {(user.full_name || user.email || '?').charAt(0)}
                      </div>
                    )}
                  </div>
                  <div>
                    <p className="text-xs font-medium text-emerald-900 truncate">{user.full_name || 'Unnamed'}</p>
                    <p className="md:hidden text-[10px] text-slate-400 font-mono truncate">{user.email}</p>
                  </div>
                </div>

                {/* Email (desktop only) */}
                <p className="hidden md:block text-xs text-slate-500 font-mono truncate">{user.email || '—'}</p>

                {/* Tier */}
                <div className="hidden md:block">{tierBadge(user.tier)}</div>

                {/* Sub status */}
                <div className="hidden md:block">{subStatusBadge(user.sub_status)}</div>

                {/* Transaction count */}
                <p className="hidden md:block text-xs font-mono text-emerald-900">{user.transaction_count}</p>

                {/* Member since */}
                <p className="hidden md:block text-[10px] text-slate-400">{memberSince(user.created_at)}</p>

                {/* Mobile: extra info row */}
                <div className="flex md:hidden items-center gap-2 flex-wrap pl-11">
                  {tierBadge(user.tier)}
                  {subStatusBadge(user.sub_status)}
                  <span className="text-[10px] text-slate-400 font-mono">{user.transaction_count} txns</span>
                  <span className="text-[10px] text-slate-400">{memberSince(user.created_at)}</span>
                </div>

                {/* Edit button */}
                <div className="hidden md:flex justify-end">
                  <button
                    onClick={() => setEditingUser(user)}
                    className="px-2.5 py-1 text-[10px] uppercase tracking-[0.05em] font-bold text-slate-400 hover:text-white hover:bg-emerald-700 transition-all rounded-none opacity-0 group-hover:opacity-100"
                  >
                    Edit
                  </button>
                </div>

                {/* Mobile edit */}
                <div className="md:hidden pl-11">
                  <button
                    onClick={() => setEditingUser(user)}
                    className="px-3 py-1.5 text-[10px] uppercase tracking-[0.05em] font-bold border border-outline-variant text-emerald-700 hover:bg-primary/5 transition-all rounded-none"
                  >
                    Edit User
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Edit Modal */}
      {editingUser && (
        <EditUserModal
          user={editingUser}
          onClose={() => setEditingUser(null)}
          onSave={handleSaveUser}
        />
      )}
    </div>
  );
}
