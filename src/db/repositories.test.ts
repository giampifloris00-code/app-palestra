import { beforeEach, expect, test } from 'vitest';
import { EXERCISES } from '../data/exercises';
import { aMax, aTemplate, aWorkout, aWorkoutExercise, anExercise, aSet } from '../test-utils';
import { db } from './db';
import {
  archivedExercises, deleteTemplate, deleteWorkout, restoreExercise, finishedWorkouts, getActiveWorkout, getSettings, latestBodyweight, removeExercise,
  saveBodyweight, saveExercise, saveMax, saveSettings, saveTemplate, saveWorkout, seedCatalog, selectableExercises,
} from './repositories';

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
});

test('il database ha un nome proprio', () => {
  expect(db.name).toBe('app-palestra');
});

test('il catalogo si carica una volta sola', async () => {
  await seedCatalog();
  await seedCatalog();
  expect(await db.exercises.count()).toBe(EXERCISES.length);
});

test('ricaricare il catalogo aggiunge i mancanti e rispetta le modifiche', async () => {
  await seedCatalog();
  await saveExercise({ ...(await db.exercises.get('squat'))!, restSeconds: 240, incrementKg: 5 });
  await db.exercises.delete('stacco');
  await seedCatalog();
  expect(await db.exercises.get('squat')).toMatchObject({ restSeconds: 240, incrementKg: 5 });
  expect(await db.exercises.get('stacco')).toBeDefined();
});

test('un esercizio proprio mai usato viene eliminato', async () => {
  const e = anExercise();
  await saveExercise(e);
  await removeExercise(e.id);
  expect(await db.exercises.get(e.id)).toBeUndefined();
});

test('un esercizio usato in una sessione, in una scheda o con un massimale resta, archiviato', async () => {
  const used = anExercise({ name: 'Usato' });
  const planned = anExercise({ name: 'In scheda' });
  const tested = anExercise({ name: 'Con massimale' });
  await saveExercise(tested);
  await saveMax(aMax(tested.id, { weightKg: 100 }));
  await removeExercise(tested.id);
  await saveExercise(used);
  await saveExercise(planned);
  await saveWorkout(aWorkout({ exercises: [aWorkoutExercise(used.id, [aSet()])] }));
  await saveTemplate(aTemplate(planned.id));
  await removeExercise(used.id);
  await removeExercise(planned.id);
  expect(await selectableExercises()).toEqual([]);
  expect(await db.exercises.get(used.id)).toMatchObject({ archived: true });
  expect(await db.exercises.get(planned.id)).toMatchObject({ archived: true });
  expect(await db.exercises.get(tested.id)).toMatchObject({ archived: true });
});

test('un esercizio del catalogo eliminato non ricompare', async () => {
  await seedCatalog();
  await removeExercise('burpees');
  await seedCatalog();
  expect((await selectableExercises()).some((e) => e.id === 'burpees')).toBe(false);
  expect((await archivedExercises()).map((e) => e.id)).toEqual(['burpees']);
  await restoreExercise('burpees');
  expect((await selectableExercises()).some((e) => e.id === 'burpees')).toBe(true);
});

test('gli esercizi selezionabili sono in ordine alfabetico', async () => {
  await saveExercise(anExercise({ name: 'Trazioni' }));
  await saveExercise(anExercise({ name: 'Affondi' }));
  expect((await selectableExercises()).map((e) => e.name)).toEqual(['Affondi', 'Trazioni']);
});

test('impostazioni iniziali e modifiche parziali', async () => {
  await seedCatalog();
  const first = await getSettings();
  expect(first).toMatchObject({
    restMainSeconds: 180, restOtherSeconds: 90, barKg: 20,
    platesKg: [25, 20, 15, 10, 5, 2.5, 1.25], sex: null, lastBackupAt: null,
  });
  await saveSettings({ sex: 'M' });
  expect(await getSettings()).toEqual({ ...first, sex: 'M' });
});

test('distingue la sessione aperta da quelle finite, dalla più recente', async () => {
  await saveWorkout(aWorkout({ id: 'a', startedAt: 1 }));
  await saveWorkout(aWorkout({ id: 'b', startedAt: 2 }));
  await saveWorkout(aWorkout({ id: 'c', startedAt: 3, endedAt: null }));
  expect((await getActiveWorkout())?.id).toBe('c');
  expect((await finishedWorkouts()).map((w) => w.id)).toEqual(['b', 'a']);
  await deleteWorkout('c');
  expect(await getActiveWorkout()).toBeUndefined();
});

test('elimina una scheda', async () => {
  const t = aTemplate('squat');
  await saveTemplate(t);
  await deleteTemplate(t.id);
  expect(await db.templates.count()).toBe(0);
});

test('peso corporeo: una pesata al giorno, ultima nota a una data', async () => {
  await saveBodyweight({ date: '2026-01-05', kg: 81 });
  await saveBodyweight({ date: '2026-01-05', kg: 80 });
  await saveBodyweight({ date: '2026-01-12', kg: 79 });
  expect(await db.bodyweights.count()).toBe(2);
  expect((await latestBodyweight('2026-01-10'))?.kg).toBe(80);
  expect((await latestBodyweight())?.kg).toBe(79);
  expect(await latestBodyweight('2025-01-01')).toBeUndefined();
});
