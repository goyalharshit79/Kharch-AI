import { useState, useEffect } from 'react';
import { X, Crown, Zap, Check, Loader2 } from 'lucide-react';
import { fetchWithAuth } from '../lib/api';
import { useSubscription } from '../contexts/SubscriptionContext';
import { useToast } from '../contexts/ToastContext';

const PLANS = {
  plus: {
    name: 'Plus',
    icon: Zap,
    monthly: 300,
    yearly: 3000,
    color: 'blue',
    features: [
      'Email sync & auto-classification',
      'Dashboard with spending analytics',
      'Ledger with full transaction management',
      'Category breakdown & trends',
    ],
  },
  pro: {
    name: 'Pro',
    icon: Crown,
    monthly: 500,
    yearly: 5000,
    color: 'emerald',
    features: [
      'Everything in Plus',
      'AI-powered weekly insights & reports',
      'Smart chat assistant',
      'Spending projections & forecasts',
      'MCP server for AI integrations',
    ],
  },
};

export default function SubscriptionModal({
  initialPlan = null,
  initialBillingCycle = 'monthly',
  onClose,
  isFullScreen = false,
}) {
  const { refresh, plan } = useSubscription();
  const { addToast } = useToast();
  const [billingCycle, setBillingCycle] = useState(initialBillingCycle);
  const [loading, setLoading] = useState(null); // null or plan key
  const [pollCount, setPollCount] = useState(0);

  const hasActiveSub = plan?.status === 'active' || plan?.status === 'created';
  const currentPlanKey = plan?.plan; // 'plus' | 'pro' | null
  const currentBillingCycle = plan?.billing_cycle; // 'monthly' | 'yearly' | null

  const handleSubscribe = async (planKey) => {
    // Already on this exact plan + billing cycle
    if (hasActiveSub && planKey === currentPlanKey && billingCycle === currentBillingCycle) {
      addToast(`You're already a ${PLANS[planKey].name} member on the ${billingCycle} plan.`, 'info');
      return;
    }

    // Existing subscriber — change plan via API (no new Razorpay flow needed)
    if (hasActiveSub) {
      setLoading(planKey);
      try {
        const result = await fetchWithAuth('/subscription/change-plan', {
          method: 'POST',
          body: JSON.stringify({ new_plan: planKey, billing_cycle: billingCycle }),
        });
        await refresh();

        // Build a context-aware toast
        const TIER_RANK = { plus: 1, pro: 2 };
        const isUpgrade = TIER_RANK[planKey] > TIER_RANK[currentPlanKey];
        const isBillingOnly = planKey === currentPlanKey;
        const renewalDate = result?.current_period_end
          ? new Date(result.current_period_end).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
          : null;
        const renewalNote = renewalDate ? ` Your billing updates on ${renewalDate}.` : ' Billing updates at your next renewal.';
        const cycleLabel = billingCycle === 'yearly' ? 'yearly' : 'monthly';

        let message;
        if (isUpgrade) {
          message = `Upgraded to ${PLANS[planKey].name}! Your new features are now active.${renewalNote}`;
        } else if (isBillingOnly) {
          message = `Billing changed to ${cycleLabel}.${renewalNote}`;
        } else {
          // downgrade
          message = `Switched to ${PLANS[planKey].name} (${cycleLabel}).${renewalNote}`;
        }

        addToast(message, 'success');
        if (onClose) onClose();
      } catch (err) {
        addToast(err.message || 'Failed to change plan.', 'error');
      } finally {
        setLoading(null);
      }
      return;
    }

    // New subscriber — Razorpay checkout
    setLoading(planKey);
    try {
      const data = await fetchWithAuth('/subscription/create', {
        method: 'POST',
        body: JSON.stringify({ plan: planKey, billing_cycle: billingCycle }),
      });

      // Open Razorpay checkout
      const user = JSON.parse(localStorage.getItem('ee_user') || '{}');
      const options = {
        key: data.razorpay_key,
        subscription_id: data.subscription_id,
        name: 'KharchAI',
        description: `${PLANS[planKey].name} ${billingCycle === 'monthly' ? 'Monthly' : 'Yearly'} Subscription`,
        handler: async (response) => {
          addToast('Payment successful! Activating your plan...', 'success');
          // Verify payment directly — more reliable than waiting for a webhook
          try {
            await fetchWithAuth('/subscription/verify', {
              method: 'POST',
              body: JSON.stringify({
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_subscription_id: response.razorpay_subscription_id,
                razorpay_signature: response.razorpay_signature,
              }),
            });
            await refresh();
            addToast('Your plan is now active!', 'success');
            setLoading(null);
            if (onClose) onClose();
          } catch {
            // Verification failed or timed out — fall back to polling
            pollForActivation();
          }
        },
        prefill: {
          email: user.email || '',
          name: user.full_name || user.name || '',
        },
        theme: { color: '#059669' },
        modal: {
          ondismiss: () => {
            setLoading(null);
          },
        },
      };

      if (window.Razorpay) {
        const rzp = new window.Razorpay(options);
        rzp.open();
      } else {
        addToast('Payment gateway not loaded. Please refresh and try again.', 'error');
        setLoading(null);
      }
    } catch (err) {
      addToast(err.message || 'Failed to create subscription.', 'error');
      setLoading(null);
    }
  };

  const pollForActivation = async () => {
    // Poll subscription status for up to 30 seconds
    let attempts = 0;
    const maxAttempts = 15;
    const interval = setInterval(async () => {
      attempts++;
      setPollCount(attempts);
      try {
        const status = await fetchWithAuth('/subscription/status');
        if (status.status === 'active') {
          clearInterval(interval);
          await refresh();
          addToast('Your plan is now active!', 'success');
          setLoading(null);
          if (onClose) onClose();
        }
      } catch {
        // ignore polling errors
      }
      if (attempts >= maxAttempts) {
        clearInterval(interval);
        await refresh();
        setLoading(null);
        if (onClose) onClose();
      }
    }, 2000);
  };

  const containerClass = isFullScreen
    ? 'fixed inset-0 z-[9999] flex items-center justify-center bg-gradient-to-br from-emerald-950 via-slate-900 to-emerald-950'
    : 'fixed inset-0 z-[9998] flex items-center justify-center bg-black/60 backdrop-blur-md';

  return (
    <div className={containerClass}>
      <div className={`w-full max-w-3xl mx-4 ${isFullScreen ? '' : 'bg-white rounded-2xl shadow-2xl p-6 max-h-[90vh] overflow-y-auto'}`}>
        {/* Header */}
        <div className={`flex items-center justify-between mb-6 ${isFullScreen ? 'text-white' : ''}`}>
          <h2 className={`text-xl font-bold ${isFullScreen ? 'text-white' : 'text-slate-900'}`}>
            Choose your plan
          </h2>
          {onClose && !isFullScreen && (
            <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Billing toggle */}
        <div className="flex items-center justify-center gap-3 mb-6">
          <button
            onClick={() => setBillingCycle('monthly')}
            className={`px-4 py-1.5 rounded-full text-sm font-medium transition-all ${
              billingCycle === 'monthly'
                ? 'bg-emerald-600 text-white'
                : isFullScreen ? 'text-slate-400 hover:text-white' : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            Monthly
          </button>
          <button
            onClick={() => setBillingCycle('yearly')}
            className={`px-4 py-1.5 rounded-full text-sm font-medium transition-all flex items-center gap-2 ${
              billingCycle === 'yearly'
                ? 'bg-emerald-600 text-white'
                : isFullScreen ? 'text-slate-400 hover:text-white' : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            Yearly
            <span className="text-[10px] bg-amber-500/20 text-amber-400 px-1.5 py-0.5 rounded-full font-bold">
              2 MONTHS FREE
            </span>
          </button>
        </div>

        {/* Plan cards */}
        <div className="grid md:grid-cols-2 gap-4">
          {Object.entries(PLANS).map(([key, planConfig]) => {
            const price = billingCycle === 'monthly' ? planConfig.monthly : planConfig.yearly;
            const Icon = planConfig.icon;
            const isPro = key === 'pro';
            const isLoading = loading === key;
            const isCurrentPlan = hasActiveSub && key === currentPlanKey && billingCycle === currentBillingCycle;

            return (
              <div
                key={key}
                className={`relative rounded-xl p-5 text-left transition-all ${
                  isFullScreen
                    ? isPro
                      ? 'bg-gradient-to-b from-emerald-900/80 to-emerald-950/80 border-2 border-emerald-500/40'
                      : 'bg-white/5 border border-white/10'
                    : isPro
                      ? 'bg-gradient-to-b from-emerald-50 to-white border-2 border-emerald-200'
                      : 'bg-slate-50 border border-slate-200'
                }`}
              >
                {isCurrentPlan ? (
                  <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 bg-slate-600 text-white text-[10px] font-bold px-2.5 py-0.5 rounded-full">
                    CURRENT PLAN
                  </div>
                ) : isPro && (
                  <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 bg-emerald-600 text-white text-[10px] font-bold px-2.5 py-0.5 rounded-full">
                    RECOMMENDED
                  </div>
                )}
                <div className="flex items-center gap-2 mb-2">
                  <Icon className={`w-4 h-4 ${isPro ? 'text-emerald-500' : isFullScreen ? 'text-slate-400' : 'text-slate-500'}`} />
                  <h3 className={`text-base font-bold ${isFullScreen ? 'text-white' : 'text-slate-900'}`}>
                    {planConfig.name}
                  </h3>
                </div>
                <div className="mb-3">
                  <span className={`text-2xl font-bold ${isFullScreen ? 'text-white' : 'text-slate-900'}`}>
                    ₹{price.toLocaleString('en-IN')}
                  </span>
                  <span className={`text-sm ${isFullScreen ? 'text-slate-400' : 'text-slate-500'}`}>
                    /{billingCycle === 'monthly' ? 'mo' : 'yr'}
                  </span>
                </div>
                <ul className="space-y-1.5 mb-4">
                  {planConfig.features.map((f) => (
                    <li key={f} className={`flex items-start gap-2 text-xs ${isFullScreen ? 'text-slate-300' : 'text-slate-600'}`}>
                      <Check className="w-3.5 h-3.5 text-emerald-500 mt-0.5 shrink-0" />
                      {f}
                    </li>
                  ))}
                </ul>
                <button
                  onClick={() => handleSubscribe(key)}
                  disabled={loading !== null}
                  className={`w-full py-2 rounded-lg font-semibold text-sm transition-all flex items-center justify-center gap-2 ${
                    isPro
                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-50'
                      : isFullScreen
                        ? 'bg-white/10 hover:bg-white/15 text-white border border-white/10 disabled:opacity-50'
                        : 'bg-slate-900 hover:bg-slate-800 text-white disabled:opacity-50'
                  }`}
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      {hasActiveSub ? 'Switching...' : (pollCount > 0 ? 'Activating...' : 'Processing...')}
                    </>
                  ) : isCurrentPlan ? (
                    'Current Plan'
                  ) : hasActiveSub ? (
                    `Switch to ${planConfig.name}`
                  ) : (
                    `Get ${planConfig.name}`
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
