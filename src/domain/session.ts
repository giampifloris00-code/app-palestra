import type { Target, Template, Workout, WorkoutExercise, WorkoutSet } from './types';

const newId = () => crypto.randomUUID();

const freshSet = (from?: WorkoutSet): WorkoutSet => ({
  id: newId(),
  kind: from?.kind ?? 'normal',
  weightKg: from?.weightKg ?? null,
  reps: from?.reps ?? null,
  seconds: from?.seconds ?? null,
  rpe: null,
  completedAt: null,
  restTakenSeconds: null,
});

export function mapSet(w: Workout, setId: string, fn: (s: WorkoutSet) => WorkoutSet): Workout {
  return {
    ...w,
    exercises: w.exercises.map((e) =>
      e.sets.some((s) => s.id === setId) ? { ...e, sets: e.sets.map((s) => (s.id === setId ? fn(s) : s)) } : e),
  };
}

function mapExercise(w: Workout, id: string, fn: (e: WorkoutExercise) => WorkoutExercise): Workout {
  return { ...w, exercises: w.exercises.map((e) => (e.id === id ? fn(e) : e)) };
}

/** Serie confermate dell'ultima sessione in cui l'esercizio è stato fatto. */
export function previousSets(history: Workout[], exerciseId: string): WorkoutSet[] {
  let latest: { at: number; sets: WorkoutSet[] } | null = null;
  for (const w of history) {
    if (latest && w.startedAt <= latest.at) continue;
    const sets = w.exercises.filter((e) => e.exerciseId === exerciseId)
      .flatMap((e) => e.sets.filter((s) => s.completedAt !== null));
    if (sets.length > 0) latest = { at: w.startedAt, sets };
  }
  return latest?.sets ?? [];
}

/** La serie della volta scorsa con la stessa posizione tra quelle dello stesso tipo. */
export function matchPrevious(previous: WorkoutSet[], sets: WorkoutSet[], index: number): WorkoutSet | null {
  const kind = sets[index]!.kind;
  const position = sets.slice(0, index).filter((s) => s.kind === kind).length;
  return previous.filter((s) => s.kind === kind)[position] ?? null;
}

const working = (sets: WorkoutSet[]) => sets.filter((s) => s.kind !== 'warmup');

export function startWorkout(a: {
  template: Template | null; history: Workout[]; bodyweightKg: number | null; now: number;
}): Workout {
  const exercises = (a.template?.exercises ?? []).map(({ id: _id, exerciseId, ...target }): WorkoutExercise => {
    const previous = previousSets(a.history, exerciseId).filter((s) => s.kind === 'normal');
    const sets = Array.from({ length: target.sets }, (_, i) => freshSet(previous[i] ?? previous.at(-1)));
    return { id: newId(), exerciseId, target: target as Target, note: '', sets };
  });
  return {
    id: newId(), templateId: a.template?.id ?? null, name: a.template?.name ?? 'Allenamento libero',
    startedAt: a.now, endedAt: null, bodyweightKg: a.bodyweightKg, exercises, rest: null,
  };
}

export function addExercise(w: Workout, exerciseId: string, history: Workout[]): Workout {
  const previous = working(previousSets(history, exerciseId));
  const sets = previous.length > 0 ? previous.map((s) => freshSet(s)) : [freshSet(), freshSet(), freshSet()];
  return { ...w, exercises: [...w.exercises, { id: newId(), exerciseId, target: null, note: '', sets }] };
}

export function removeWorkoutExercise(w: Workout, id: string): Workout {
  const gone = w.exercises.find((e) => e.id === id);
  return {
    ...w,
    exercises: w.exercises.filter((e) => e.id !== id),
    rest: gone?.sets.some((s) => s.id === w.rest?.setId) ? null : w.rest,
  };
}

export function updateSet(w: Workout, setId: string, patch: Partial<WorkoutSet>): Workout {
  return mapSet(w, setId, (s) => ({ ...s, ...patch }));
}

export function addSet(w: Workout, workoutExerciseId: string): Workout {
  return mapExercise(w, workoutExerciseId, (e) => ({ ...e, sets: [...e.sets, freshSet(e.sets.at(-1))] }));
}

export function removeSet(w: Workout, setId: string): Workout {
  return {
    ...w,
    exercises: w.exercises.map((e) => ({ ...e, sets: e.sets.filter((s) => s.id !== setId) })),
    rest: w.rest?.setId === setId ? null : w.rest,
  };
}

/** Mette il riscaldamento in testa, al posto di quello non ancora confermato. */
export function addWarmup(w: Workout, workoutExerciseId: string, warmup: { weightKg: number; reps: number }[]): Workout {
  return mapExercise(w, workoutExerciseId, (e) => ({
    ...e,
    sets: [
      ...e.sets.filter((s) => s.kind === 'warmup' && s.completedAt !== null),
      ...warmup.map((x): WorkoutSet => ({ ...freshSet(), ...x, kind: 'warmup' })),
      ...working(e.sets),
    ],
  }));
}

/** Chiude il recupero in corso annotando quanto è durato davvero. */
export function closeRest(w: Workout, now: number): Workout {
  if (!w.rest) return w;
  const seconds = Math.round((now - w.rest.startedAt) / 1000);
  return { ...mapSet(w, w.rest.setId, (s) => ({ ...s, restTakenSeconds: seconds })), rest: null };
}

export function confirmSet(w: Workout, setId: string, restSeconds: number, now: number): Workout {
  const exercise = w.exercises.find((e) => e.sets.some((s) => s.id === setId));
  if (!exercise || exercise.sets.find((s) => s.id === setId)!.completedAt !== null) return w;

  const confirmed = mapSet(closeRest(w, now), setId, (s) => ({ ...s, completedAt: now }));
  const group = exercise.target?.superset ?? null;
  const round = working(exercise.sets).findIndex((s) => s.id === setId); // -1 per il riscaldamento
  const roundOpen = group !== null && round >= 0 && confirmed.exercises.some((e) =>
    e.id !== exercise.id && e.target?.superset === group && working(e.sets)[round]?.completedAt === null);
  return { ...confirmed, rest: roundOpen ? null : { setId, startedAt: now, endsAt: now + restSeconds * 1000 } };
}

export function unconfirmSet(w: Workout, setId: string): Workout {
  return {
    ...mapSet(w, setId, (s) => ({ ...s, completedAt: null, restTakenSeconds: null })),
    rest: w.rest?.setId === setId ? null : w.rest,
  };
}

/** `null` se non è stata confermata nessuna serie. */
export function finishWorkout(w: Workout, now: number): Workout | null {
  const exercises = w.exercises
    .map((e) => ({ ...e, sets: e.sets.filter((s) => s.completedAt !== null) }))
    .filter((e) => e.sets.length > 0);
  return exercises.length === 0 ? null : { ...w, exercises, endedAt: now, rest: null };
}
