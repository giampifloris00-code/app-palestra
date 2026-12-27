import { weekStart } from './dates';
import { effectiveReps, estimateAddedMax, estimateOneRepMax, loadKg } from './strength';
import type { Exercise, Muscle, Workout, WorkoutSet } from './types';

export const MUSCLES: Muscle[] = ['petto', 'dorso', 'spalle', 'bicipiti', 'tricipiti', 'avambracci',
  'addome', 'lombari', 'glutei', 'quadricipiti', 'femorali', 'polpacci'];

export interface ExercisePoint {
  workoutId: string;
  at: number;
  e1rm: number | null;
  best: WorkoutSet;
  volume: number;
}

export interface Records {
  e1rm: number | null;
  maxWeight: number | null;
  maxReps: number | null;
  maxSeconds: number | null;
}
export type RecordKind = keyof Records;
const KINDS: RecordKind[] = ['e1rm', 'maxWeight', 'maxReps', 'maxSeconds'];

/** Serie che contano: confermate e non di riscaldamento. */
export function countingSets(w: Workout, exerciseId: string): WorkoutSet[] {
  return w.exercises.filter((e) => e.exerciseId === exerciseId)
    .flatMap((e) => e.sets).filter((s) => s.completedAt !== null && s.kind !== 'warmup');
}

function setE1rm(s: WorkoutSet, e: Exercise, bodyweightKg: number | null): number | null {
  const reps = s.reps ?? 0;
  if (e.measure === 'weight_reps') return s.weightKg === null ? null : estimateOneRepMax(s.weightKg, reps, s.rpe);
  // Una singola al massimo è già il massimale: il peso corporeo serve solo per stimare dalle ripetizioni.
  if (e.measure === 'added_weight_reps' && reps >= 1 && effectiveReps(reps, s.rpe) <= 1) return s.weightKg ?? 0;
  if (e.measure === 'added_weight_reps' && bodyweightKg !== null)
    return estimateAddedMax(s.weightKg ?? 0, bodyweightKg, reps, s.rpe);
  return null;
}

/** Il valore di una serie per ciascun tipo di record che ha senso per l'esercizio. */
function setValues(s: WorkoutSet, e: Exercise, bodyweightKg: number | null): Records {
  const reps = s.reps ?? 0;
  const weighted = e.measure === 'weight_reps' || e.measure === 'added_weight_reps';
  const weight = e.measure === 'added_weight_reps' ? s.weightKg ?? 0 : s.weightKg;
  return {
    e1rm: setE1rm(s, e, bodyweightKg),
    maxWeight: weighted && reps >= 1 ? weight : null,
    maxReps: e.measure === 'bodyweight_reps' && reps >= 1 ? reps : null,
    maxSeconds: e.measure === 'hold_seconds' && (s.seconds ?? 0) > 0 ? s.seconds : null,
  };
}

function setVolume(s: WorkoutSet, e: Exercise, bodyweightKg: number | null): number {
  if (e.measure === 'hold_seconds') return s.seconds ?? 0;
  if (e.measure === 'bodyweight_reps') return s.reps ?? 0;
  return (loadKg(s, e.measure, bodyweightKg) ?? s.weightKg ?? 0) * (s.reps ?? 0);
}

const rank = (s: WorkoutSet, e: Exercise, bw: number | null) =>
  [setE1rm(s, e, bw) ?? -Infinity, e.measure === 'hold_seconds' ? s.seconds ?? 0 : s.reps ?? 0, s.weightKg ?? 0];

function better(a: number[], b: number[]): boolean {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i]! > b[i]!;
  return false;
}

/** Un punto per sessione, dalla più vecchia. */
export function exerciseHistory(workouts: Workout[], exercise: Exercise): ExercisePoint[] {
  const points: ExercisePoint[] = [];
  for (const w of workouts) {
    const sets = countingSets(w, exercise.id);
    if (sets.length === 0) continue;
    const bw = w.bodyweightKg;
    const best = sets.reduce((a, b) => (better(rank(b, exercise, bw), rank(a, exercise, bw)) ? b : a));
    points.push({
      workoutId: w.id, at: w.startedAt, best, e1rm: setE1rm(best, exercise, bw),
      volume: sets.reduce((sum, s) => sum + setVolume(s, exercise, bw), 0),
    });
  }
  return points.sort((a, b) => a.at - b.at);
}

function topSets(workouts: Workout[], exercise: Exercise): Record<RecordKind, { value: number; setId: string } | null> {
  const top: Record<RecordKind, { value: number; setId: string } | null> =
    { e1rm: null, maxWeight: null, maxReps: null, maxSeconds: null };
  for (const w of workouts) {
    for (const s of countingSets(w, exercise.id)) {
      const values = setValues(s, exercise, w.bodyweightKg);
      for (const k of KINDS) {
        const value = values[k];
        const current = top[k];
        if (value !== null && (current === null || value > current.value + 1e-9)) top[k] = { value, setId: s.id };
      }
    }
  }
  return top;
}

export function recordsFor(workouts: Workout[], exercise: Exercise): Records {
  const top = topSets(workouts, exercise);
  return {
    e1rm: top.e1rm?.value ?? null, maxWeight: top.maxWeight?.value ?? null,
    maxReps: top.maxReps?.value ?? null, maxSeconds: top.maxSeconds?.value ?? null,
  };
}

/** Le serie di `current` che superano tutto ciò che c'era prima. Il primo allenamento non conta. */
export function newRecords(before: Workout[], current: Workout, exercise: Exercise): { setId: string; kind: RecordKind }[] {
  const old = recordsFor(before, exercise);
  const top = topSets([current], exercise);
  return KINDS.flatMap((kind) => {
    const now = top[kind];
    const then = old[kind];
    return now && then !== null && now.value > then + 1e-9 ? [{ setId: now.setId, kind }] : [];
  });
}

export function weeklyMuscleSets(workouts: Workout[], exercises: Exercise[], week: string): Record<Muscle, number> {
  const result = Object.fromEntries(MUSCLES.map((m) => [m, 0])) as Record<Muscle, number>;
  const byId = new Map(exercises.map((e) => [e.id, e]));
  for (const w of workouts) {
    if (weekStart(w.startedAt) !== week) continue;
    for (const id of new Set(w.exercises.map((e) => e.exerciseId))) {
      const exercise = byId.get(id);
      const n = countingSets(w, id).length;
      for (const m of exercise?.primary ?? []) result[m] += n;
      for (const m of exercise?.secondary ?? []) result[m] += n / 2;
    }
  }
  return result;
}
