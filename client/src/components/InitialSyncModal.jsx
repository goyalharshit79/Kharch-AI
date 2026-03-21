import { useEffect, useRef, useState, useCallback } from 'react';
import { useEmailSync } from '../contexts/EmailSyncContext';
import KharchLogo from './KharchLogo';

const STATUS_LABELS = {
  idle: 'Preparing...',
  pending: 'Initializing sync...',
  fetching_emails: 'Scanning your inbox for financial emails...',
  processing: 'Categorizing transactions with AI...',
  complete: 'Sync complete!',
  failed: 'Something went wrong.',
};

export default function InitialSyncModal({ onDismiss }) {
  const { state, job, error, progress, triggerSync } = useEmailSync();
  const hasFired = useRef(false);
  const dismissed = useRef(false);
  const [phase, setPhase] = useState('syncing'); // syncing | summary

  // Stable dismiss that only fires once
  const doDismiss = useCallback(() => {
    if (dismissed.current) return;
    dismissed.current = true;
    onDismiss();
  }, [onDismiss]);

  // Trigger sync once on mount
  useEffect(() => {
    if (!hasFired.current) {
      hasFired.current = true;
      console.log('[InitialSyncModal] firing triggerSync');
      triggerSync();
    }
  }, [triggerSync]);

  // Watch for completion
  useEffect(() => {
    if (phase === 'syncing' && state === 'complete') {
      console.log('[InitialSyncModal] sync complete, showing summary');
      setPhase('summary');
      setTimeout(doDismiss, 3000);
    }
  }, [state, phase, doDismiss]);

  // Watch for failure — show error for 5 seconds then dismiss
  useEffect(() => {
    if (state === 'failed' && hasFired.current) {
      console.log('[InitialSyncModal] sync failed:', error);
      const t = setTimeout(doDismiss, 8000);
      return () => clearTimeout(t);
    }
  }, [state, error, doDismiss]);

  const getLabel = () => {
    if (phase === 'summary') return 'Sync complete!';
    if (state === 'failed') return STATUS_LABELS.failed;
    if (job?.status && STATUS_LABELS[job.status]) return STATUS_LABELS[job.status];
    if (state === 'syncing') return STATUS_LABELS.pending;
    return STATUS_LABELS.idle;
  };

  const displayProgress = phase === 'summary' ? 100 : progress;
  const emailsFound = job?.total_items ?? 0;
  const processed = job?.processed_items ?? 0;
  const txCreated = job?.created_transactions ?? 0;

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-md"
      style={{ fontFamily: 'var(--font-sans)' }}
    >
      <div className="refractive-edge rounded-none bg-white shadow-[0_40px_100px_-20px_rgba(0,0,0,0.15)] w-full max-w-lg mx-4 p-10 flex flex-col items-center gap-8 animate-scale-in">
        {/* Brand */}
        <div className="text-center">
          <KharchLogo size={48} className="text-emerald-900 mx-auto mb-3" />
          <h1 className="font-display text-3xl font-semibold tracking-tight text-emerald-900">
            Kharch<span className="text-emerald-700">AI</span>
          </h1>
          <p className="mt-2 text-[0.6875rem] uppercase tracking-[0.05em] text-slate-500">
            Know where it went
          </p>
        </div>

        {/* Title */}
        <div className="text-center">
          <h2 className="font-display text-xl text-emerald-900">
            {phase === 'summary'
              ? 'Your command center is ready.'
              : state === 'failed'
                ? 'We hit a snag.'
                : 'Setting up your financial command center\u2026'}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {phase === 'summary'
              ? 'Redirecting you now.'
              : state === 'failed'
                ? null
                : 'We\u2019re scanning your email for financial transactions.'}
          </p>
        </div>

        {/* Progress bar */}
        {state !== 'failed' && (
          <div className="w-full">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[0.6875rem] uppercase tracking-[0.05em] font-medium text-slate-500">
                Progress
              </span>
              <span className="font-mono text-sm text-emerald-900">
                {displayProgress}%
              </span>
            </div>
            <div className="w-full h-1.5 bg-outline-variant/30 overflow-hidden rounded-none">
              <div
                className="h-full bg-emerald-700 transition-all duration-500 ease-out rounded-none"
                style={{ width: `${displayProgress}%` }}
              />
            </div>
            <p className="mt-2 text-xs text-slate-500 text-center">
              {getLabel()}
            </p>
          </div>
        )}

        {/* Stats */}
        {emailsFound > 0 && (
          <div className="w-full grid grid-cols-3 gap-4">
            <StatCard label="Emails Found" value={emailsFound} />
            <StatCard label="Processed" value={processed} />
            <StatCard label="Transactions" value={txCreated} />
          </div>
        )}

        {/* Error state */}
        {state === 'failed' && (
          <div className="w-full text-center">
            <p className="text-sm text-red-600 mb-4">
              {error || 'An unexpected error occurred during sync.'}
            </p>
            <button
              onClick={doDismiss}
              className="glass-button-glow px-6 py-2 text-[0.6875rem] uppercase font-medium tracking-[0.05em] text-white transition-colors rounded-none"
            >
              Continue to App
            </button>
          </div>
        )}

        {/* Pulsing dots loader when syncing */}
        {phase === 'syncing' && state === 'syncing' && (
          <div className="flex gap-1.5">
            <span className="w-2 h-2 rounded-none bg-emerald-700 animate-pulse" />
            <span className="w-2 h-2 rounded-none bg-emerald-700 animate-pulse" style={{ animationDelay: '0.2s' }} />
            <span className="w-2 h-2 rounded-none bg-emerald-700 animate-pulse" style={{ animationDelay: '0.4s' }} />
          </div>
        )}

        {/* Skip button — always visible after 3 seconds */}
        {phase === 'syncing' && state !== 'failed' && (
          <button
            onClick={doDismiss}
            className="text-xs text-slate-400 hover:text-slate-600 transition-colors uppercase tracking-wide"
          >
            Skip for now
          </button>
        )}
      </div>
    </div>
  );
}

function StatCard({ label, value }) {
  return (
    <div className="glass-panel refractive-edge rounded-none p-3 text-center">
      <p className="font-mono text-lg text-emerald-900">{value}</p>
      <p className="text-[0.6875rem] uppercase tracking-[0.05em] text-slate-500 mt-1">
        {label}
      </p>
    </div>
  );
}
