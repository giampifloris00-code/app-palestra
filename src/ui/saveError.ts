import { useSyncExternalStore } from 'react';

/** Cosa non è stato salvato. Per chiave: un altro salvataggio riuscito non deve nascondere il problema. */
const failed = new Set<string>();
const listeners = new Set<() => void>();
const mark = (key: string, ok: boolean) => {
  if (ok) failed.delete(key);
  else failed.add(key);
  listeners.forEach((l) => l());
};

/** Scrive e dice se è riuscito. `key` identifica il dato, così un nuovo tentativo riuscito toglie l'avviso. */
export async function trySave(key: string, write: () => Promise<unknown>): Promise<boolean> {
  try {
    await write();
    mark(key, true);
    return true;
  } catch (error) {
    console.error(error);
    mark(key, false);
    return false;
  }
}

/** Avvolge ogni scrittura: un salvataggio perso in silenzio è il guasto peggiore di quest'app. */
export function guardSave(key: string, write: () => Promise<unknown>): void {
  void trySave(key, write);
}

export function useSaveFailed(): boolean {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => failed.size > 0);
}
