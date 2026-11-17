import { useSyncExternalStore } from 'react';

// Tiny change counter: anything that writes to the DB calls bump(); screens re-query on change.
let version = 0;
const listeners = new Set<() => void>();

export function bump(): void {
  version++;
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useDataVersion(): number {
  return useSyncExternalStore(subscribe, () => version);
}
