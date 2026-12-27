import { readFileSync } from 'node:fs';
import { beforeEach, expect, test } from 'vitest';
import { db } from '../db/db';
import { exportBackup, restoreBackup, saveBodyweight, saveEntries, saveFood, saveMax, saveMeal, saveProfile, saveSettings, saveSkill, saveTemplate, saveWorkout, seedCatalog, setComplete } from '../db/repositories';
import { aFood, aMax, anEntry, aProfile, aSet, aTemplate, aWorkout, aWorkoutExercise } from '../test-utils';
import { backupDue, parseBackup } from './backup';
import type { Settings } from './types';

const DAY = 86_400_000;
const snapshot = async () => Object.fromEntries(await Promise.all(db.tables.map(async (t) => [t.name, await t.toArray()])));
const clear = () => Promise.all(db.tables.map((t) => t.clear()));

beforeEach(async () => {
  await clear();
  await seedCatalog();
  await saveTemplate(aTemplate('squat'));
  await saveWorkout(aWorkout({ startedAt: 10, exercises: [aWorkoutExercise('squat', [aSet({ weightKg: 92.5, reps: 5, rpe: 8.5 })])] }));
  await saveWorkout(aWorkout({ startedAt: 20 }));
  await saveBodyweight({ date: '2026-01-05', kg: 80.4 });
  await saveSkill({ skillId: 'planche', level: 1, targets: { 1: { sets: 4, amount: 8 } } });
  await saveSettings({ sex: 'M' });
  const food = aFood({ recipe: { items: [{ foodId: 'base:uovo', name: 'Uovo', grams: 50, per100: aFood().per100 }], cookedGrams: null } });
  await saveFood(food);
  await saveEntries([anEntry({ foodId: food.id }), anEntry({ grams: null }), anEntry({ date: '2026-01-06' })]);
  await setComplete('2026-01-05', true);
  await saveMeal({ id: 'm1', name: 'Pranzo solito', items: [{ foodId: null, name: 'Riso', grams: 80, nutrients: food.per100 }] });
  await saveProfile(aProfile());
  await saveMax(aMax('squat', { weightKg: 180 }));
});

const good = async () => JSON.parse(JSON.stringify(await exportBackup(99)));
const reason = (x: unknown) => {
  const r = parseBackup(typeof x === 'string' ? x : JSON.stringify(x));
  return r.ok ? 'accettato' : r.reason;
};

test('esportare, svuotare e ripristinare restituisce gli stessi dati', async () => {
  const before = await snapshot();
  const parsed = parseBackup(JSON.stringify(await exportBackup(99)));
  if (!parsed.ok) throw new Error(parsed.reason);
  expect(parsed.backup).toMatchObject({ app: 'app-palestra', version: 3, exportedAt: 99 });
  expect(parsed.summary).toEqual({ workouts: 2, templates: 1, firstAt: 10, lastAt: 20, diaryDays: 2 });
  await clear();
  await restoreBackup(parsed.backup);
  expect(await snapshot()).toEqual(before);
});

test('un backup della prima versione si ripristina ancora', async () => {
  const text = readFileSync('src/domain/fixtures/backup-v1.json', 'utf8');
  const parsed = parseBackup(text);
  if (!parsed.ok) throw new Error(parsed.reason);
  expect(parsed.summary).toMatchObject({ workouts: 2, templates: 1, diaryDays: 0 });
  await restoreBackup(parsed.backup);
  const { data } = JSON.parse(text);
  expect((await snapshot()).workouts).toEqual(expect.arrayContaining(data.workouts));
  expect((await snapshot()).bodyweights).toEqual(data.bodyweights);
  expect((await snapshot()).diary).toEqual([]);
  expect((await snapshot()).nutrition).toEqual([]);
});

