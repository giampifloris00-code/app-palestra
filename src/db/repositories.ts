import { EXERCISES } from '../data/exercises';
import type { BackupV1 } from '../domain/backup';
import type { BodyweightEntry, Exercise, Settings, SkillProgress, Template, Workout } from '../domain/types';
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
  await db.transaction('rw', db.exercises, db.workouts, db.templates, async () => {
    const exercise = await db.exercises.get(id);
    if (!exercise) return;
    const uses = (x: Workout | Template) => x.exercises.some((e) => e.exerciseId === id);
    const used = (await db.workouts.filter(uses).first()) ?? (await db.templates.filter(uses).first());
    if (used || !exercise.custom) await db.exercises.put({ ...exercise, archived: true });
    else await db.exercises.delete(id);
  });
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

export async function latestBodyweight(upTo?: string): Promise<BodyweightEntry | undefined> {
  return upTo === undefined
    ? db.bodyweights.orderBy('date').last()
    : db.bodyweights.where('date').belowOrEqual(upTo).last();
}

export async function saveSkill(p: SkillProgress): Promise<void> {
  await db.skills.put(p);
}

export async function exportBackup(now: number): Promise<BackupV1> {
  return db.transaction('r', db.tables, async () => ({
    app: 'app-palestra' as const,
    version: 1 as const,
    exportedAt: now,
    data: {
      exercises: await db.exercises.toArray(),
      templates: await db.templates.toArray(),
      workouts: await db.workouts.toArray(),
      bodyweights: await db.bodyweights.toArray(),
      skills: await db.skills.toArray(),
      settings: await getSettings(),
    },
  }));
}

/** Sostituisce tutti i dati in un'unica transazione: se fallisce, non cambia nulla. */
export async function restoreBackup(b: BackupV1): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    for (const t of db.tables) await t.clear();
    await db.exercises.bulkAdd(b.data.exercises);
    await db.templates.bulkAdd(b.data.templates);
    await db.workouts.bulkAdd(b.data.workouts);
    await db.bodyweights.bulkAdd(b.data.bodyweights);
    await db.skills.bulkAdd(b.data.skills);
    await db.settings.add(b.data.settings);
    await seedCatalog(); // un backup vecchio può non avere gli esercizi aggiunti dopo
  });
}
