import { useState } from 'react';
import { Crown, Lock, Sparkles } from 'lucide-react';
import SubscriptionModal from './SubscriptionModal';

export default function ProUpgradeScreen({ feature = 'this feature' }) {
  const [showModal, setShowModal] = useState(false);

  return (
    <>
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="text-center max-w-md">
          <div className="w-16 h-16 rounded-2xl bg-emerald-50 flex items-center justify-center mx-auto mb-4">
            <Lock className="w-8 h-8 text-emerald-600" />
          </div>
          <h2 className="text-xl font-bold text-slate-900 mb-2" style={{ fontFamily: 'var(--font-display, serif)' }}>
            Upgrade to Pro
          </h2>
          <p className="text-slate-500 text-sm mb-6">
            {feature} is available on the Pro plan. Upgrade to unlock AI-powered insights, chat assistant, spending projections, and more.
          </p>
          <button
            onClick={() => setShowModal(true)}
            className="inline-flex items-center gap-2 px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-semibold text-sm transition-all shadow-lg shadow-emerald-600/20"
          >
            <Crown className="w-4 h-4" />
            Upgrade to Pro
          </button>
          <div className="mt-4 flex items-center justify-center gap-1.5 text-xs text-slate-400">
            <Sparkles className="w-3.5 h-3.5" />
            Starting at ₹500/month
          </div>
        </div>
      </div>
      {showModal && <SubscriptionModal onClose={() => setShowModal(false)} />}
    </>
  );
}
