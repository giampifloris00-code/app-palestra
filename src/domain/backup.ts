import type {
  BodyweightEntry, DiaryDay, DiaryEntry, Exercise, Food, Max, NutritionProfile, SavedMeal, Settings, SkillProgress, Template, Workout,
} from './types';

export interface BackupV3 {
  app: 'app-palestra';
  version: 3;
  exportedAt: number;
  data: {
    exercises: Exercise[]; templates: Template[]; workouts: Workout[];
    bodyweights: BodyweightEntry[]; skills: SkillProgress[]; settings: Settings;
    foods: Food[]; diary: DiaryEntry[]; diaryDays: DiaryDay[]; savedMeals: SavedMeal[]; nutrition: NutritionProfile[];
    maxes: Max[];
  };
}

export interface BackupSummary {
  workouts: number;
  templates: number;
  firstAt: number | null;
  lastAt: number | null;
  diaryDays: number;
}

export type ParseResult =
  | { ok: true; backup: BackupV3; summary: BackupSummary }
  | { ok: false; reason: string };

type Check = (x: unknown) => boolean;
const num: Check = (x) => typeof x === 'number' && Number.isFinite(x);
const str: Check = (x) => typeof x === 'string';
const bool: Check = (x) => typeof x === 'boolean';
const nullable = (c: Check): Check => (x) => x === null || c(x);
const oneOf = (...values: string[]): Check => (x) => typeof x === 'string' && values.includes(x);
const list = (c: Check): Check => (x) => Array.isArray(x) && x.every(c);
const shape = (fields: Record<string, Check>): Check => (x) =>
  typeof x === 'object' && x !== null && Object.entries(fields).every(([k, c]) => c((x as Record<string, unknown>)[k]));
const table = (c: Check): Check => (x) => typeof x === 'object' && x !== null && Object.values(x).every(c);

const target = {
  sets: num, min: num, max: num, rpe: nullable(num), restSeconds: nullable(num), superset: nullable(str), note: str,
};
const set = shape({
  id: str, kind: oneOf('warmup', 'normal', 'failure', 'backoff'), weightKg: nullable(num), reps: nullable(num),
  seconds: nullable(num), rpe: nullable(num), completedAt: nullable(num), restTakenSeconds: nullable(num),
});
const dataShape = shape({
  exercises: list(shape({
    id: str, name: str, disciplines: list(oneOf('sbd', 'streetlifting', 'calisthenics', 'accessori')),
    measure: oneOf('weight_reps', 'bodyweight_reps', 'added_weight_reps', 'hold_seconds'),
    primary: list(str), secondary: list(str), restSeconds: nullable(num), incrementKg: num, custom: bool, archived: bool,
  })),
  templates: list(shape({ id: str, name: str, updatedAt: num, exercises: list(shape({ id: str, exerciseId: str, ...target })) })),
  workouts: list(shape({
    id: str, templateId: nullable(str), name: str, startedAt: num, endedAt: nullable(num), bodyweightKg: nullable(num),
    exercises: list(shape({ id: str, exerciseId: str, target: nullable(shape(target)), note: str, sets: list(set) })),
    rest: nullable(shape({ setId: str, startedAt: num, endsAt: num })),
  })),
  bodyweights: list(shape({ date: (x) => typeof x === 'string' && /^\d{4}-\d\d-\d\d$/.test(x), kg: num })),
  skills: list(shape({ skillId: str, level: num, targets: table(shape({ sets: num, amount: num })) })),
  settings: shape({
    id: oneOf('settings'), sex: nullable(oneOf('M', 'F')), restMainSeconds: num, restOtherSeconds: num,
    barKg: num, platesKg: list(num), lastBackupAt: nullable(num), firstUseAt: num,
  }),
});

