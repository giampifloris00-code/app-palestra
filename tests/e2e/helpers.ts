import type { Page } from '@playwright/test';
import type {
  BodyweightEntry, DiaryDay, DiaryEntry, Food, Max, Nutrients, NutritionProfile, SavedMeal, Settings, Template, Workout, WorkoutSet,
} from '../../src/domain/types';

export interface Seed {
  templates?: Template[];
  workouts?: Workout[];
  bodyweights?: BodyweightEntry[];
  settings?: Partial<Settings>;
  foods?: Food[];
  diary?: DiaryEntry[];
  diaryDays?: DiaryDay[];
  savedMeals?: SavedMeal[];
  nutrition?: NutritionProfile[];
  maxes?: Max[];
}

/** Apre l'app, scrive i dati nel database e ricarica. */
export async function open(page: Page, seed: Seed = {}, hash = '/oggi') {
  await page.goto('./');
  await page.getByRole('navigation').waitFor();
  await page.evaluate(async (s) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open('app-palestra');
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    const stores = ['templates', 'workouts', 'bodyweights', 'foods', 'diary', 'diaryDays', 'savedMeals', 'nutrition', 'maxes'] as const;
    const tx = db.transaction([...stores, 'settings'], 'readwrite');
    for (const name of stores) s[name]?.forEach((x) => tx.objectStore(name).put(x));
    const settings = tx.objectStore('settings').get('settings');
    settings.onsuccess = () => tx.objectStore('settings').put({ ...settings.result, ...s.settings });
    await new Promise((resolve) => { tx.oncomplete = resolve; });
    db.close();
  }, seed);
  await page.goto('about:blank');
  await page.goto(`./#${hash}`);
  await page.getByRole('navigation').waitFor();
}

let n = 0;
export const set = (p: Partial<WorkoutSet>): WorkoutSet => ({
  id: `e2e-${++n}`, kind: 'normal', weightKg: null, reps: null, seconds: null, rpe: null, completedAt: 1, restTakenSeconds: null, ...p,
});
export const workout = (startedAt: number, exercises: Record<string, WorkoutSet[]>, p: Partial<Workout> = {}): Workout => ({
  id: `e2e-w${++n}`, templateId: null, name: 'Forza A', startedAt, endedAt: startedAt + 3_600_000, bodyweightKg: 80, rest: null,
  exercises: Object.entries(exercises).map(([exerciseId, sets]) => ({ id: `e2e-x${++n}`, exerciseId, target: null, note: '', sets })), ...p,
});
export const max = (exerciseId: string, at: number, p: Partial<Max>): Max => ({
  id: `e2e-m${++n}`, exerciseId, at, weightKg: null, reps: null, seconds: null, ...p,
});
export const template = (name: string, rows: Record<string, [sets: number, min: number, max: number, rpe: number | null]>): Template => ({
  id: `e2e-t${++n}`, name, updatedAt: 0,
  exercises: Object.entries(rows).map(([exerciseId, [sets, min, max, rpe]]) =>
    ({ id: `e2e-r${++n}`, exerciseId, sets, min, max, rpe, restSeconds: null, superset: null, note: '' })),
});

export const nutrients = (kcal: number, protein = 0, carbs = 0, fat = 0, fiber: number | null = 0): Nutrients => ({ kcal, protein, carbs, fat, fiber });
export const entry = (name: string, kcal: number, p: Partial<DiaryEntry> = {}): DiaryEntry => ({
  id: `e2e-d${++n}`, date: '2026-01-14', meal: 'pranzo', foodId: null, name, grams: 100, nutrients: nutrients(kcal), createdAt: n, ...p,
});
export const food = (name: string, per100: Nutrients, p: Partial<Food> = {}): Food => ({
  id: `e2e-f${++n}`, name, brand: null, source: 'proprio', barcode: null, per100, portions: [], recipe: null, archived: false, updatedAt: 0, ...p,
});
/** Uomo di 30 anni, 180 cm: con 80 kg il consumo stimato è 2.760 kcal. */
export const profile = (p: Partial<NutritionProfile> = {}): NutritionProfile => ({
  id: 'profilo', birthYear: 1996, heightCm: 180, activity: 1.55, goal: 'mantenere', weeklyRate: 0.005, proteinPerKg: 2, fatPerKg: 0.9, ...p,
});

/** Aspetta che le scritture già avviate siano concluse: una lettura si accoda dopo di esse. */
export async function settled(page: Page) {
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve) => {
      const r = indexedDB.open('app-palestra');
      r.onsuccess = () => resolve(r.result);
    });
    const tx = db.transaction([...db.objectStoreNames], 'readonly');
    tx.objectStore('settings').get('settings');
    await new Promise((resolve) => { tx.oncomplete = resolve; });
    db.close();
  });
}
