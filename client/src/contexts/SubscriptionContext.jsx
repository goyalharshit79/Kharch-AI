import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { fetchWithAuth } from '../lib/api';

const SubscriptionContext = createContext(null);

export function SubscriptionProvider({ children }) {
  const [plan, setPlan] = useState(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const data = await fetchWithAuth('/subscription/status');
      setPlan(data);
    } catch {
      setPlan({ plan: null, status: null, is_trial: false });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  // Derived helpers
  const effectiveTier = plan?.is_trial ? 'pro' : (plan?.plan || plan?.status === 'active' ? plan?.plan : null);
  const isPlus = effectiveTier === 'plus' || effectiveTier === 'pro';
  const isPro = effectiveTier === 'pro';
  const hasAccess = isPlus;
  const isLocked = !hasAccess && !loading;
  const isTrialActive = plan?.is_trial || false;
  const trialEndsAt = plan?.trial_ends_at ? new Date(plan.trial_ends_at) : null;
  const daysLeft = plan?.trial_days_left ?? null;

  return (
    <SubscriptionContext.Provider value={{
      plan, loading, refresh,
      effectiveTier, isPlus, isPro, hasAccess, isLocked,
      isTrialActive, trialEndsAt, daysLeft,
    }}>
      {children}
    </SubscriptionContext.Provider>
  );
}

export function useSubscription() {
  const ctx = useContext(SubscriptionContext);
  if (!ctx) throw new Error('useSubscription must be used inside SubscriptionProvider');
  return ctx;
}
