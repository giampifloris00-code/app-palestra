import { dots } from './dots';
import { recordsFor } from './history';
import type { Exercise, Sex, Workout } from './types';

export const SBD_LIFTS = ['squat', 'panca-piana', 'stacco'];
export const STREETLIFTING_LIFTS = ['muscle-up-zavorrato', 'trazioni-zavorrate', 'dip-zavorrati', 'squat'];

/** Le stime descrivono la forma attuale: solo gli ultimi 90 giorni. */
export const WINDOW_MS = 90 * 86_400_000;

export interface LiftSummary {
  exerciseId: string;
  estimated: number | null;
  actual: number | null;
}

function summary(ids: string[], workouts: Workout[], exercises: Exercise[], now: number) {
  const recent = workouts.filter((w) => w.startedAt >= now - WINDOW_MS);
  const lifts = ids.map((exerciseId): LiftSummary => {
    const exercise = exercises.find((e) => e.id === exerciseId);
    if (!exercise) return { exerciseId, estimated: null, actual: null };
    return {
      exerciseId,
      estimated: recordsFor(recent, exercise).e1rm,
      actual: recordsFor(workouts, exercise).maxWeight,
    };
  });
  const total = lifts.some((l) => l.estimated === null) ? null : lifts.reduce((sum, l) => sum + l.estimated!, 0);
  return { lifts, total };
}

export function sbdSummary(
  workouts: Workout[], exercises: Exercise[], sex: Sex | null, bodyweightKg: number | null, now: number,
): { lifts: LiftSummary[]; total: number | null; dots: number | null } {
  const s = summary(SBD_LIFTS, workouts, exercises, now);
  return { ...s, dots: s.total === null || sex === null || bodyweightKg === null ? null : dots(sex, bodyweightKg, s.total) };
}

export function streetliftingSummary(
  workouts: Workout[], exercises: Exercise[], bodyweightKg: number | null, now: number,
): { lifts: LiftSummary[]; total: number | null; ratio: number | null } {
  const s = summary(STREETLIFTING_LIFTS, workouts, exercises, now);
  return { ...s, ratio: s.total === null || bodyweightKg === null ? null : s.total / bodyweightKg };
}
