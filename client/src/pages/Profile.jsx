import { User, CreditCard, LogOut, Crown, Clock, SlidersHorizontal, AlertTriangle, Cpu, Copy, Check, RefreshCw, Trash2 } from 'lucide-react';
import { useState, useEffect } from 'react';
import { fetchWithAuth, AuthError } from '../lib/api';
import { supabase } from '../lib/supabase';
import { Link, useNavigate } from 'react-router-dom';
import { useSubscription } from '../contexts/SubscriptionContext';
import SubscriptionModal from '../components/SubscriptionModal';

export default function Profile() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showSubModal, setShowSubModal] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [showDeleteDataModal, setShowDeleteDataModal] = useState(false);
  const [deletingData, setDeletingData] = useState(false);
  const [userPrompt, setUserPrompt] = useState('');
  const [savingPrompt, setSavingPrompt] = useState(false);
  const [promptSaved, setPromptSaved] = useState(false);
  const [mcpHasToken, setMcpHasToken] = useState(false);
  const [mcpCreatedAt, setMcpCreatedAt] = useState(null);
  const [mcpNewToken, setMcpNewToken] = useState(null);
  const [mcpGenerating, setMcpGenerating] = useState(false);
  const [mcpRevoking, setMcpRevoking] = useState(false);
  const [mcpCopied, setMcpCopied] = useState('');
  const navigate = useNavigate();
  const { plan, effectiveTier, isTrialActive, daysLeft, isPro, isPlus, refresh } = useSubscription();

  useEffect(() => {
    async function loadProfile() {
      try {
        const data = await fetchWithAuth('/profile');
        if (data) {
          setUser(data);
          setUserPrompt(data.user_prompt || '');
          // Keep ee_user in sync so AssistantSidebar picks up user_prompt
          try {
            const cached = JSON.parse(localStorage.getItem('ee_user') || '{}');
            localStorage.setItem('ee_user', JSON.stringify({ ...cached, user_prompt: data.user_prompt || null }));
          } catch {}
          setLoading(false);
          return;
        }
      } catch (error) {
        if (error instanceof AuthError) return;
      }

      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (session?.user) {
          const u = session.user;
          setUser({
            id: u.id,
            email: u.email,
            name: u.user_metadata?.full_name || u.user_metadata?.name || '',
            full_name: u.user_metadata?.full_name || u.user_metadata?.name || '',
            avatar_url: u.user_metadata?.avatar_url || u.user_metadata?.picture || '',
          });
          setLoading(false);
          return;
        }
      } catch {}

      const cached = localStorage.getItem('ee_user');
      if (cached) {
        try { setUser(JSON.parse(cached)); } catch {}
      }
      setLoading(false);
    }
    loadProfile();
    fetchWithAuth('/mcp-token/status').then(data => {
      if (data) {
        setMcpHasToken(data.has_token);
        setMcpCreatedAt(data.created_at);
      }
    }).catch(() => {});
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    localStorage.removeItem('ee_token');
    localStorage.removeItem('ee_user');
    localStorage.removeItem('ee_provider_token');
    localStorage.removeItem('ee_provider_refresh_token');
    localStorage.removeItem('assistant_messages');
    navigate('/landing');
  };

  const handleCancel = async () => {
    setCancelling(true);
    try {
      await fetchWithAuth('/subscription/cancel', { method: 'POST' });
      await refresh();
    } catch (err) {
      console.error('[Profile] Cancel error:', err);
    } finally {
      setCancelling(false);
      setShowCancelModal(false);
    }
  };

  const handleDeleteAllData = async () => {
    setDeletingData(true);
    try {
      await fetchWithAuth('/profile/data', { method: 'DELETE' });
      await supabase.auth.signOut();
      localStorage.removeItem('ee_token');
      localStorage.removeItem('ee_user');
      localStorage.removeItem('ee_provider_token');
      localStorage.removeItem('ee_provider_refresh_token');
      localStorage.removeItem('assistant_messages');
      sessionStorage.removeItem('ee_initial_sync_shown');
      navigate('/landing');
    } catch (err) {
      console.error('[Profile] Delete data error:', err);
      setDeletingData(false);
      setShowDeleteDataModal(false);
    }
  };

  const handleSavePrompt = async () => {
    setSavingPrompt(true);
    setPromptSaved(false);
    try {
      await fetchWithAuth('/profile', {
        method: 'PATCH',
        body: JSON.stringify({ user_prompt: userPrompt.trim() || null }),
      });
      // Sync to localStorage so AssistantSidebar picks it up immediately
      try {
        const cached = JSON.parse(localStorage.getItem('ee_user') || '{}');
        localStorage.setItem('ee_user', JSON.stringify({ ...cached, user_prompt: userPrompt.trim() || null }));
      } catch {}
      setPromptSaved(true);
      setTimeout(() => setPromptSaved(false), 3000);
    } catch (err) {
      console.error('[Profile] Save preferences error:', err);
    } finally {
      setSavingPrompt(false);
    }
  };

  const mcpServerUrl = (() => {
    const base = import.meta.env.VITE_API_BASE_URL || `http://${window.location.hostname}:8000/api`;
    return base.replace(/\/api\/?$/, '/mcp/');
  })();

  const handleGenerateToken = async () => {
    setMcpGenerating(true);
    try {
      const data = await fetchWithAuth('/mcp-token/generate', { method: 'POST' });
      if (data) {
        setMcpNewToken(data.token);
        setMcpHasToken(true);
        setMcpCreatedAt(data.created_at);
      }
    } catch (err) {
      console.error('[Profile] Generate MCP token error:', err);
    } finally {
      setMcpGenerating(false);
    }
  };

  const handleRevokeToken = async () => {
    setMcpRevoking(true);
    try {
      await fetchWithAuth('/mcp-token/revoke', { method: 'DELETE' });
      setMcpHasToken(false);
      setMcpCreatedAt(null);
      setMcpNewToken(null);
    } catch (err) {
      console.error('[Profile] Revoke MCP token error:', err);
    } finally {
      setMcpRevoking(false);
    }
  };

  const copyToClipboard = (text, label) => {
    navigator.clipboard.writeText(text);
    setMcpCopied(label);
    setTimeout(() => setMcpCopied(''), 2000);
  };

  const mcpConfigJson = (token) => JSON.stringify({
    mcpServers: {
      kharchai: {
        url: mcpServerUrl,
        headers: { Authorization: `Bearer ${token || '<YOUR_TOKEN>'}` },
      },
    },
  }, null, 2);

  // Derive display values from subscription context
  const planDisplayName = isTrialActive
    ? 'Free Pro Trial'
    : effectiveTier === 'pro'
      ? 'KharchAI Pro'
      : effectiveTier === 'plus'
        ? 'KharchAI Plus'
        : 'No Active Plan';

  const billingCycle = plan?.billing_cycle || '—';
  const renewDate = plan?.current_period_end
    ? new Date(plan.current_period_end).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    : '—';
  const subStatus = plan?.status;
  const hasActiveSub = subStatus === 'active' || subStatus === 'created';

  if (loading) {
    return <div className="p-8 text-center text-slate-500">Loading profile...</div>;
  }

  if (!user) {
    return <div className="p-8 text-center text-red-500">Failed to load profile data.</div>;
  }

  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-8 scrollbar-hide">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 mb-8 refractive-edge border-t-0 border-l-0 border-r-0">
        <div>
          <h2 className="text-3xl md:text-4xl font-display font-medium text-emerald-900 italic">Account Settings</h2>
          <p className="text-slate-500 text-[0.6875rem] uppercase tracking-[0.1em] mt-2 font-bold">Manage your personal profile</p>
        </div>
      </div>

      {/* Centered glass card */}
      <div className="max-w-3xl mx-auto space-y-8">
        {/* User Details */}
        <section className="glass-panel refractive-edge p-8 md:p-12 rounded-none">
          <h3 className="text-[0.6875rem] uppercase tracking-[0.1em] font-bold text-slate-500 mb-8 flex items-center gap-2">
            <User className="w-4 h-4 text-emerald-700" />
            User Details
          </h3>
          <div className="flex flex-col md:flex-row items-start md:items-center gap-8">
            {user.avatar_url ? (
              <img
                src={user.avatar_url}
                alt={user.name || 'Avatar'}
                referrerPolicy="no-referrer"
                className="w-24 h-24 md:w-32 md:h-32 border border-emerald-900/10 object-cover rounded-none"
              />
            ) : (
              <div className="w-24 h-24 md:w-32 md:h-32 border border-emerald-900/10 bg-emerald-50 flex items-center justify-center text-4xl font-bold text-emerald-700 uppercase rounded-none">
                {(user.name || user.email || '?').charAt(0).toUpperCase()}
              </div>
            )}
            <div className="space-y-4 flex-1 w-full">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[0.6875rem] uppercase font-bold text-slate-500 tracking-[0.1em]">Full Name</label>
                  <p className="text-sm font-medium text-emerald-900 border-b border-border-color pb-2">{user.name || user.full_name || 'Not provided'}</p>
                </div>
                <div className="space-y-1">
                  <label className="text-[0.6875rem] uppercase font-bold text-slate-500 tracking-[0.1em]">Email Address</label>
                  <p className="text-sm font-medium text-emerald-900 border-b border-border-color pb-2">{user.email || 'Not provided'}</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Current Plan */}
        <section className="glass-button-glow p-8 md:p-12 text-white rounded-none">
          <h3 className="text-[0.6875rem] uppercase tracking-[0.1em] font-bold mb-6 flex items-center gap-2">
            <CreditCard className="w-4 h-4" />
            Current Plan
          </h3>
          <div className="space-y-4">
            <div>
              <div className="flex items-center gap-3">
                <p className="text-2xl font-display italic cursor-default">{planDisplayName}</p>
                {isTrialActive && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-amber-400/20 border border-amber-300/30 text-amber-200 text-[10px] uppercase font-bold tracking-wider rounded">
                    <Clock className="w-3 h-3" />
                    {daysLeft}d left
                  </span>
                )}
                {subStatus === 'cancelled' && (
                  <span className="inline-flex items-center px-2 py-0.5 bg-red-400/20 border border-red-300/30 text-red-200 text-[10px] uppercase font-bold tracking-wider rounded">
                    Cancels at period end
                  </span>
                )}
              </div>
              {hasActiveSub && (
                <p className="text-[0.6875rem] uppercase tracking-[0.1em] opacity-70 mt-1 font-bold">
                  Billed {billingCycle}
                </p>
              )}
            </div>
            {hasActiveSub && (
              <div className="pt-4 border-t border-white/20">
                <p className="text-[0.6875rem] uppercase tracking-[0.1em] opacity-70 font-bold">Next Renewal</p>
                <p className="text-sm font-medium">{renewDate}</p>
              </div>
            )}
            <div className="flex flex-col sm:flex-row gap-3 pt-6">
              <button
                onClick={() => setShowSubModal(true)}
                className="flex-1 py-3 bg-white text-emerald-900 text-[0.6875rem] uppercase font-bold tracking-[0.1em] hover:bg-white/90 transition-all rounded-none flex items-center justify-center gap-2"
              >
                <Crown className="w-3.5 h-3.5" />
                {hasActiveSub ? 'Change Plan' : 'Choose a Plan'}
              </button>
              {hasActiveSub && subStatus !== 'cancelled' && (
                <button
                  onClick={() => setShowCancelModal(true)}
                  className="flex-1 py-3 border border-white/30 text-[0.6875rem] uppercase font-bold tracking-[0.1em] hover:bg-white/10 transition-all rounded-none"
                >
                  Cancel Subscription
                </button>
              )}
            </div>
          </div>
        </section>

        {/* AI Preferences */}
        <section className="glass-panel refractive-edge p-8 md:p-12 rounded-none">
          <h3 className="text-[0.6875rem] uppercase tracking-[0.1em] font-bold text-slate-500 mb-2 flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-emerald-700" />
            AI Preferences
          </h3>
          <p className="text-xs text-slate-400 mb-6">
            Write anything you want the AI to always know about you — custom category rules, report preferences, spending context, or any other instructions. This is sent to every AI feature on your account.
          </p>
          <textarea
            value={userPrompt}
            onChange={e => setUserPrompt(e.target.value)}
            maxLength={2000}
            rows={6}
            placeholder={`Examples:\n• Payments to Rahul via UPI = Rent\n• Always include a pie chart in my reports\n• I budget ₹15,000/month for food`}
            className="w-full bg-white/40 border border-emerald-900/10 text-sm text-emerald-900 placeholder:text-slate-400 p-4 resize-none focus:outline-none focus:border-emerald-700/40 transition-colors font-mono"
          />
          <div className="flex items-center justify-between mt-3">
            <span className="text-[0.6875rem] text-slate-400">{userPrompt.length} / 2000</span>
            <button
              onClick={handleSavePrompt}
              disabled={savingPrompt}
              className="px-6 py-2 bg-emerald-900 text-white text-[0.6875rem] uppercase font-bold tracking-[0.1em] hover:bg-emerald-800 transition-all disabled:opacity-50 rounded-none"
            >
              {savingPrompt ? 'Saving…' : promptSaved ? 'Saved ✓' : 'Save Preferences'}
            </button>
          </div>
        </section>

        {/* MCP API Access */}
        <section className="glass-panel refractive-edge p-8 md:p-12 rounded-none">
          <h3 className="text-[0.6875rem] uppercase tracking-[0.1em] font-bold text-slate-500 mb-2 flex items-center gap-2">
            <Cpu className="w-4 h-4 text-emerald-700" />
            Connect AI Agents
          </h3>
          <p className="text-xs text-slate-400 mb-3">
            Use the server URL with OAuth for MCP clients that support OAuth. Generate an API token only for clients that ask for a bearer token header.
          </p>
          <div className="mb-6 bg-emerald-50/70 border border-emerald-900/10 p-3 text-xs text-emerald-900">
            <div>
              OAuth setup: choose OAuth authentication and use <span className="font-mono">{mcpServerUrl}</span> as the MCP server URL. For clients that do not support OAuth, generate an API token below.
            </div>
            <Link
              to="/mcp-setup"
              className="mt-3 inline-flex items-center gap-2 text-[0.6875rem] uppercase tracking-[0.12em] font-bold text-emerald-800 hover:text-emerald-950"
            >
              View ChatGPT & Claude setup guide
              <Cpu className="w-3.5 h-3.5" />
            </Link>
          </div>

          {mcpNewToken ? (
            /* State: Token just generated — show it once */
            <div className="space-y-4">
              <div className="bg-amber-50 border border-amber-200 p-3 text-xs text-amber-800 font-medium">
                This token will only be shown once. Copy it now.
              </div>

              <div className="space-y-2">
                <label className="text-[0.6875rem] uppercase font-bold text-slate-500 tracking-[0.1em]">API Token</label>
                <div className="flex gap-2">
                  <input type="text" readOnly value={mcpNewToken} className="flex-1 bg-white/40 border border-emerald-900/10 text-xs text-emerald-900 font-mono p-3 focus:outline-none" />
                  <button onClick={() => copyToClipboard(mcpNewToken, 'token')} className="px-3 border border-emerald-900/10 hover:bg-emerald-50 transition-colors">
                    {mcpCopied === 'token' ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4 text-slate-500" />}
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[0.6875rem] uppercase font-bold text-slate-500 tracking-[0.1em]">Server URL</label>
                <div className="flex gap-2">
                  <input type="text" readOnly value={mcpServerUrl} className="flex-1 bg-white/40 border border-emerald-900/10 text-xs text-emerald-900 font-mono p-3 focus:outline-none" />
                  <button onClick={() => copyToClipboard(mcpServerUrl, 'url')} className="px-3 border border-emerald-900/10 hover:bg-emerald-50 transition-colors">
                    {mcpCopied === 'url' ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4 text-slate-500" />}
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-[0.6875rem] uppercase font-bold text-slate-500 tracking-[0.1em]">MCP Client Config</label>
                  <button onClick={() => copyToClipboard(mcpConfigJson(mcpNewToken), 'config')} className="flex items-center gap-1 text-[0.6875rem] text-emerald-700 font-bold hover:text-emerald-900 transition-colors">
                    {mcpCopied === 'config' ? <><Check className="w-3 h-3" /> Copied</> : <><Copy className="w-3 h-3" /> Copy Config</>}
                  </button>
                </div>
                <pre className="bg-slate-900 text-emerald-300 text-xs font-mono p-4 overflow-x-auto">{mcpConfigJson(mcpNewToken)}</pre>
              </div>

              <button
                onClick={handleRevokeToken}
                disabled={mcpRevoking}
                className="px-4 py-2 border border-red-300 text-red-600 text-[0.6875rem] uppercase font-bold tracking-[0.1em] hover:bg-red-50 transition-all disabled:opacity-50 rounded-none"
              >
                {mcpRevoking ? 'Revoking...' : 'Revoke Token'}
              </button>
            </div>
          ) : mcpHasToken ? (
            /* State: Token exists but plaintext not available */
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-sm text-emerald-800 font-medium">
                <Check className="w-4 h-4 text-emerald-600" />
                API token active
                {mcpCreatedAt && (
                  <span className="text-xs text-slate-400 font-normal">
                    (created {new Date(mcpCreatedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })})
                  </span>
                )}
              </div>

              <div className="space-y-2">
                <label className="text-[0.6875rem] uppercase font-bold text-slate-500 tracking-[0.1em]">Server URL</label>
                <div className="flex gap-2">
                  <input type="text" readOnly value={mcpServerUrl} className="flex-1 bg-white/40 border border-emerald-900/10 text-xs text-emerald-900 font-mono p-3 focus:outline-none" />
                  <button onClick={() => copyToClipboard(mcpServerUrl, 'url')} className="px-3 border border-emerald-900/10 hover:bg-emerald-50 transition-colors">
                    {mcpCopied === 'url' ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4 text-slate-500" />}
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-[0.6875rem] uppercase font-bold text-slate-500 tracking-[0.1em]">MCP Client Config</label>
                  <button onClick={() => copyToClipboard(mcpConfigJson(null), 'config')} className="flex items-center gap-1 text-[0.6875rem] text-emerald-700 font-bold hover:text-emerald-900 transition-colors">
                    {mcpCopied === 'config' ? <><Check className="w-3 h-3" /> Copied</> : <><Copy className="w-3 h-3" /> Copy Config</>}
                  </button>
                </div>
                <pre className="bg-slate-900 text-emerald-300 text-xs font-mono p-4 overflow-x-auto">{mcpConfigJson(null)}</pre>
              </div>

              <div className="flex gap-3">
                <button
                  onClick={handleGenerateToken}
                  disabled={mcpGenerating}
                  className="flex items-center gap-2 px-4 py-2 bg-emerald-900 text-white text-[0.6875rem] uppercase font-bold tracking-[0.1em] hover:bg-emerald-800 transition-all disabled:opacity-50 rounded-none"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${mcpGenerating ? 'animate-spin' : ''}`} />
                  {mcpGenerating ? 'Generating...' : 'Regenerate Token'}
                </button>
                <button
                  onClick={handleRevokeToken}
                  disabled={mcpRevoking}
                  className="flex items-center gap-2 px-4 py-2 border border-red-300 text-red-600 text-[0.6875rem] uppercase font-bold tracking-[0.1em] hover:bg-red-50 transition-all disabled:opacity-50 rounded-none"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {mcpRevoking ? 'Revoking...' : 'Revoke'}
                </button>
              </div>
            </div>
          ) : (
            /* State: No token */
            <button
              onClick={handleGenerateToken}
              disabled={mcpGenerating}
              className="px-6 py-3 bg-emerald-900 text-white text-[0.6875rem] uppercase font-bold tracking-[0.1em] hover:bg-emerald-800 transition-all disabled:opacity-50 rounded-none flex items-center gap-2"
            >
              <Cpu className={`w-3.5 h-3.5 ${mcpGenerating ? 'animate-spin' : ''}`} />
              {mcpGenerating ? 'Generating...' : 'Generate API Token'}
            </button>
          )}
        </section>

        {/* Support */}
        <section className="glass-panel refractive-edge p-8 rounded-none">
          <h3 className="text-[0.6875rem] uppercase tracking-[0.1em] font-bold text-slate-500 mb-4">Support</h3>
          <div className="space-y-4">
            <p className="text-xs text-text-main leading-relaxed">
              For assistance, please reach out to our support team at:<br/>
              <a href="mailto:goyalharshit0402@gmail.com" className="font-bold text-emerald-700 hover:text-emerald-900 transition-colors">goyalharshit0402@gmail.com</a>
            </p>
            <div className="refractive-divider"></div>
            <div className="pt-2">
              <button
                onClick={() => setShowDeleteDataModal(true)}
                className="flex items-center gap-2 text-xs text-red-700 font-bold hover:underline mb-3"
              >
                <Trash2 className="w-4 h-4" />
                Delete All My Data
              </button>
              <button
                onClick={handleLogout}
                className="flex items-center gap-2 text-xs text-red-600 font-bold hover:underline"
              >
                <LogOut className="w-4 h-4" />
                Sign Out
              </button>
            </div>
          </div>
        </section>
      </div>
      {showSubModal && <SubscriptionModal onClose={() => { setShowSubModal(false); refresh(); }} />}

      {/* Cancel Subscription Confirmation Modal */}
      {showCancelModal && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-md">
          <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-md mx-4 w-full">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-red-50 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5 text-red-600" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">Cancel Subscription</h3>
            </div>
            <p className="text-sm text-slate-600 mb-2">
              Are you sure you want to cancel your <span className="font-semibold">{planDisplayName}</span> subscription?
            </p>
            <p className="text-xs text-slate-400 mb-6">
              You will retain full access until the end of your current billing period{renewDate !== '—' ? ` (${renewDate})` : ''}. After that, your account will be downgraded.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowCancelModal(false)}
                disabled={cancelling}
                className="flex-1 py-2.5 bg-slate-100 text-slate-700 text-sm font-semibold rounded-lg hover:bg-slate-200 transition-all disabled:opacity-50"
              >
                Keep Plan
              </button>
              <button
                onClick={handleCancel}
                disabled={cancelling}
                className="flex-1 py-2.5 bg-red-600 text-white text-sm font-semibold rounded-lg hover:bg-red-700 transition-all disabled:opacity-50"
              >
                {cancelling ? 'Cancelling...' : 'Yes, Cancel'}
              </button>
            </div>
          </div>
        </div>
      )}

      {showDeleteDataModal && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-md">
          <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-md mx-4 w-full">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-red-50 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5 text-red-600" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">Delete All Data</h3>
            </div>
            <p className="text-sm text-slate-600 mb-2">
              This will permanently delete your KharchAI profile and all associated app data.
            </p>
            <p className="text-xs text-slate-400 mb-6">
              Your active subscription will be ended immediately and you will be treated as an unsubscribed user if you sign in again. This action cannot be undone.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowDeleteDataModal(false)}
                disabled={deletingData}
                className="flex-1 py-2.5 bg-slate-100 text-slate-700 text-sm font-semibold rounded-lg hover:bg-slate-200 transition-all disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteAllData}
                disabled={deletingData}
                className="flex-1 py-2.5 bg-red-600 text-white text-sm font-semibold rounded-lg hover:bg-red-700 transition-all disabled:opacity-50"
              >
                {deletingData ? 'Deleting...' : 'Yes, Delete Everything'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
