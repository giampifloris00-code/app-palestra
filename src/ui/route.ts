import { useSyncExternalStore } from 'react';

const read = () => window.location.hash.replace(/^#/, '') || '/oggi';

export function go(path: string): void {
  window.location.hash = path;
}

/** Rotte con hash: su GitHub Pages non serve alcuna configurazione. */
export function useHashRoute(): { path: string; go(path: string): void } {
  const path = useSyncExternalStore(
    (notify) => {
      window.addEventListener('hashchange', notify);
      return () => window.removeEventListener('hashchange', notify);
    },
    read,
  );
  return { path, go };
}
