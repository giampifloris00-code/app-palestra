import type { Measure, Target, WorkoutSet } from './types';

/** Doppia progressione: si aumenta solo quando tutte le serie arrivano in cima all'intervallo. */
export function suggestNextWeight(
  target: Target, sets: WorkoutSet[], measure: Measure, incrementKg: number,
): number | null {
  if (measure !== 'weight_reps' && measure !== 'added_weight_reps') return null;
  const done = sets.filter((s) => s.kind !== 'warmup' && s.completedAt !== null);
  if (done.length === 0 || done.length < target.sets) return null;
  const onTarget = done.every((s) =>
    s.weightKg !== null && (s.reps ?? 0) >= target.max &&
    (target.rpe === null || (s.rpe !== null && s.rpe <= target.rpe)));
  return onTarget ? Math.min(...done.map((s) => s.weightKg!)) + incrementKg : null;
}
