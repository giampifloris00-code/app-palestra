import Dexie, { type EntityTable, type Table } from 'dexie';
import type { BodyweightEntry, Exercise, Settings, SkillProgress, Template, Workout } from '../domain/types';

export class AppDb extends Dexie {
  exercises!: EntityTable<Exercise, 'id'>;
  templates!: EntityTable<Template, 'id'>;
  workouts!: EntityTable<Workout, 'id'>;
  bodyweights!: EntityTable<BodyweightEntry, 'date'>;
  skills!: EntityTable<SkillProgress, 'skillId'>;
  settings!: Table<Settings, 'settings'>;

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
  }
}

export const db = new AppDb();
