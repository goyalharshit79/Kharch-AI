import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { Crown, Zap, Check, LogOut, Sparkles } from 'lucide-react';
import SubscriptionModal from './SubscriptionModal';

const PLANS = {
  plus: {
    name: 'Plus',
    icon: Zap,
    monthly: 300,
    yearly: 3000,
    features: [
      'Email sync & auto-classification',
      'Dashboard with spending analytics',
      'Ledger with full transaction management',
      'Category breakdown & trends',
    ],
    notIncluded: [
      'AI-powered insights & reports',
      'Chat assistant',
      'Spending projections',
      'MCP server access',
    ],
  },
  pro: {
    name: 'Pro',
    icon: Crown,
    monthly: 500,
    yearly: 5000,
    features: [
      'Everything in Plus',
      'AI-powered weekly insights & reports',
      'Smart chat assistant',
      'Spending projections & forecasts',
      'MCP server for AI integrations',
    ],
    notIncluded: [],
  },
};

export default function PlanRequiredModal() {
  const navigate = useNavigate();
  const [showCheckout, setShowCheckout] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [billingCycle, setBillingCycle] = useState('monthly');
  const planData = (() => {
    try {
      return JSON.parse(localStorage.getItem('ee_subscription_status') || 'null');
    } catch {
      return null;
    }
  })();

  const handleLogout = async () => {
    localStorage.removeItem('ee_token');
    localStorage.removeItem('ee_user');
    localStorage.removeItem('ee_provider_token');
    localStorage.removeItem('ee_provider_refresh_token');
    localStorage.removeItem('assistant_messages');
    await supabase.auth.signOut();
    navigate('/landing', { replace: true });
  };

  const handleSelectPlan = (planKey) => {
    setSelectedPlan(planKey);
    setShowCheckout(true);
  };

  if (showCheckout) {
    return (
      <SubscriptionModal
        initialPlan={selectedPlan}
        initialBillingCycle={billingCycle}
        onClose={() => setShowCheckout(false)}
        isFullScreen={false}
      />
    );
  }

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-md"
      style={{ fontFamily: 'var(--font-sans)' }}
    >
      <div className="refractive-edge rounded-none bg-white shadow-[0_40px_100px_-20px_rgba(0,0,0,0.15)] w-full max-w-2xl mx-4 animate-scale-in">
        {/* Header */}
        <div className="px-8 pt-8 pb-4 text-center">
          <div className="flex items-center justify-center gap-2 mb-3">
            <div className="w-8 h-8 flex items-center justify-center bg-amber-500/10 rounded-none">
              <Sparkles className="w-4 h-4 text-amber-600" />
            </div>
          </div>
          <p className="text-[0.6875rem] uppercase tracking-[0.05em] font-medium text-amber-600 mb-2">
            Your free trial has ended
          </p>
          <h2 className="font-display text-2xl font-semibold tracking-tight text-emerald-900">
            Choose your plan to continue
          </h2>
          <p className="mt-1 text-xs text-text-muted">
            Subscribe to keep managing your expenses with KharchAI
          </p>
        </div>

        <div className="refractive-divider mx-8" />

        <div className="mx-8 mt-4 mb-2 p-4 bg-emerald-50 border border-emerald-200 rounded-none">
          <p className="text-[0.6875rem] uppercase tracking-[0.05em] font-semibold text-emerald-700 mb-2">
            Your progress so far
          </p>
          <div className="grid grid-cols-3 gap-3 text-center">
            <div>
              <p className="text-xs text-slate-500">Tracked Spend</p>
              <p className="text-sm font-bold text-emerald-900">
                Rs {(planData?.total_tracked_expenses || 0).toLocaleString('en-IN')}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Transactions</p>
              <p className="text-sm font-bold text-emerald-900">{planData?.total_transactions || 0}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Categorized</p>
              <p className="text-sm font-bold text-emerald-900">{planData?.categorized_transactions || 0}</p>
            </div>
          </div>
        </div>

        {/* Billing toggle */}
        <div className="flex items-center justify-center gap-3 py-4">
          <button
            onClick={() => setBillingCycle('monthly')}
            className={`px-4 py-1.5 text-[0.6875rem] uppercase tracking-[0.05em] font-medium transition-all rounded-none ${
              billingCycle === 'monthly'
                ? 'glass-button-glow text-white'
                : 'text-text-muted hover:text-emerald-900'
            }`}
          >
            Monthly
          </button>
          <button
            onClick={() => setBillingCycle('yearly')}
            className={`px-4 py-1.5 text-[0.6875rem] uppercase tracking-[0.05em] font-medium transition-all rounded-none flex items-center gap-2 ${
              billingCycle === 'yearly'
                ? 'glass-button-glow text-white'
                : 'text-text-muted hover:text-emerald-900'
            }`}
          >
            Yearly
            <span className="text-[9px] bg-amber-500/15 text-amber-600 px-1.5 py-0.5 rounded-none font-bold tracking-wider">
              2 MONTHS FREE
            </span>
          </button>
        </div>

        {/* Plan cards */}
        <div className="grid md:grid-cols-2 gap-4 px-8 pb-4">
          {Object.entries(PLANS).map(([key, plan]) => {
            const price = billingCycle === 'monthly' ? plan.monthly : plan.yearly;
            const Icon = plan.icon;
            const isPro = key === 'pro';
            return (
              <div
                key={key}
                className={`relative rounded-none p-5 text-left transition-all ${
                  isPro
                    ? 'refractive-edge bg-primary/[0.03] shadow-sm'
                    : 'border border-outline-variant/40 bg-surface-container-low'
                }`}
              >
                {isPro && (
                  <div className="absolute -top-2.5 left-1/2 -translate-x-1/2">
                    <span className="glass-button-glow text-white text-[9px] font-bold px-3 py-1 rounded-none uppercase tracking-[0.1em]">
                      Recommended
                    </span>
                  </div>
                )}
                <div className="flex items-center gap-2 mb-3">
                  <div className={`w-7 h-7 flex items-center justify-center rounded-none ${
                    isPro ? 'bg-primary/10' : 'bg-slate-100'
                  }`}>
                    <Icon className={`w-3.5 h-3.5 ${isPro ? 'text-primary' : 'text-text-muted'}`} />
                  </div>
                  <h3 className="text-sm font-display font-semibold text-emerald-900">{plan.name}</h3>
                </div>
                <div className="mb-4">
                  <span className="font-mono text-2xl font-bold text-emerald-900">
                    ₹{price.toLocaleString('en-IN')}
                  </span>
                  <span className="text-text-muted text-xs ml-1">
                    /{billingCycle === 'monthly' ? 'mo' : 'yr'}
                  </span>
                </div>
                <ul className="space-y-1.5 mb-5">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2 text-xs text-on-surface-variant">
                      <Check className="w-3.5 h-3.5 text-primary mt-0.5 shrink-0" />
                      {f}
                    </li>
                  ))}
                  {plan.notIncluded.map((f) => (
                    <li key={f} className="flex items-start gap-2 text-xs text-text-muted/50 line-through">
                      <span className="w-3.5 h-3.5 mt-0.5 shrink-0 text-center text-[10px]">–</span>
                      {f}
                    </li>
                  ))}
                </ul>
                <button
                  onClick={() => handleSelectPlan(key)}
                  className={`w-full py-2 text-[0.6875rem] uppercase tracking-[0.05em] font-medium transition-all rounded-none ${
                    isPro
                      ? 'glass-button-glow text-white'
                      : 'border border-outline-variant text-emerald-900 hover:bg-primary/5 hover:border-primary/30'
                  }`}
                >
                  Get {plan.name}
                </button>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="refractive-divider mx-8" />
        <div className="flex items-center justify-center px-8 py-4">
          <button
            onClick={handleLogout}
            className="text-[0.6875rem] uppercase tracking-[0.05em] text-text-muted hover:text-emerald-900 flex items-center gap-2 transition-colors font-medium"
          >
            <LogOut className="w-3.5 h-3.5" />
            Log out
          </button>
        </div>
      </div>
    </div>
  );
}
