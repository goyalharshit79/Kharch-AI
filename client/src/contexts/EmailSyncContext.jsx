import { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { getEmailSyncStatus, startEmailSync, acknowledgeJob } from '../lib/emailSync';
import { AuthError } from '../lib/api';

const EmailSyncContext = createContext(null);

export function useEmailSync() {
  const ctx = useContext(EmailSyncContext);
  if (!ctx) throw new Error('useEmailSync must be used within EmailSyncProvider');
  return ctx;
}

export function EmailSyncProvider({ children }) {
  const [state, setState] = useState('idle'); // idle | syncing | complete | failed
  const [job, setJob] = useState(null);
  const [error, setError] = useState(null);
  const pollRef = useRef(null);
  const ackRef = useRef(false);
  const listenersRef = useRef(new Set());

  const hasGoogleToken = !!localStorage.getItem('ee_provider_token');

  // Allow components to register for sync-complete notifications
  const onSyncComplete = useCallback((callback) => {
    listenersRef.current.add(callback);
    return () => listenersRef.current.delete(callback);
  }, []);

  const notifyListeners = useCallback(() => {
    listenersRef.current.forEach(cb => {
      try { cb(); } catch {}
    });
  }, []);

  // Clean up polling on unmount
  useEffect(() => {
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, []);

  // On mount, check if there's an active job already running
  useEffect(() => {
    const checkExisting = async () => {
      if (!localStorage.getItem('ee_token')) return;
      if (!localStorage.getItem('ee_sync_active_job')) return;
      try {
        const status = await getEmailSyncStatus();
        if (status && ['pending', 'fetching_emails', 'processing'].includes(status.status)) {
          setState('syncing');
          setJob(status);
          startPolling();
        } else {
          localStorage.removeItem('ee_sync_active_job');
        }
      } catch {
        // No active job — that's fine
      }
    };
    checkExisting();
  }, []);

  const startPolling = () => {
    if (pollRef.current) clearInterval(pollRef.current);

    pollRef.current = setInterval(async () => {
      try {
        const status = await getEmailSyncStatus();
        console.log('[EmailSync] poll:', status.status, status);
        setJob(status);

        if (status.status === 'complete') {
          clearInterval(pollRef.current);
          pollRef.current = null;
          localStorage.removeItem('ee_sync_active_job');
          setState('complete');
          notifyListeners();
          // Auto-dismiss after 5 seconds
          setTimeout(async () => {
            if (!ackRef.current && status.job_id) {
              ackRef.current = true;
              try { await acknowledgeJob(status.job_id); } catch {}
            }
            setState('idle');
            setJob(null);
          }, 5000);
        } else if (status.status === 'failed') {
          clearInterval(pollRef.current);
          pollRef.current = null;
          localStorage.removeItem('ee_sync_active_job');
          setState('failed');
          setError(status.error_message || 'An unknown error occurred.');
        }
      } catch {
        // Status endpoint might 404 if no job
      }
    }, 2000);
  };

  const triggerSync = async () => {
    console.log('[EmailSync] triggerSync called');
    setState('syncing');
    setError(null);
    setJob(null);
    ackRef.current = false;

    try {
      const result = await startEmailSync();
      console.log('[EmailSync] sync started, job:', result);
      localStorage.setItem('ee_sync_active_job', String(result?.job_id || '1'));
      setJob(result);
      startPolling();
    } catch (err) {
      console.error('[EmailSync] triggerSync error:', err);
      if (err instanceof AuthError || err?.isAuthError) {
        // Auth redirect is already happening — set failed so the modal knows
        setState('failed');
        setError('Session expired. Redirecting to login...');
        return;
      }
      setState('failed');
      setError(err.message || 'Could not start email sync. Please try again.');
    }
  };

  const dismiss = async () => {
    if (job?.job_id && !ackRef.current) {
      ackRef.current = true;
      try { await acknowledgeJob(job.job_id); } catch {}
    }
    setState('idle');
    setJob(null);
    setError(null);
    localStorage.removeItem('ee_sync_active_job');
  };

  const progress = job?.total_items
    ? Math.round((job.processed_items / job.total_items) * 100)
    : 0;

  return (
    <EmailSyncContext.Provider value={{
      state,
      job,
      error,
      progress,
      hasGoogleToken,
      triggerSync,
      dismiss,
      onSyncComplete,
    }}>
      {children}
    </EmailSyncContext.Provider>
  );
}
