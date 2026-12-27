import { dayKey } from './dates';
import type { Max, Workout } from './types';

/**
 * I massimali inseriti a mano come prove da una serie, per passarli ai calcoli di record, totali e grafici.
 * Non sono allenamenti: storico, serie settimanali e carichi suggeriti non devono riceverli.
 */
export function asWorkouts(maxes: Max[]): Workout[] {
  return maxes.map((m) => ({
    id: m.id, templateId: null, name: 'Massimale', startedAt: m.at, endedAt: m.at, bodyweightKg: null, rest: null,
    exercises: [{
      id: m.id, exerciseId: m.exerciseId, target: null, note: '',
      sets: [{
        id: m.id, kind: 'normal', weightKg: m.weightKg, reps: m.reps ?? (m.weightKg === null ? null : 1), seconds: m.seconds,
        rpe: null, completedAt: m.at, restTakenSeconds: null,
      }],
    }],
  }));
}

/**
 * Istante da salvare per il giorno scelto. Per oggi è adesso, così il massimale vale per gli allenamenti che
 * iniziano dopo e non toglie il record a quello appena finito. `saved` si conserva se il giorno non cambia.
 */
export function maxInstant(date: string, now: number, saved?: number): number {
  if (saved !== undefined && dayKey(saved) === date) return saved;
  return dayKey(now) === date ? now : new Date(`${date}T12:00:00`).getTime();
}
