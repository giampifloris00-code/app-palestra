import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import { finishedWorkouts, getSettings, latestBodyweight } from '../../db/repositories';
import type { Exercise, Settings, SkillProgress, Workout } from '../../domain/types';

export interface ProgressData {
  workouts: Workout[];
  exercises: Exercise[];
  settings: Settings;
  bodyweightKg: number | null;
  skills: SkillProgress[];
}

export function useProgressData(): ProgressData | undefined {
  return useLiveQuery(async () => ({
    workouts: await finishedWorkouts(),
    exercises: await db.exercises.toArray(),
    settings: await getSettings(),
    bodyweightKg: (await latestBodyweight())?.kg ?? null,
    skills: await db.skills.toArray(),
  }));
}
