import type { Measure, WorkoutSet } from './types';

const MAX_EFFECTIVE_REPS = 12;

/** Ripetizioni fatte più quelle rimaste in riserva secondo l'RPE. */
export function effectiveReps(reps: number, rpe: number | null): number {
  return rpe === null ? reps : reps + (10 - rpe);
}

/** Carico davvero spostato, peso corporeo incluso dove conta. */
export function loadKg(set: WorkoutSet, measure: Measure, bodyweightKg: number | null): number | null {
  switch (measure) {
    case 'weight_reps':
      return set.weightKg;
    case 'added_weight_reps':
      return bodyweightKg === null ? null : bodyweightKg + (set.weightKg ?? 0);
    case 'bodyweight_reps':
      return bodyweightKg;
    case 'hold_seconds':
      return null;
  }
}

/** Epley sulle ripetizioni effettive. Oltre 12 la stima non è affidabile. */
export function estimateOneRepMax(load: number, reps: number, rpe: number | null): number | null {
  if (load <= 0 || reps < 1) return null;
  const n = effectiveReps(reps, rpe);
  if (n > MAX_EFFECTIVE_REPS) return null;
  return n <= 1 ? load : load * (1 + n / 30);
}

/** Massimale stimato espresso come sola zavorra. */
export function estimateAddedMax(
  addedKg: number, bodyweightKg: number, reps: number, rpe: number | null,
): number | null {
  const total = estimateOneRepMax(bodyweightKg + addedKg, reps, rpe);
  return total === null ? null : total - bodyweightKg;
}
