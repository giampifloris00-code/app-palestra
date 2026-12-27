import type { Page } from '@playwright/test';
import type { BodyweightEntry, Settings, Template, Workout, WorkoutSet } from '../../src/domain/types';

export interface Seed {
  templates?: Template[];
  workouts?: Workout[];
  bodyweights?: BodyweightEntry[];
  settings?: Partial<Settings>;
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
    const tx = db.transaction(['templates', 'workouts', 'bodyweights', 'settings'], 'readwrite');
    s.templates?.forEach((x) => tx.objectStore('templates').put(x));
    s.workouts?.forEach((x) => tx.objectStore('workouts').put(x));
    s.bodyweights?.forEach((x) => tx.objectStore('bodyweights').put(x));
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
export const template = (name: string, rows: Record<string, [sets: number, min: number, max: number, rpe: number | null]>): Template => ({
  id: `e2e-t${++n}`, name, updatedAt: 0,
  exercises: Object.entries(rows).map(([exerciseId, [sets, min, max, rpe]]) =>
    ({ id: `e2e-r${++n}`, exerciseId, sets, min, max, rpe, restSeconds: null, superset: null, note: '' })),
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
