import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import { finishedWorkouts, getSettings, latestBodyweight } from '../../db/repositories';
import { asWorkouts } from '../../domain/maxes';
import type { Exercise, Max, Settings, SkillProgress, Workout } from '../../domain/types';

export interface ProgressData {
  workouts: Workout[];
  maxes: Max[];
  /** Allenamenti più massimali inseriti a mano: per record, totali e grafici, non per contare il lavoro fatto. */
  efforts: Workout[];
  exercises: Exercise[];
  settings: Settings;
  bodyweightKg: number | null;
  skills: SkillProgress[];
}

export function useProgressData(): ProgressData | undefined {
  return useLiveQuery(async () => {
    const [workouts, maxes] = [await finishedWorkouts(), await db.maxes.toArray()];
    return {
      workouts, maxes, efforts: [...workouts, ...asWorkouts(maxes)],
      exercises: await db.exercises.toArray(),
      settings: await getSettings(),
      bodyweightKg: (await latestBodyweight())?.kg ?? null,
      skills: await db.skills.toArray(),
    };
  });
}
