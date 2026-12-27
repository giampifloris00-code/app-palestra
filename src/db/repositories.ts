import { EXERCISES } from '../data/exercises';
import type { BackupV3 } from '../domain/backup';
import { addDays, dayKey } from '../domain/dates';
import { FREQUENT_DAYS } from '../domain/diary';
import type { CompleteDay } from '../domain/energy';
import type {
  BodyweightEntry, DiaryEntry, Exercise, Food, Max, Meal, NutritionProfile, SavedMeal, Settings, SkillProgress, Template, Workout,
} from '../domain/types';
import { db } from './db';

const defaultSettings = (now: number): Settings => ({
  id: 'settings',
  sex: null,
  restMainSeconds: 180,
  restOtherSeconds: 90,
  barKg: 20,
  platesKg: [25, 20, 15, 10, 5, 2.5, 1.25],
  lastBackupAt: null,
  firstUseAt: now,
});

/** Da chiamare all'avvio: aggiunge ciò che manca senza toccare le modifiche dell'utente. */
export async function seedCatalog(): Promise<void> {
  await db.transaction('rw', db.exercises, db.settings, async () => {
    const known = new Set(await db.exercises.toCollection().primaryKeys());
    await db.exercises.bulkAdd(EXERCISES.filter((e) => !known.has(e.id)));
    if (!(await db.settings.get('settings'))) await db.settings.add(defaultSettings(Date.now()));
  });
}

export async function getSettings(): Promise<Settings> {
  return (await db.settings.get('settings')) ?? defaultSettings(Date.now());
}

export async function saveSettings(patch: Partial<Settings>): Promise<void> {
  await db.transaction('rw', db.settings, async () => {
    await db.settings.put({ ...(await getSettings()), ...patch, id: 'settings' });
  });
}

export async function saveExercise(e: Exercise): Promise<void> {
  await db.exercises.put(e);
}

/** Elimina solo gli esercizi propri mai usati; gli altri si archiviano per non rompere lo storico. */
export async function removeExercise(id: string): Promise<void> {
  await db.transaction('rw', db.exercises, db.workouts, db.templates, db.maxes, async () => {
    const exercise = await db.exercises.get(id);
    if (!exercise) return;
    const uses = (x: Workout | Template) => x.exercises.some((e) => e.exerciseId === id);
    const used = (await db.workouts.filter(uses).first()) ?? (await db.templates.filter(uses).first())
      ?? (await db.maxes.filter((m) => m.exerciseId === id).first());
    if (used || !exercise.custom) await db.exercises.put({ ...exercise, archived: true });
    else await db.exercises.delete(id);
  });
}

export async function saveMax(m: Max): Promise<void> {
  await db.maxes.put(m);
}

export async function removeMax(id: string): Promise<void> {
  await db.maxes.delete(id);
}

export async function selectableExercises(): Promise<Exercise[]> {
  const all = await db.exercises.filter((e) => !e.archived).toArray();
  return all.sort((a, b) => a.name.localeCompare(b.name, 'it'));
}

export async function archivedExercises(): Promise<Exercise[]> {
  return db.exercises.filter((e) => e.archived).toArray();
}

export async function restoreExercise(id: string): Promise<void> {
  await db.exercises.update(id, { archived: false });
}

export async function saveTemplate(t: Template): Promise<void> {
  await db.templates.put(t);
}

/** Tutte o nessuna: una scheda pronta a metà confonderebbe. */
export async function saveTemplates(list: Template[]): Promise<void> {
  await db.transaction('rw', db.templates, async () => { await db.templates.bulkAdd(list); });
}

export async function deleteTemplate(id: string): Promise<void> {
  await db.templates.delete(id);
}

const newestFirst = () => db.workouts.orderBy('startedAt').reverse();

export async function getActiveWorkout(): Promise<Workout | undefined> {
  return newestFirst().filter((w) => w.endedAt === null).first();
}

export async function finishedWorkouts(): Promise<Workout[]> {
  return newestFirst().filter((w) => w.endedAt !== null).toArray();
}

export async function saveWorkout(w: Workout): Promise<void> {
  await db.workouts.put(w);
}

export async function deleteWorkout(id: string): Promise<void> {
  await db.workouts.delete(id);
}

export async function saveBodyweight(e: BodyweightEntry): Promise<void> {
  await db.bodyweights.put(e);
}

export async function removeBodyweight(date: string): Promise<void> {
  await db.bodyweights.delete(date);
}

export async function latestBodyweight(upTo?: string): Promise<BodyweightEntry | undefined> {
  return upTo === undefined
    ? db.bodyweights.orderBy('date').last()
    : db.bodyweights.where('date').belowOrEqual(upTo).last();
}

export async function saveSkill(p: SkillProgress): Promise<void> {
  await db.skills.put(p);
}

export async function entriesOf(date: string): Promise<DiaryEntry[]> {
  return db.diary.where('date').equals(date).sortBy('createdAt');
}

/** Quanto basta per proporre gli alimenti frequenti, senza rileggere anni di diario. */
export async function recentEntries(): Promise<DiaryEntry[]> {
  return db.diary.where('date').aboveOrEqual(addDays(dayKey(Date.now()), -FREQUENT_DAYS)).toArray();
}

