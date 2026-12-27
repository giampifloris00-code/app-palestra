export type Discipline = 'sbd' | 'streetlifting' | 'calisthenics' | 'accessori';
export type Measure = 'weight_reps' | 'bodyweight_reps' | 'added_weight_reps' | 'hold_seconds';
export type Muscle =
  | 'petto' | 'dorso' | 'spalle' | 'bicipiti' | 'tricipiti' | 'avambracci'
  | 'addome' | 'lombari' | 'glutei' | 'quadricipiti' | 'femorali' | 'polpacci';
export type SetKind = 'warmup' | 'normal' | 'failure' | 'backoff';
export type Sex = 'M' | 'F';

export interface Exercise {
  id: string;
  name: string;
  disciplines: Discipline[];
  measure: Measure;
  primary: Muscle[];
  secondary: Muscle[];
  restSeconds: number | null;
  incrementKg: number;
  custom: boolean;
  /** Nascosto dalla scelta, ma ancora presente nello storico. */
  archived: boolean;
}

/** `min` e `max` sono ripetizioni o secondi, secondo la misura dell'esercizio. */
export interface Target {
  sets: number;
  min: number;
  max: number;
  rpe: number | null;
  restSeconds: number | null;
  superset: string | null;
  note: string;
}

export interface TemplateExercise extends Target {
  id: string;
  exerciseId: string;
}

export interface Template {
  id: string;
  name: string;
  exercises: TemplateExercise[];
  updatedAt: number;
}

/** `weightKg` è il carico esterno: bilanciere, zavorra, o assistenza se negativo. */
export interface WorkoutSet {
  id: string;
  kind: SetKind;
  weightKg: number | null;
  reps: number | null;
  seconds: number | null;
  rpe: number | null;
  completedAt: number | null;
  restTakenSeconds: number | null;
}

export interface WorkoutExercise {
  id: string;
  exerciseId: string;
  target: Target | null;
  note: string;
  sets: WorkoutSet[];
}

export interface Rest {
  setId: string;
  startedAt: number;
  endsAt: number;
}

export interface Workout {
  id: string;
  templateId: string | null;
  name: string;
  startedAt: number;
  endedAt: number | null;
  bodyweightKg: number | null;
  exercises: WorkoutExercise[];
  rest: Rest | null;
}

export interface BodyweightEntry {
  date: string;
  kg: number;
}

/** Massimale inserito a mano. Come in una serie, è compilato solo il valore adatto all'esercizio. */
export interface Max {
  id: string;
  exerciseId: string;
  at: number;
  weightKg: number | null;
  reps: number | null;
  seconds: number | null;
}

export interface SkillProgress {
  skillId: string;
  level: number;
  targets: Record<number, { sets: number; amount: number }>;
}

export interface Settings {
  id: 'settings';
  sex: Sex | null;
  restMainSeconds: number;
  restOtherSeconds: number;
  barKg: number;
  platesKg: number[];
  lastBackupAt: number | null;
  firstUseAt: number;
}

/** `amount` è in secondi o ripetizioni, secondo la misura dell'esercizio. */
export interface SkillLevel {
  name: string;
  exerciseId: string;
  sets: number;
  amount: number;
}

export interface Skill {
  id: string;
  name: string;
  levels: SkillLevel[];
}

export type Meal = 'colazione' | 'pranzo' | 'cena' | 'spuntini';

/** Grammi, tranne `kcal`. Carboidrati al netto delle fibre, come nelle etichette italiane. */
export interface Nutrients {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  /** `null` se non dichiarata: non è zero. */
  fiber: number | null;
}

export interface RecipeItem {
  foodId: string;
  name: string;
  grams: number;
  per100: Nutrients;
}

export interface Recipe {
  items: RecipeItem[];
  cookedGrams: number | null;
}

export interface Food {
  id: string;
  name: string;
  brand: string | null;
  source: 'base' | 'off' | 'proprio';
  barcode: string | null;
  per100: Nutrients;
  portions: { name: string; grams: number }[];
  recipe: Recipe | null;
  /** Nascosto dalla ricerca; il diario ha già i propri valori. */
  archived: boolean;
  updatedAt: number;
}

/** Nome e valori sono copiati al momento dell'inserimento: il diario non dipende dagli alimenti. */
export interface DiaryEntry {
  id: string;
  date: string;
  meal: Meal;
  foodId: string | null;
  name: string;
  grams: number | null;
  nutrients: Nutrients;
  createdAt: number;
}

export interface DiaryDay {
  date: string;
  complete: boolean;
}

export type MealItem = Pick<DiaryEntry, 'foodId' | 'name' | 'grams' | 'nutrients'>;

export interface SavedMeal {
  id: string;
  name: string;
  items: MealItem[];
}

export type Activity = 1.2 | 1.375 | 1.55 | 1.725;

export interface NutritionProfile {
  id: 'profilo';
  birthYear: number;
  heightCm: number;
  activity: Activity;
  goal: 'perdere' | 'mantenere' | 'aumentare';
  /** Quota del peso corporeo a settimana: 0.005 è lo 0,5%. */
  weeklyRate: number;
  proteinPerKg: number;
  fatPerKg: number;
}

/** Alimento ancora da completare: `null` è un valore sconosciuto, non zero. */
export type FoodDraft = Omit<Food, 'per100'> & { per100: { [K in keyof Nutrients]: number | null } };