test('un backup della seconda versione si ripristina ancora, senza massimali', async () => {
  const old = await good();
  old.version = 2;
  delete old.data.maxes;
  const parsed = parseBackup(JSON.stringify(old));
  if (!parsed.ok) throw new Error(parsed.reason);
  await restoreBackup(parsed.backup);
  expect((await snapshot()).diary).toHaveLength(3);
  expect((await snapshot()).maxes).toEqual([]);
});

test('massimali non validi vengono rifiutati', async () => {
  const text = await good();
  text.data.maxes[0].weightKg = '180';
  expect(reason(text)).toContain('danneggiato');
  const missing = await good();
  delete missing.data.maxes;
  expect(reason(missing)).toContain('danneggiato');
  const orphan = await good();
  orphan.data.maxes[0].exerciseId = 'boh';
  expect(reason(orphan)).toContain('boh');
});

test('valori alimentari non validi vengono rifiutati', async () => {
  const f = await good();
  f.data.diary[0].nutrients.kcal = 'molte';
  expect(reason(f)).toContain('danneggiato');
  const g = await good();
  delete g.data.foods;
  expect(reason(g)).toContain('danneggiato');
  const h = await good();
  h.data.diary.push(h.data.diary[0]);
  expect(reason(h)).toContain('danneggiato');
});

test('rifiuta i file non validi spiegando il motivo', async () => {
  const text = JSON.stringify(await good());
  expect(reason(text.slice(0, -40))).toMatch(/incompleto|danneggiato/);
  expect(reason({ ...(await good()), app: 'altro' })).toMatch(/non è un backup/);
  expect(reason('null')).toMatch(/non è un backup/);
  expect(reason({ ...(await good()), version: 4 })).toMatch(/versione più recente/);
});

test.each<[string, (b: any) => void]>([
  ['tabella mancante', (b) => { delete b.data.workouts; }],
  ['peso come testo', (b) => { b.data.workouts[0].exercises = [{ id: 'x', exerciseId: 'squat', target: null, note: '', sets: [{ ...aSet(), weightKg: '92,5' }] }]; }],
  ['data non numerica', (b) => { b.data.workouts[0].startedAt = null; }],
  ['misura sconosciuta', (b) => { b.data.exercises[0].measure = 'boh'; }],
  ['pesata con data errata', (b) => { b.data.bodyweights[0].date = 'ieri'; }],
  ['impostazioni mancanti', (b) => { delete b.data.settings; }],
])('rifiuta: %s', async (_, damage) => {
  const b = await good();
  damage(b);
  expect(reason(b)).toMatch(/danneggiato/);
});

test('rifiuta riferimenti a esercizi inesistenti e doppioni', async () => {
  const missing = await good();
  missing.data.exercises = missing.data.exercises.filter((e: any) => e.id !== 'squat');
  expect(reason(missing)).toMatch(/squat/);
  const twice = await good();
  twice.data.workouts.push(twice.data.workouts[0]);
  expect(reason(twice)).toMatch(/danneggiato/);
});

test('un ripristino fallito a metà lascia tutto com’era', async () => {
  const before = await snapshot();
  const b = await exportBackup(1);
  b.data.settings = { ...b.data.settings, sex: 'F' };
  b.data.workouts.push(b.data.workouts[0]!);
  await expect(restoreBackup(b)).rejects.toThrow();
  expect(await snapshot()).toEqual(before);
});

test('promemoria dopo 7 giorni, solo se c’è qualcosa da salvare', () => {
  const s = (p: Partial<Settings>) => ({ firstUseAt: 0, lastBackupAt: null, ...p }) as Settings;
  expect(backupDue(s({}), 0, 30 * DAY)).toBe(false);
  expect(backupDue(s({}), 1, 7 * DAY)).toBe(false);
  expect(backupDue(s({}), 1, 7 * DAY + 1)).toBe(true);
  expect(backupDue(s({ lastBackupAt: 5 * DAY }), 1, 10 * DAY)).toBe(false);
  expect(backupDue(s({ lastBackupAt: 5 * DAY }), 1, 13 * DAY)).toBe(true);
});
