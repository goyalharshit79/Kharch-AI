import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { sourceStatus, type SourceStatus } from './ingest';

/** Re-checks permissions whenever the app comes back to the foreground (e.g. from system Settings). */
export function useSourceStatus(): [SourceStatus, () => void] {
  const [status, setStatus] = useState<SourceStatus>(() => sourceStatus());
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') setStatus(sourceStatus());
    });
    return () => sub.remove();
  }, []);
  return [status, () => setStatus(sourceStatus())];
}