export async function saveEntries(entries: DiaryEntry[]): Promise<void> {
  await db.diary.bulkPut(entries);
}

export async function removeEntry(id: string): Promise<void> {
  await db.diary.delete(id);
}

/** Copia un giorno, o un suo pasto, solo nei pasti ancora vuoti: due tocchi non creano doppioni. */
export async function copyDay(from: string, to: string, meal?: Meal): Promise<void> {
  await db.transaction('rw', db.diary, async () => {
    const filled = new Set((await entriesOf(to)).map((e) => e.meal));
    const entries = (await entriesOf(from)).filter((e) => (meal === undefined || e.meal === meal) && !filled.has(e.meal));
    const now = Date.now();
    await db.diary.bulkAdd(entries.map((e, i) => ({ ...e, id: crypto.randomUUID(), date: to, createdAt: now + i })));
  });
}

export async function isComplete(date: string): Promise<boolean> {
  return (await db.diaryDays.get(date))?.complete ?? false;
}

export async function setComplete(date: string, complete: boolean): Promise<void> {
  await db.diaryDays.put({ date, complete });
}

/** Un giorno segnato completo ma vuoto è quasi certamente una svista: non conta come digiuno. */
export async function completeDays(): Promise<CompleteDay[]> {
  const complete = new Set(await db.diaryDays.filter((d) => d.complete).primaryKeys());
  const kcal = new Map<string, number>();
  // Leggere tutto e scartare è molto più veloce che cercare centinaia di date una per una.
  for (const e of await db.diary.toArray())
    if (complete.has(e.date)) kcal.set(e.date, (kcal.get(e.date) ?? 0) + e.nutrients.kcal);
  return [...kcal].map(([date, total]) => ({ date, kcal: total }));
}

export async function saveFood(f: Food): Promise<void> {
  await db.foods.put(f);
}

export async function ownFoods(): Promise<Food[]> {
  return db.foods.filter((f) => !f.archived).toArray();
}

export async function archivedFoods(): Promise<Food[]> {
  return db.foods.filter((f) => f.archived).toArray();
}

export async function foodByBarcode(code: string): Promise<Food | undefined> {
  return db.foods.where('barcode').equals(code).filter((f) => !f.archived).first();
}

export async function removeFood(id: string): Promise<void> {
  await db.foods.update(id, { archived: true });
}

/** Per sempre: solo per ciò che non è mai stato usato. */
export async function deleteFood(id: string): Promise<void> {
  await db.foods.delete(id);
}

export async function restoreFood(id: string): Promise<void> {
  await db.foods.update(id, { archived: false });
}

export async function savedMeals(): Promise<SavedMeal[]> {
  return (await db.savedMeals.toArray()).sort((a, b) => a.name.localeCompare(b.name, 'it'));
}

export async function saveMeal(m: SavedMeal): Promise<void> {
  await db.savedMeals.put(m);
}

export async function removeMeal(id: string): Promise<void> {
  await db.savedMeals.delete(id);
}

export async function getProfile(): Promise<NutritionProfile | null> {
  return (await db.nutrition.get('profilo')) ?? null;
}

export async function saveProfile(p: NutritionProfile): Promise<void> {
  await db.nutrition.put(p);
}

export async function diaryDayCount(): Promise<number> {
  return (await db.diary.orderBy('date').uniqueKeys()).length;
}

export async function exportBackup(now: number): Promise<BackupV3> {
  return db.transaction('r', db.tables, async () => ({
    app: 'app-palestra' as const,
    version: 3 as const,
    exportedAt: now,
    data: {
      exercises: await db.exercises.toArray(),
      templates: await db.templates.toArray(),
      workouts: await db.workouts.toArray(),
      bodyweights: await db.bodyweights.toArray(),
      skills: await db.skills.toArray(),
      settings: await getSettings(),
      foods: await db.foods.toArray(),
      diary: await db.diary.toArray(),
      diaryDays: await db.diaryDays.toArray(),
      savedMeals: await db.savedMeals.toArray(),
      nutrition: await db.nutrition.toArray(),
      maxes: await db.maxes.toArray(),
    },
  }));
}

/** Sostituisce tutti i dati in un'unica transazione: se fallisce, non cambia nulla. */
export async function restoreBackup(b: BackupV3): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    for (const t of db.tables) await t.clear();
    await db.exercises.bulkAdd(b.data.exercises);
    await db.templates.bulkAdd(b.data.templates);
    await db.workouts.bulkAdd(b.data.workouts);
    await db.bodyweights.bulkAdd(b.data.bodyweights);
    await db.skills.bulkAdd(b.data.skills);
    await db.settings.add(b.data.settings);
    await db.foods.bulkAdd(b.data.foods);
    await db.diary.bulkAdd(b.data.diary);
    await db.diaryDays.bulkAdd(b.data.diaryDays);
    await db.savedMeals.bulkAdd(b.data.savedMeals);
    await db.nutrition.bulkAdd(b.data.nutrition);
    await db.maxes.bulkAdd(b.data.maxes);
    await seedCatalog(); // un backup vecchio può non avere gli esercizi aggiunti dopo
  });
}
