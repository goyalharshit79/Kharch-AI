import { useState, useEffect, useRef } from 'react';
import { fetchWithAuth, AuthError } from '../lib/api';
import { useNavigate } from 'react-router-dom';
import {
  Shield, Users, CreditCard, Receipt, Search, X, Save,
  ChevronDown, Crown, Zap, UserX, Clock, Eye, Trash2,
  RefreshCw, CheckCircle, AlertTriangle, Mail, Database,
  Calendar, Activity
} from 'lucide-react';

const TIER_OPTIONS = [
  { value: 'pro',   label: 'Pro',   color: 'emerald' },
  { value: 'plus',  label: 'Plus',  color: 'blue' },
  { value: 'trial', label: 'Trial', color: 'amber' },
  { value: '',      label: 'Free',  color: 'slate' },
];

const BILLING_OPTIONS = [
  { value: 'monthly', label: 'Monthly' },
  { value: 'yearly',  label: 'Yearly' },
];

function tierBadge(tier) {
  const map = {
    pro:   { bg: 'bg-emerald-100', text: 'text-emerald-800', icon: Crown },
    plus:  { bg: 'bg-blue-100',    text: 'text-blue-800',    icon: Zap },
    trial: { bg: 'bg-amber-100',   text: 'text-amber-800',   icon: Clock },
  };
  const style = map[tier] || { bg: 'bg-slate-100', text: 'text-slate-500', icon: UserX };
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
    active:    'bg-emerald-100 text-emerald-800',
    created:   'bg-blue-100 text-blue-800',
    cancelled: 'bg-red-100 text-red-800',
    past_due:  'bg-amber-100 text-amber-800',
    expired:   'bg-slate-100 text-slate-500',
  };
  return (
    <span className={`inline-flex px-2 py-0.5 ${map[status] || 'bg-slate-100 text-slate-500'} text-[10px] uppercase font-bold tracking-wider`}>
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

function fmtDate(str) {
  if (!str) return '—';
  return new Date(str).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function fmtDateTime(str) {
  if (!str) return '—';
  return new Date(str).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function memberSince(dateStr) {
  if (!dateStr) return '—';
  const days = Math.floor((Date.now() - new Date(dateStr)) / 86400000);
  if (days < 1) return 'Today';
  if (days < 30) return `${days}d`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo`;
  return `${Math.floor(months / 12)}yr`;
}

// ── User Detail Modal ─────────────────────────────────────────────────────────

function UserDetailModal({ user, onClose, onSave, onDelete }) {
  const modalRef = useRef(null);
  const [tab, setTab] = useState('profile'); // 'profile' | 'subscription' | 'plan'
  const [form, setForm] = useState({
    full_name: user.full_name || '',
    email: user.email || '',
    company: user.company || '',
    role: user.role || '',
  });
  const [planForm, setPlanForm] = useState({
    tier: user.tier || '',
    billing_cycle: user.sub_billing_cycle || user.plan_billing || 'monthly',
  });
  const [saving, setSaving] = useState(false);
  const [settingPlan, setSettingPlan] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [onClose]);

  const handleBackdrop = (e) => {
    if (modalRef.current && !modalRef.current.contains(e.target)) onClose();
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updates = {};
      if (form.full_name !== (user.full_name || '')) updates.full_name = form.full_name;
      if (form.email !== (user.email || '')) updates.email = form.email;
      if (form.company !== (user.company || '')) updates.company = form.company || null;
      if (form.role !== (user.role || '')) updates.role = form.role || null;
      if (Object.keys(updates).length === 0) { onClose(); return; }
      const updated = await fetchWithAuth(`/admin/users/${user.id}`, {
        method: 'PATCH',
        body: JSON.stringify(updates),
      });
      onSave(updated);
    } catch (err) {
      alert('Failed to update user: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleSetPlan = async () => {
    setSettingPlan(true);
    try {
      await fetchWithAuth(`/admin/users/${user.id}/set-plan`, {
        method: 'POST',
        body: JSON.stringify({
          tier: planForm.tier || null,
          billing_cycle: planForm.tier ? planForm.billing_cycle : null,
        }),
      });
      onSave({ ...user, tier: planForm.tier || null, plan_billing: planForm.billing_cycle });
    } catch (err) {
      alert('Failed to set plan: ' + err.message);
    } finally {
      setSettingPlan(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await fetchWithAuth(`/admin/users/${user.id}`, { method: 'DELETE' });
      onDelete(user.id);
    } catch (err) {
      alert('Failed to delete user: ' + err.message);
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[9998] flex items-center justify-center bg-black/60 backdrop-blur-md"
      onMouseDown={handleBackdrop}
    >
      <div
        ref={modalRef}
        className="refractive-edge bg-white shadow-2xl w-full max-w-xl mx-4 max-h-[90vh] overflow-y-auto"
        onMouseDown={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            {user.avatar_url ? (
              <img src={user.avatar_url} alt="" referrerPolicy="no-referrer" className="w-10 h-10 border border-slate-200 object-cover" />
            ) : (
              <div className="w-10 h-10 bg-emerald-50 border border-slate-200 flex items-center justify-center text-sm font-bold text-emerald-700 uppercase">
                {(user.full_name || user.email || '?').charAt(0)}
              </div>
            )}
            <div>
              <p className="text-sm font-semibold text-emerald-900">{user.full_name || 'Unnamed'}</p>
              <p className="text-[10px] text-slate-400 font-mono">{user.email}</p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-slate-100">
          {[
            { key: 'profile', label: 'Profile' },
            { key: 'subscription', label: 'Subscription' },
            { key: 'plan', label: 'Set Plan' },
          ].map(t => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`px-5 py-3 text-[10px] uppercase tracking-widest font-bold transition-colors ${
                tab === t.key
                  ? 'text-emerald-700 border-b-2 border-emerald-600 -mb-px'
                  : 'text-slate-400 hover:text-slate-600'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="p-6">

          {/* ── Profile Tab ── */}
          {tab === 'profile' && (
            <form onSubmit={handleSaveProfile} className="space-y-4">
              {/* Read-only info */}
              <div className="bg-slate-50 border border-slate-100 p-4 space-y-2 text-[11px] font-mono">
                <div className="flex justify-between">
                  <span className="text-slate-400">UUID</span>
                  <span className="text-slate-700 select-all">{user.id}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Joined</span>
                  <span className="text-slate-700">{fmtDateTime(user.created_at)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Last updated</span>
                  <span className="text-slate-700">{fmtDateTime(user.updated_at)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Last Gmail sync</span>
                  <span className="text-slate-700">{fmtDateTime(user.last_synced_at)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Onboarded</span>
                  <span className={user.onboarding_completed ? 'text-emerald-700' : 'text-slate-400'}>
                    {user.onboarding_completed ? 'Yes' : 'No'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Transactions</span>
                  <span className="text-slateald-700">{user.transaction_count ?? 0}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Emails synced</span>
                  <span className="text-slate-700">{user.email_sync_count ?? 0}</span>
                </div>
              </div>

              {/* Editable fields */}
              {[
                { label: 'Full Name', key: 'full_name', type: 'text' },
                { label: 'Email', key: 'email', type: 'email' },
                { label: 'Company', key: 'company', type: 'text' },
                { label: 'Role', key: 'role', type: 'text' },
              ].map(({ label, key, type }) => (
                <div key={key} className="space-y-1">
                  <label className="text-[0.6875rem] uppercase font-bold text-slate-400 tracking-[0.1em]">{label}</label>
                  <input
                    type={type}
                    value={form[key]}
                    onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                    className="w-full bg-transparent border-b border-slate-200 py-2 text-xs text-emerald-900 placeholder:text-slate-300 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              ))}

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="glass-button-glow px-4 py-2 text-[0.6875rem] uppercase tracking-widest font-bold text-white disabled:opacity-50 flex items-center gap-2"
                >
                  <Save className="w-3.5 h-3.5" />
                  {saving ? 'Saving...' : 'Save'}
                </button>
              </div>
            </form>
          )}

          {/* ── Subscription Tab ── */}
          {tab === 'subscription' && (
            <div className="space-y-3 text-[11px] font-mono">
              {[
                { label: 'Tier',              value: user.tier || 'free' },
                { label: 'Plan billing',      value: user.plan_billing || '—' },
                { label: 'Plan renews',       value: fmtDate(user.plan_renews) },
                { label: 'Sub plan',          value: user.sub_plan || '—' },
                { label: 'Sub status',        value: user.sub_status || '—' },
                { label: 'Sub billing cycle', value: user.sub_billing_cycle || '—' },
                { label: 'Sub period end',    value: fmtDate(user.sub_current_period_end) },
                { label: 'Sub cancelled at',  value: fmtDateTime(user.sub_cancelled_at) },
                { label: 'Trial started',     value: fmtDateTime(user.trial_started_at) },
                { label: 'Trial ends',        value: fmtDateTime(user.trial_ends_at) },
                { label: 'Razorpay sub ID',   value: user.sub_razorpay_id || '—' },
              ].map(({ label, value }) => (
                <div key={label} className="flex justify-between items-start border-b border-slate-50 pb-2">
                  <span className="text-slate-400 w-44 shrink-0">{label}</span>
                  <span className="text-slate-700 text-right break-all">{value}</span>
                </div>
              ))}
            </div>
          )}

          {/* ── Set Plan Tab ── */}
          {tab === 'plan' && (
            <div className="space-y-5">
              <div className="bg-amber-50 border border-amber-200 p-3 text-xs text-amber-700">
                Bypasses Razorpay. Use for manual grants, corrections, or testing.
                Sets profile tier and creates/updates a subscription record directly.
              </div>

              <div className="space-y-1">
                <label className="text-[0.6875rem] uppercase font-bold text-slate-400 tracking-[0.1em]">Plan Tier</label>
                <div className="relative">
                  <select
                    value={planForm.tier}
                    onChange={(e) => setPlanForm({ ...planForm, tier: e.target.value })}
                    className="w-full bg-white border border-slate-200 px-3 py-2 text-xs text-emerald-900 focus:outline-none focus:border-emerald-500 appearance-none cursor-pointer"
                  >
                    {TIER_OPTIONS.map((t) => (
                      <option key={t.value} value={t.value}>{t.label}</option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-2.5 pointer-events-none" />
                </div>
              </div>

              {planForm.tier && planForm.tier !== 'trial' && (
                <div className="space-y-1">
                  <label className="text-[0.6875rem] uppercase font-bold text-slate-400 tracking-[0.1em]">Billing Cycle</label>
                  <div className="relative">
                    <select
                      value={planForm.billing_cycle}
                      onChange={(e) => setPlanForm({ ...planForm, billing_cycle: e.target.value })}
                      className="w-full bg-white border border-slate-200 px-3 py-2 text-xs text-emerald-900 focus:outline-none focus:border-emerald-500 appearance-none cursor-pointer"
                    >
                      {BILLING_OPTIONS.map((b) => (
                        <option key={b.value} value={b.value}>{b.label}</option>
                      ))}
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-2.5 pointer-events-none" />
                  </div>
                </div>
              )}

              <div className="flex items-center gap-3 pt-2 border-t border-slate-100">
                <div className="text-xs text-slate-500">
                  Current: {tierBadge(user.tier)}
                </div>
                <div className="text-slate-300">→</div>
                <div className="text-xs text-slate-500">
                  New: {tierBadge(planForm.tier || null)}
                </div>
              </div>

              <button
                onClick={handleSetPlan}
                disabled={settingPlan}
                className="w-full py-2.5 bg-emerald-700 text-white text-[0.6875rem] uppercase tracking-widest font-bold hover:bg-emerald-600 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
              >
                <CheckCircle className="w-3.5 h-3.5" />
                {settingPlan ? 'Applying...' : 'Apply Plan Change'}
              </button>
            </div>
          )}

          {/* ── Delete Zone ── */}
          <div className="mt-8 pt-6 border-t border-red-100">
            {!confirmDelete ? (
              <button
                onClick={() => setConfirmDelete(true)}
                className="flex items-center gap-2 text-xs text-red-500 hover:text-red-700 font-semibold transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete this user & all their data
              </button>
            ) : (
              <div className="bg-red-50 border border-red-200 p-4 space-y-3">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <p className="text-xs text-red-700">
                    This permanently deletes <strong>{user.full_name || user.email}</strong> and all their transactions, subscriptions, and synced emails. <strong>This cannot be undone.</strong>
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => setConfirmDelete(false)}
                    className="flex-1 py-2 bg-white border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition-all"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleDelete}
                    disabled={deleting}
                    className="flex-1 py-2 bg-red-600 text-white text-xs font-semibold hover:bg-red-700 transition-all disabled:opacity-50"
                  >
                    {deleting ? 'Deleting...' : 'Yes, Delete Permanently'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Main Admin Page ───────────────────────────────────────────────────────────

export default function Admin() {
  const navigate = useNavigate();
  const [isAdmin, setIsAdmin] = useState(null);
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [tierFilter, setTierFilter] = useState('');
  const [detailUser, setDetailUser] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const checkAndLoad = async () => {
    try {
      const data = await fetchWithAuth('/admin/check');
      if (!data.is_admin) { navigate('/dashboard', { replace: true }); return; }
      setIsAdmin(true);
    } catch (error) {
      if (error instanceof AuthError) return;
      navigate('/dashboard', { replace: true });
    }
  };

  useEffect(() => { checkAndLoad(); }, []);

  const loadData = async () => {
    if (!isAdmin) return;
    setRefreshing(true);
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
      setRefreshing(false);
    }
  };

  useEffect(() => { if (isAdmin) loadData(); }, [isAdmin]);

  const handleSaveUser = (updated) => {
    setUsers((prev) => prev.map((u) => (u.id === updated.id ? { ...u, ...updated } : u)));
    setDetailUser(null);
  };

  const handleDeleteUser = (deletedId) => {
    setUsers((prev) => prev.filter((u) => u.id !== deletedId));
    setDetailUser(null);
  };

  const filtered = users.filter((u) => {
    if (tierFilter && (u.tier || '') !== tierFilter) return false;
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      (u.full_name || '').toLowerCase().includes(q) ||
      (u.email || '').toLowerCase().includes(q) ||
      (u.tier || '').toLowerCase().includes(q) ||
      (u.id || '').toLowerCase().includes(q) ||
      (u.sub_razorpay_id || '').toLowerCase().includes(q)
    );
  });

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
          <p className="text-slate-500 text-[0.6875rem] uppercase tracking-[0.1em] mt-2 font-bold">
            Platform management · {users.length} users
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={loadData}
            disabled={refreshing}
            className="flex items-center gap-2 px-3 py-1.5 glass-panel refractive-edge text-[0.6875rem] uppercase font-bold tracking-widest text-slate-500 hover:text-emerald-700 transition-all disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <div className="flex items-center gap-2 px-3 py-1.5 bg-emerald-50 border border-emerald-200">
            <Shield className="w-4 h-4 text-emerald-600" />
            <span className="text-[0.6875rem] uppercase tracking-[0.1em] font-bold text-emerald-600">Admin</span>
          </div>
        </div>
      </div>

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3 mb-8">
          <StatCard icon={Users}     label="Users"       value={stats.total_users} />
          <StatCard icon={Crown}     label="Pro"         value={stats.pro_users} accent="emerald" />
          <StatCard icon={Zap}       label="Plus"        value={stats.plus_users} accent="blue" />
          <StatCard icon={Clock}     label="Trial"       value={stats.trial_users} accent="amber" />
          <StatCard icon={UserX}     label="Free"        value={stats.free_users} accent="slate" />
          <StatCard icon={Activity}  label="Active Subs" value={stats.active_subscriptions} accent="emerald" />
          <StatCard icon={Receipt}   label="Transactions" value={stats.total_transactions.toLocaleString('en-IN')} />
        </div>
      )}

      {/* Users Table */}
      <section className="glass-panel refractive-edge rounded-none p-6 md:p-8">
        {/* Toolbar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <h3 className="text-[0.6875rem] uppercase tracking-[0.1em] font-bold text-slate-500 flex items-center gap-2">
            <Users className="w-4 h-4 text-emerald-700" />
            All Users ({filtered.length}{tierFilter || search ? ' filtered' : ''})
          </h3>

          <div className="flex flex-wrap items-center gap-2">
            {/* Tier filter pills */}
            <div className="flex items-center gap-1">
              {[{ value: '', label: 'All' }, ...TIER_OPTIONS].map((t) => (
                <button
                  key={t.value}
                  onClick={() => setTierFilter(t.value)}
                  className={`px-3 py-1 text-[10px] uppercase font-bold tracking-widest transition-all ${
                    tierFilter === t.value
                      ? 'bg-emerald-700 text-white'
                      : 'text-slate-400 hover:text-emerald-700 border border-slate-200'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Search */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
              <input
                type="text"
                placeholder="Search name, email, UUID..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="bg-white border border-slate-200 pl-8 pr-8 py-1.5 text-xs text-emerald-900 placeholder:text-slate-300 focus:outline-none focus:border-emerald-500 w-56"
              />
              {search && (
                <button onClick={() => setSearch('')} className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600">
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <div className="animate-spin w-6 h-6 border-2 border-emerald-600 border-t-transparent rounded-full" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-xs text-slate-400">No users found.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            {/* Table header */}
            <div className="min-w-[900px]">
              <div className="grid grid-cols-[32px_1fr_1fr_90px_80px_70px_70px_70px_70px_50px] gap-3 px-3 py-2 text-[10px] uppercase tracking-[0.1em] font-bold text-slate-400 border-b border-slate-100">
                <span />
                <span>Name / Email</span>
                <span>UUID</span>
                <span>Tier</span>
                <span>Sub</span>
                <span>Txns</span>
                <span>Emails</span>
                <span>Joined</span>
                <span>Last Sync</span>
                <span />
              </div>

              {filtered.map((user) => (
                <div
                  key={user.id}
                  className="group grid grid-cols-[32px_1fr_1fr_90px_80px_70px_70px_70px_70px_50px] gap-3 items-center px-3 py-2.5 border-b border-slate-50 last:border-0 hover:bg-emerald-50/30 transition-colors cursor-pointer"
                  onClick={() => setDetailUser(user)}
                >
                  {/* Avatar */}
                  <div>
                    {user.avatar_url ? (
                      <img src={user.avatar_url} alt="" referrerPolicy="no-referrer" className="w-7 h-7 border border-slate-200 object-cover rounded-sm" />
                    ) : (
                      <div className="w-7 h-7 bg-emerald-50 border border-slate-200 flex items-center justify-center text-[10px] font-bold text-emerald-700 uppercase">
                        {(user.full_name || user.email || '?').charAt(0)}
                      </div>
                    )}
                  </div>

                  {/* Name + email */}
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-emerald-900 truncate">{user.full_name || 'Unnamed'}</p>
                    <p className="text-[10px] text-slate-400 font-mono truncate">{user.email || '—'}</p>
                  </div>

                  {/* UUID */}
                  <p className="text-[10px] text-slate-400 font-mono truncate">{user.id}</p>

                  {/* Tier */}
                  <div>{tierBadge(user.tier)}</div>

                  {/* Sub status */}
                  <div>{subStatusBadge(user.sub_status)}</div>

                  {/* Transactions */}
                  <p className="text-xs font-mono text-slate-600">{user.transaction_count ?? 0}</p>

                  {/* Emails synced */}
                  <p className="text-xs font-mono text-slate-600">{user.email_sync_count ?? 0}</p>

                  {/* Joined */}
                  <p className="text-[10px] text-slate-400">{memberSince(user.created_at)}</p>

                  {/* Last sync */}
                  <p className="text-[10px] text-slate-400">
                    {user.last_synced_at ? memberSince(user.last_synced_at) + ' ago' : '—'}
                  </p>

                  {/* Open */}
                  <div className="flex justify-end opacity-0 group-hover:opacity-100 transition-opacity">
                    <Eye className="w-3.5 h-3.5 text-emerald-600" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* User Detail Modal */}
      {detailUser && (
        <UserDetailModal
          user={detailUser}
          onClose={() => setDetailUser(null)}
          onSave={handleSaveUser}
          onDelete={handleDeleteUser}
        />
      )}
    </div>
  );
}
