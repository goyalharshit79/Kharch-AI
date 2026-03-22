import { useState } from 'react';
import { Crown, Lock, MessageSquare, Sparkles } from 'lucide-react';
import SubscriptionModal from './SubscriptionModal';

export default function LockedAssistantSidebar() {
  const [showModal, setShowModal] = useState(false);

  return (
    <>
      <div className="flex flex-col h-full">
        {/* Header — mirrors real sidebar */}
        <div className="flex items-center gap-3 px-5 py-4 border-b border-emerald-900/10">
          <div className="w-8 h-8 rounded-lg bg-emerald-600/10 flex items-center justify-center">
            <MessageSquare className="w-4 h-4 text-emerald-600" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-emerald-900">KharchAI Assistant</h3>
            <p className="text-[10px] text-slate-400">Pro feature</p>
          </div>
        </div>

        {/* Locked content */}
        <div className="flex-1 flex items-center justify-center p-6 relative">
          {/* Blurred fake messages */}
          <div className="absolute inset-0 p-4 space-y-3 opacity-20 blur-sm pointer-events-none select-none">
            <div className="ml-auto w-2/3 bg-emerald-100 rounded-lg p-3 h-10" />
            <div className="w-3/4 bg-slate-100 rounded-lg p-3 h-16" />
            <div className="ml-auto w-1/2 bg-emerald-100 rounded-lg p-3 h-8" />
            <div className="w-2/3 bg-slate-100 rounded-lg p-3 h-20" />
            <div className="ml-auto w-3/5 bg-emerald-100 rounded-lg p-3 h-10" />
          </div>

          {/* Upgrade prompt */}
          <div className="relative z-10 text-center">
            <div className="w-12 h-12 rounded-xl bg-emerald-50 flex items-center justify-center mx-auto mb-3">
              <Lock className="w-6 h-6 text-emerald-600" />
            </div>
            <h4 className="text-sm font-bold text-slate-900 mb-1">Chat Assistant</h4>
            <p className="text-xs text-slate-500 mb-4 max-w-[200px]">
              Ask about your finances, manage transactions, and get insights — all through chat.
            </p>
            <button
              onClick={() => setShowModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-semibold text-xs transition-all"
            >
              <Crown className="w-3.5 h-3.5" />
              Upgrade to Pro
            </button>
            <div className="mt-2 flex items-center justify-center gap-1 text-[10px] text-slate-400">
              <Sparkles className="w-3 h-3" />
              From ₹500/mo
            </div>
          </div>
        </div>

        {/* Locked input bar */}
        <div className="px-4 py-3 border-t border-emerald-900/10">
          <div className="flex items-center gap-2 opacity-40 pointer-events-none">
            <input
              type="text"
              placeholder="Ask about your finances..."
              disabled
              className="flex-1 bg-slate-100 rounded-lg px-3 py-2 text-sm text-slate-400"
            />
            <button disabled className="w-8 h-8 rounded-lg bg-emerald-600/40 flex items-center justify-center">
              <MessageSquare className="w-4 h-4 text-white" />
            </button>
          </div>
        </div>
      </div>
      {showModal && <SubscriptionModal onClose={() => setShowModal(false)} />}
    </>
  );
}
