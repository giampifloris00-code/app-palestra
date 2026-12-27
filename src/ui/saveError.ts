import { useSyncExternalStore } from 'react';

let failed = false;
const listeners = new Set<() => void>();
const set = (value: boolean) => {
  if (failed === value) return;
  failed = value;
  listeners.forEach((l) => l());
};

/** Avvolge ogni scrittura: un salvataggio perso in silenzio è il guasto peggiore di quest'app. */
export function guardSave(write: () => Promise<unknown>): void {
  void (async () => write())().then(() => set(false), (error: unknown) => {
    console.error(error);
    set(true);
  });
}

export function useSaveFailed(): boolean {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => failed);
}
