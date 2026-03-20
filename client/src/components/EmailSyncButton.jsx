import { Mail, CheckCircle, AlertCircle, Loader2 } from 'lucide-react';
import { useEmailSync } from '../contexts/EmailSyncContext';

const STATUS_LABELS = {
  pending: 'Starting sync...',
  fetching_emails: 'Fetching emails from Gmail...',
  processing: 'AI is scanning emails...',
  complete: 'Sync complete',
  failed: 'Sync failed',
};

export default function EmailSyncButton() {
  const { state, job, error, progress, hasGoogleToken, triggerSync, dismiss } = useEmailSync();

  const isActive = state === 'syncing';
  const isFetching = job?.status === 'fetching_emails' || job?.status === 'pending';

  if (state === 'idle') {
    return (
      <button
        onClick={triggerSync}
        disabled={!hasGoogleToken}
        title={!hasGoogleToken ? 'Sign in with Google to sync emails' : 'Sync transaction emails from Gmail'}
        className={`flex items-center gap-2 px-4 py-2 text-[0.6875rem] uppercase font-medium tracking-[0.05em] transition-all w-fit rounded-none ${
          hasGoogleToken
            ? 'glass-button-glow text-white'
            : 'glass-panel refractive-edge text-slate-500 cursor-not-allowed'
        }`}
      >
        <Mail className="w-3 h-3" />
        Sync Emails
      </button>
    );
  }

  return (
    <div className="glass-panel refractive-edge rounded-none p-4 w-full md:w-80">
      {/* Status header */}
      <div className="flex items-center gap-2 mb-3">
        {isActive && <Loader2 className="w-4 h-4 animate-spin text-emerald-700" />}
        {state === 'complete' && <CheckCircle className="w-4 h-4 text-emerald-600" />}
        {state === 'failed' && <AlertCircle className="w-4 h-4 text-error" />}
        <span className="text-[0.6875rem] uppercase font-medium tracking-[0.05em] text-emerald-900">
          {state === 'complete'
            ? 'Sync complete'
            : state === 'failed'
            ? 'Sync failed'
            : STATUS_LABELS[job?.status] || 'Syncing...'}
        </span>
      </div>

      {/* Progress bar */}
      {isActive && (
        <div className="w-full h-1.5 bg-outline-variant/30 rounded-none mb-3">
          {isFetching ? (
            <div className="h-full bg-emerald-700 animate-pulse w-full rounded-none" />
          ) : (
            <div
              className="h-full bg-emerald-700 transition-all duration-300 rounded-none"
              style={{ width: `${progress}%` }}
            />
          )}
        </div>
      )}

      {/* Details */}
      {isActive && job?.total_items > 0 && (
        <p className="text-[0.6875rem] font-mono text-slate-500">
          {job.processed_items}/{job.total_items} emails processed
          {job.created_transactions > 0 && ` | ${job.created_transactions} transactions found`}
        </p>
      )}

      {state === 'complete' && job && (
        <p className="text-[0.6875rem] font-mono text-slate-500">
          Pulled {job.total_items || 0} email{job.total_items !== 1 ? 's' : ''}
          {' — '}added {job.created_transactions} transaction{job.created_transactions !== 1 ? 's' : ''}
          {job.skipped_emails > 0 && `, skipped ${job.skipped_emails}`}
        </p>
      )}

      {state === 'failed' && (
        <div>
          <p className="text-[0.6875rem] font-mono text-error mb-2">{error}</p>
          <button
            onClick={dismiss}
            className="text-[0.6875rem] uppercase font-medium tracking-[0.05em] text-slate-500 hover:text-emerald-900"
          >
            Dismiss
          </button>
        </div>
      )}
    </div>
  );
}
