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
