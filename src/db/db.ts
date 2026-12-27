import Dexie, { type EntityTable, type Table } from 'dexie';
import type {
  BodyweightEntry, DiaryDay, DiaryEntry, Exercise, Food, Max, NutritionProfile, SavedMeal, Settings, SkillProgress, Template, Workout,
} from '../domain/types';

export class AppDb extends Dexie {
  exercises!: EntityTable<Exercise, 'id'>;
  templates!: EntityTable<Template, 'id'>;
  workouts!: EntityTable<Workout, 'id'>;
  bodyweights!: EntityTable<BodyweightEntry, 'date'>;
  skills!: EntityTable<SkillProgress, 'skillId'>;
  settings!: Table<Settings, 'settings'>;
  /** Alimenti propri e presi da Open Food Facts; quelli di base stanno nel codice. */
  foods!: EntityTable<Food, 'id'>;
  diary!: EntityTable<DiaryEntry, 'id'>;
  diaryDays!: EntityTable<DiaryDay, 'date'>;
  savedMeals!: EntityTable<SavedMeal, 'id'>;
  nutrition!: Table<NutritionProfile, 'profilo'>;
  maxes!: EntityTable<Max, 'id'>;

  constructor() {
    super('app-palestra');
    this.version(1).stores({
      exercises: 'id',
      templates: 'id',
      workouts: 'id, startedAt, endedAt',
      bodyweights: 'date',
      skills: 'skillId',
      settings: 'id',
    });
    // Le versioni già pubblicate non si toccano: sul telefono i dati passano da una all'altra.
    this.version(2).stores({ foods: 'id, barcode', diary: 'id, date', diaryDays: 'date', savedMeals: 'id', nutrition: 'id' });
    this.version(3).stores({ maxes: 'id' });
  }
}

export const db = new AppDb();
