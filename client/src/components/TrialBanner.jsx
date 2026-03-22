import { useState } from 'react';
import { Clock, ArrowRight } from 'lucide-react';
import { useSubscription } from '../contexts/SubscriptionContext';
import SubscriptionModal from './SubscriptionModal';

export default function TrialBanner() {
  const { isTrialActive, daysLeft } = useSubscription();
  const [showModal, setShowModal] = useState(false);

  if (!isTrialActive) return null;

  return (
    <>
      <div className="bg-amber-50 border-b border-amber-200/60 px-4 py-1.5 flex items-center justify-center gap-2 text-xs">
        <Clock className="w-3.5 h-3.5 text-amber-600" />
        <span className="text-amber-800 font-medium">
          {daysLeft} day{daysLeft !== 1 ? 's' : ''} left in your free Pro trial
        </span>
        <button
          onClick={() => setShowModal(true)}
          className="inline-flex items-center gap-1 text-amber-700 font-bold hover:text-amber-900 transition-colors underline underline-offset-2"
        >
          Choose a plan
          <ArrowRight className="w-3 h-3" />
        </button>
      </div>
      {showModal && <SubscriptionModal onClose={() => setShowModal(false)} />}
    </>
  );
}
