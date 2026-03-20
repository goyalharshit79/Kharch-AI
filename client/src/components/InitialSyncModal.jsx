import { useEffect, useRef, useState, useCallback } from 'react';
import { useEmailSync } from '../contexts/EmailSyncContext';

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
      triggerSync();
    }
  }, [triggerSync]);

  // Watch for completion — use a ref-based timer so effect cleanup doesn't kill it
  useEffect(() => {
    if (phase === 'syncing' && state === 'complete') {
      setPhase('summary');
      // Use a plain setTimeout NOT stored in a ref that the cleanup could clear
      setTimeout(doDismiss, 2500);
    }
  }, [state, phase, doDismiss]);

  // Fallback: if state resets to idle after we tried to sync (409 or no-op), dismiss
  useEffect(() => {
    if (phase === 'syncing' && state === 'idle' && hasFired.current) {
      const t = setTimeout(doDismiss, 3000);
      return () => clearTimeout(t);
    }
  }, [state, phase, doDismiss]);

  // Figure out the label to show based on phase (not raw state, since context resets)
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
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-pure-black/80 backdrop-blur-sm"
      style={{ fontFamily: 'var(--font-sans)' }}
    >
      <div className="w-full max-w-lg mx-4 border-2 border-pure-black bg-surface p-10 flex flex-col items-center gap-8 animate-scale-in">
        {/* Brand */}
        <div className="text-center">
          <h1 className="font-display text-3xl font-semibold tracking-tight text-pure-black">
            Kharch<span className="text-primary">AI</span>
          </h1>
          <p className="mt-2 text-xs uppercase tracking-widest text-text-muted">
            Know where it went
          </p>
        </div>

        {/* Title */}
        <div className="text-center">
          <h2 className="font-display text-xl text-pure-black">
            {phase === 'summary'
              ? 'Your command center is ready.'
              : 'Setting up your financial command center\u2026'}
          </h2>
          <p className="mt-1 text-sm text-text-muted">
            {phase === 'summary'
              ? 'Redirecting you now.'
              : 'We\u2019re scanning your email for financial transactions.'}
          </p>
        </div>

        {/* Progress bar */}
        {state !== 'failed' && (
          <div className="w-full">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] uppercase tracking-widest font-bold text-text-muted">
                Progress
              </span>
              <span className="font-mono text-sm text-pure-black">
                {displayProgress}%
              </span>
            </div>
            <div className="w-full h-2 bg-border-color overflow-hidden">
              <div
                className="h-full bg-primary transition-all duration-500 ease-out"
                style={{ width: `${displayProgress}%` }}
              />
            </div>
            <p className="mt-2 text-xs text-text-muted text-center">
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
              className="px-6 py-2 border-2 border-pure-black text-[10px] uppercase font-bold tracking-widest hover:bg-pure-black hover:text-surface transition-colors"
            >
              Continue to App
            </button>
          </div>
        )}

        {/* Pulsing dots loader when syncing */}
        {phase === 'syncing' && state === 'syncing' && (
          <div className="flex gap-1.5">
            <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
            <span className="w-2 h-2 rounded-full bg-primary animate-pulse" style={{ animationDelay: '0.2s' }} />
            <span className="w-2 h-2 rounded-full bg-primary animate-pulse" style={{ animationDelay: '0.4s' }} />
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({ label, value }) {
  return (
    <div className="border border-border-color p-3 text-center">
      <p className="font-mono text-lg text-pure-black">{value}</p>
      <p className="text-[10px] uppercase tracking-widest text-text-muted mt-1">
        {label}
      </p>
    </div>
  );
}
