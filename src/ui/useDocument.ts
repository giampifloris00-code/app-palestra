import { useCallback, useEffect, useRef, useState } from 'react';
import { guardSave } from './saveError';

/**
 * Tiene in memoria un oggetto del database mentre lo si modifica e salva ogni cambiamento.
 * La copia in memoria comanda: rileggere dal database a ogni tasto farebbe perdere caratteri.
 * `undefined`: in caricamento. `null`: non esiste.
 */
export function useDocument<T>(key: string, load: () => Promise<T | undefined>, save: (doc: T) => Promise<unknown>) {
  const [doc, setDoc] = useState<T | null | undefined>(undefined);
  const latest = useRef<T | null>(null);
  const saveRef = useRef(save);
  saveRef.current = save;

  useEffect(() => {
    let live = true;
    void load().then((d) => {
      if (!live) return;
      latest.current = d ?? null;
      setDoc(d ?? null);
    });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const update = useCallback((fn: (doc: T) => T) => {
    if (latest.current === null) return;
    const next = fn(latest.current);
    if (next === latest.current) return;
    latest.current = next;
    setDoc(next);
    guardSave(key, () => saveRef.current(next));
  }, [key]);

  return [doc, update] as const;
}
