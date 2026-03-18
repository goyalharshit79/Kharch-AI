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
        className={`flex items-center gap-2 px-4 py-2 border-2 text-[10px] uppercase font-bold tracking-widest transition-all w-fit ${
          hasGoogleToken
            ? 'border-primary text-primary hover:bg-primary hover:text-surface'
            : 'border-border-color text-text-muted cursor-not-allowed'
        }`}
      >
        <Mail className="w-3 h-3" />
        Sync Emails
      </button>
    );
  }

  return (
    <div className="border-2 border-pure-black bg-surface p-4 w-full md:w-80">
      {/* Status header */}
      <div className="flex items-center gap-2 mb-3">
        {isActive && <Loader2 className="w-4 h-4 animate-spin text-primary" />}
        {state === 'complete' && <CheckCircle className="w-4 h-4 text-green-600" />}
        {state === 'failed' && <AlertCircle className="w-4 h-4 text-red-600" />}
        <span className="text-[10px] uppercase font-bold tracking-widest">
          {state === 'complete'
            ? 'Sync complete'
            : state === 'failed'
            ? 'Sync failed'
            : STATUS_LABELS[job?.status] || 'Syncing...'}
        </span>
      </div>

      {/* Progress bar */}
      {isActive && (
        <div className="w-full h-2 bg-background-light border border-border-color mb-3">
          {isFetching ? (
            <div className="h-full bg-primary animate-pulse w-full" />
          ) : (
            <div
              className="h-full bg-primary transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          )}
        </div>
      )}

      {/* Details */}
      {isActive && job?.total_items > 0 && (
        <p className="text-[10px] font-mono text-text-muted">
          {job.processed_items}/{job.total_items} emails processed
          {job.created_transactions > 0 && ` | ${job.created_transactions} transactions found`}
        </p>
      )}

      {state === 'complete' && job && (
        <p className="text-[10px] font-mono text-text-muted">
          Pulled {job.total_items || 0} email{job.total_items !== 1 ? 's' : ''}
          {' — '}added {job.created_transactions} transaction{job.created_transactions !== 1 ? 's' : ''}
          {job.skipped_emails > 0 && `, skipped ${job.skipped_emails}`}
        </p>
      )}

      {state === 'failed' && (
        <div>
          <p className="text-[10px] font-mono text-red-600 mb-2">{error}</p>
          <button
            onClick={dismiss}
            className="text-[10px] uppercase font-bold tracking-widest text-text-muted hover:text-pure-black"
          >
            Dismiss
          </button>
        </div>
      )}
    </div>
  );
}
