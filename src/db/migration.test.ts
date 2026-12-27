import Dexie from 'dexie';
import { expect, test } from 'vitest';
import { aWorkout, anEntry } from '../test-utils';
import { AppDb } from './db';

test('aggiornando l’app dalla prima versione i dati restano', async () => {
  const old = new Dexie('app-palestra');
  old.version(1).stores({ exercises: 'id', templates: 'id', workouts: 'id, startedAt, endedAt', bodyweights: 'date', skills: 'skillId', settings: 'id' });
  const workout = aWorkout();
  await old.table('workouts').add(workout);
  await old.table('bodyweights').add({ date: '2026-01-05', kg: 80.4 });
  await old.table('settings').add({ id: 'settings', barKg: 15 });
  old.close();

  const db = new AppDb();
  expect(await db.workouts.toArray()).toEqual([workout]);
  expect(await db.bodyweights.toArray()).toEqual([{ date: '2026-01-05', kg: 80.4 }]);
  expect(await db.settings.get('settings')).toMatchObject({ barKg: 15 });
  expect(await db.diary.count()).toBe(0);
  db.close();
});

test('aggiornando dalla seconda versione restano anche i dati della nutrizione', async () => {
  await Dexie.delete('app-palestra');
  const old = new Dexie('app-palestra');
  old.version(1).stores({ exercises: 'id', templates: 'id', workouts: 'id, startedAt, endedAt', bodyweights: 'date', skills: 'skillId', settings: 'id' });
  old.version(2).stores({ foods: 'id, barcode', diary: 'id, date', diaryDays: 'date', savedMeals: 'id', nutrition: 'id' });
  const workout = aWorkout();
  const entry = anEntry();
  await old.table('workouts').add(workout);
  await old.table('diary').add(entry);
  old.close();

  const db = new AppDb();
  expect(await db.workouts.toArray()).toEqual([workout]);
  expect(await db.diary.toArray()).toEqual([entry]);
  expect(await db.maxes.count()).toBe(0);
  db.close();
});
