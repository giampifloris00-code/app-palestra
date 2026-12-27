import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { deleteWorkout, finishedWorkouts, getActiveWorkout, latestBodyweight, saveWorkout } from '../../db/repositories';
import { dayKey } from '../../domain/dates';
import { finishWorkout, startWorkout } from '../../domain/session';
import type { Template, Workout } from '../../domain/types';
import { keepAwake } from '../../platform/wakeLock';
import { primeSound, resumeSound } from '../../platform/sound';
import { guardSave, trySave } from '../../ui/saveError';

interface ActiveWorkout {
  /** `undefined` durante il caricamento, `null` se non c'è una sessione aperta. */
  workout: Workout | null | undefined;
  start(template: Template | null): Promise<void>;
  update(fn: (w: Workout) => Workout): void;
  /** Restituisce l'id salvato, o `null` se il salvataggio non è riuscito: in quel caso la sessione resta aperta. */
  finish(): Promise<string | null>;
  discard(): void;
}

const Context = createContext<ActiveWorkout | null>(null);

/** Unica copia della sessione aperta, condivisa tra la schermata e il timer. */
export function ActiveWorkoutProvider({ children }: { children: ReactNode }) {
  const [workout, setWorkout] = useState<Workout | null | undefined>(undefined);
  const latest = useRef<Workout | null>(null);
  const starting = useRef(false);

  const put = useCallback((w: Workout | null) => {
    latest.current = w;
    setWorkout(w);
  }, []);

  useEffect(() => {
    void getActiveWorkout().then((w) => put(w ?? null));
  }, [put]);

  const open = !!workout;
  useEffect(() => (open ? keepAwake() : undefined), [open]);
  useEffect(() => {
    if (!open) return;
    document.addEventListener('click', primeSound);
    document.addEventListener('visibilitychange', resumeSound);
    return () => {
      document.removeEventListener('click', primeSound);
      document.removeEventListener('visibilitychange', resumeSound);
    };
  }, [open]);

  const api = useMemo(() => ({
    async start(template: Template | null) {
      if (latest.current || starting.current) return;
      starting.current = true;
      try {
        const now = Date.now();
        const bodyweight = await latestBodyweight(dayKey(now));
        const w = startWorkout({ template, history: await finishedWorkouts(), bodyweightKg: bodyweight?.kg ?? null, now });
        put(w);
        guardSave(w.id, () => saveWorkout(w));
      } finally {
        starting.current = false;
      }
    },
    update(fn: (w: Workout) => Workout) {
      if (!latest.current) return;
      const next = fn(latest.current);
      if (next === latest.current) return;
      put(next);
      guardSave(next.id, () => saveWorkout(next));
    },
    async finish() {
      const done = latest.current && finishWorkout(latest.current, Date.now());
      if (!done) return null;
      // Prima si salva, poi si chiude: questa può essere l'unica copia aggiornata.
      if (!(await trySave(done.id, () => saveWorkout(done)))) return null;
      put(null);
      return done.id;
    },
    discard() {
      const w = latest.current;
      if (!w) return;
      put(null);
      guardSave(w.id, () => deleteWorkout(w.id));
    },
  }), [put]);

  const value = useMemo(() => ({ workout, ...api }), [workout, api]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useActiveWorkout(): ActiveWorkout {
  return useContext(Context)!;
}
