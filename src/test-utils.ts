import type { Exercise, Target, Template, Workout, WorkoutExercise, WorkoutSet } from './domain/types';

let n = 0;
const id = () => `t${++n}`;

export const aSet = (p: Partial<WorkoutSet> = {}): WorkoutSet => ({
  id: id(), kind: 'normal', weightKg: null, reps: null, seconds: null, rpe: null,
  completedAt: 1, restTakenSeconds: null, ...p,
});

export const aTarget = (p: Partial<Target> = {}): Target => ({
  sets: 3, min: 5, max: 8, rpe: null, restSeconds: null, superset: null, note: '', ...p,
});

export const aWorkoutExercise = (exerciseId: string, sets: WorkoutSet[], target: Target | null = null): WorkoutExercise =>
  ({ id: id(), exerciseId, target, note: '', sets });

export const aWorkout = (p: Partial<Workout> = {}): Workout => ({
  id: id(), templateId: null, name: 'Prova', startedAt: 1000, endedAt: 2000,
  bodyweightKg: null, exercises: [], rest: null, ...p,
});

export const aTemplate = (exerciseId: string, target: Partial<Target> = {}): Template => ({
  id: id(), name: 'Scheda', updatedAt: 0, exercises: [{ id: id(), exerciseId, ...aTarget(target) }],
});

export const anExercise = (p: Partial<Exercise> = {}): Exercise => ({
  id: id(), name: 'Esercizio', disciplines: ['accessori'], measure: 'weight_reps', primary: ['petto'],
  secondary: [], restSeconds: null, incrementKg: 2.5, custom: true, archived: false, ...p,
});
