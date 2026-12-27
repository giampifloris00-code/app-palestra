import type {
  DiaryEntry, Exercise, Food, Max, Nutrients, NutritionProfile, Target, Template, Workout, WorkoutExercise, WorkoutSet,
} from './domain/types';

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

export const aMax = (exerciseId: string, p: Partial<Max> = {}): Max => ({
  id: id(), exerciseId, at: 1000, weightKg: null, reps: null, seconds: null, ...p,
});

export const aTemplate = (exerciseId: string, target: Partial<Target> = {}): Template => ({
  id: id(), name: 'Scheda', updatedAt: 0, exercises: [{ id: id(), exerciseId, ...aTarget(target) }],
});

export const anExercise = (p: Partial<Exercise> = {}): Exercise => ({
  id: id(), name: 'Esercizio', disciplines: ['accessori'], measure: 'weight_reps', primary: ['petto'],
  secondary: [], restSeconds: null, incrementKg: 2.5, custom: true, archived: false, ...p,
});

export const nutrients = (kcal = 100, p: Partial<Nutrients> = {}): Nutrients => ({ kcal, protein: 5, carbs: 10, fat: 3, fiber: 1, ...p });

export const aFood = (p: Partial<Food & { synonyms: string[] }> = {}): Food => ({
  id: id(), name: 'Alimento', brand: null, source: 'proprio', barcode: null, per100: nutrients(), portions: [], recipe: null,
  archived: false, updatedAt: 0, ...p,
});

export const anEntry = (p: Partial<DiaryEntry> = {}): DiaryEntry => ({
  id: id(), date: '2026-01-05', meal: 'pranzo', foodId: null, name: 'Voce', grams: 100, nutrients: nutrients(), createdAt: ++n, ...p,
});

export const aProfile = (p: Partial<NutritionProfile> = {}): NutritionProfile => ({
  id: 'profilo', birthYear: 1996, heightCm: 180, activity: 1.55, goal: 'perdere', weeklyRate: 0.005, proteinPerKg: 2, fatPerKg: 0.9, ...p,
});
