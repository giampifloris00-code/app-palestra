import { beforeEach, expect, test } from 'vitest';
import { db } from '../db/db';
import { exportBackup, restoreBackup, saveBodyweight, saveSettings, saveSkill, saveTemplate, saveWorkout, seedCatalog } from '../db/repositories';
import { aSet, aTemplate, aWorkout, aWorkoutExercise } from '../test-utils';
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
  expect(parsed.backup).toMatchObject({ app: 'app-palestra', version: 1, exportedAt: 99 });
  expect(parsed.summary).toEqual({ workouts: 2, templates: 1, firstAt: 10, lastAt: 20 });
  await clear();
  await restoreBackup(parsed.backup);
  expect(await snapshot()).toEqual(before);
});

test('rifiuta i file non validi spiegando il motivo', async () => {
  const text = JSON.stringify(await good());
  expect(reason(text.slice(0, -40))).toMatch(/incompleto|danneggiato/);
  expect(reason({ ...(await good()), app: 'altro' })).toMatch(/non è un backup/);
  expect(reason('null')).toMatch(/non è un backup/);
  expect(reason({ ...(await good()), version: 2 })).toMatch(/versione più recente/);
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
