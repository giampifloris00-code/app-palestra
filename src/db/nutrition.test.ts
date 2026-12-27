import { beforeEach, expect, test } from 'vitest';
import { aFood, anEntry, aProfile, nutrients } from '../test-utils';
import { db } from './db';
import {
  archivedFoods, completeDays, copyDay, entriesOf, foodByBarcode, getProfile, ownFoods, removeEntry, removeFood, restoreFood, saveEntries,
  saveFood, saveProfile, setComplete,
} from './repositories';

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
});

test('le voci di un giorno, nell’ordine di inserimento', async () => {
  const a = anEntry({ name: 'A' });
  const b = anEntry({ name: 'B' });
  await saveEntries([b, a, anEntry({ date: '2026-01-06' })]);
  expect((await entriesOf('2026-01-05')).map((e) => e.name)).toEqual(['A', 'B']);
  await removeEntry(a.id);
  expect(await entriesOf('2026-01-05')).toHaveLength(1);
});

test('copiare un giorno o un pasto crea voci nuove e indipendenti', async () => {
  const lunch = anEntry({ name: 'Pasta' });
  await saveEntries([lunch, anEntry({ name: 'Uova', meal: 'cena' })]);
  await copyDay('2026-01-05', '2026-01-06', 'pranzo');
  const copied = await entriesOf('2026-01-06');
  expect(copied.map((e) => e.name)).toEqual(['Pasta']);
  expect(copied[0]!.id).not.toBe(lunch.id);
  await copyDay('2026-01-05', '2026-01-07');
  expect((await entriesOf('2026-01-07')).map((e) => e.name)).toEqual(['Pasta', 'Uova']);
  expect(await entriesOf('2026-01-05')).toHaveLength(2);
});

test('solo i giorni completi e con qualcosa dentro entrano nei calcoli', async () => {
  await saveEntries([anEntry({ nutrients: nutrients(900) }), anEntry({ nutrients: nutrients(1200) }), anEntry({ date: '2026-01-06', nutrients: nutrients(300) })]);
  await setComplete('2026-01-05', true);
  await setComplete('2026-01-07', true);
  expect(await completeDays()).toEqual([{ date: '2026-01-05', kcal: 2100 }]);
  await setComplete('2026-01-05', false);
  expect(await completeDays()).toEqual([]);
});

test('un alimento eliminato sparisce dalla ricerca ma si può ripristinare', async () => {
  const f = aFood({ barcode: '8076800195057' });
  await saveFood(f);
  expect((await foodByBarcode('8076800195057'))?.id).toBe(f.id);
  await removeFood(f.id);
  expect(await ownFoods()).toEqual([]);
  expect(await foodByBarcode('8076800195057')).toBeUndefined();
  expect((await archivedFoods()).map((x) => x.id)).toEqual([f.id]);
  await restoreFood(f.id);
  expect(await ownFoods()).toHaveLength(1);
});

test('profilo', async () => {
  expect(await getProfile()).toBeNull();
  await saveProfile(aProfile({ heightCm: 175 }));
  expect(await getProfile()).toMatchObject({ heightCm: 175 });
});