const day: Check = (x) => typeof x === 'string' && /^\d{4}-\d\d-\d\d$/.test(x);
const nutrients = shape({ kcal: num, protein: num, carbs: num, fat: num, fiber: nullable(num) });
const mealItem = { foodId: nullable(str), name: str, grams: nullable(num), nutrients };
const nutritionShape = shape({
  foods: list(shape({
    id: str, name: str, brand: nullable(str), source: oneOf('base', 'off', 'proprio'), barcode: nullable(str), per100: nutrients,
    portions: list(shape({ name: str, grams: num })), archived: bool, updatedAt: num,
    recipe: nullable(shape({ items: list(shape({ foodId: str, name: str, grams: num, per100: nutrients })), cookedGrams: nullable(num) })),
  })),
  diary: list(shape({ id: str, date: day, meal: oneOf('colazione', 'pranzo', 'cena', 'spuntini'), createdAt: num, ...mealItem })),
  diaryDays: list(shape({ date: day, complete: bool })),
  savedMeals: list(shape({ id: str, name: str, items: list(shape(mealItem)) })),
  nutrition: list(shape({
    id: oneOf('profilo'), birthYear: num, heightCm: num, activity: (x) => [1.2, 1.375, 1.55, 1.725].includes(x as number),
    goal: oneOf('perdere', 'mantenere', 'aumentare'), weeklyRate: num, proteinPerKg: num, fatPerKg: num,
  })),
});
const maxesShape = shape({
  maxes: list(shape({ id: str, exerciseId: str, at: num, weightKg: nullable(num), reps: nullable(num), seconds: nullable(num) })),
});
/** La versione 1 non aveva la nutrizione. */
const noNutrition = { foods: [], diary: [], diaryDays: [], savedMeals: [], nutrition: [] };

const DAMAGED = 'Il file è danneggiato: alcuni dati mancano o non sono leggibili.';
const fail = (reason: string): ParseResult => ({ ok: false, reason });
const unique = (keys: string[]) => new Set(keys).size === keys.length;

export function parseBackup(text: string): ParseResult {
  let file: Record<string, unknown> | null;
  try {
    file = JSON.parse(text);
  } catch {
    return fail('Il file è incompleto o danneggiato.');
  }
  if (typeof file !== 'object' || file === null || file.app !== 'app-palestra')
    return fail('Questo file non è un backup di Palestra.');
  if (typeof file.version === 'number' && file.version > 3)
    return fail('Il backup è stato creato da una versione più recente dell’app. Aggiorna l’app e riprova.');
  if (![1, 2, 3].includes(file.version as number) || !num(file.exportedAt) || !dataShape(file.data)) return fail(DAMAGED);
  if (file.version === 1) file = { ...file, version: 2, data: { ...(file.data as object), ...noNutrition } };
  if (file.version === 2) file = { ...file, version: 3, data: { ...(file.data as object), maxes: [] } };
  if (!nutritionShape(file.data) || !maxesShape(file.data)) return fail(DAMAGED);

  const backup = file as unknown as BackupV3;
  const { exercises, templates, workouts, bodyweights, skills, foods, diary, diaryDays, savedMeals, nutrition, maxes } = backup.data;
  const tables = [exercises, templates, workouts, foods, diary, savedMeals, nutrition, maxes].map((t) => t.map((x) => x.id));
  if (![...tables, bodyweights.map((b) => b.date), diaryDays.map((d) => d.date), skills.map((s) => s.skillId)].every(unique)) return fail(DAMAGED);

  const known = new Set(exercises.map((e) => e.id));
  const used = [...[...workouts, ...templates].flatMap((x) => x.exercises.map((e) => e.exerciseId)), ...maxes.map((m) => m.exerciseId)];
  const orphan = used.find((id) => !known.has(id));
  if (orphan !== undefined) return fail(`Il file è danneggiato: manca l’esercizio “${orphan}”.`);

  const times = workouts.map((w) => w.startedAt).sort((a, b) => a - b);
  return {
    ok: true, backup,
    summary: { workouts: workouts.length, templates: templates.length, firstAt: times[0] ?? null, lastAt: times.at(-1) ?? null,
      diaryDays: new Set(diary.map((e) => e.date)).size },
  };
}

const WEEK_MS = 7 * 86_400_000;

/** `saved`: allenamenti finiti e giorni di diario. */
export function backupDue(settings: Settings, saved: number, now: number): boolean {
  return saved > 0 && now - (settings.lastBackupAt ?? settings.firstUseAt) > WEEK_MS;
}
