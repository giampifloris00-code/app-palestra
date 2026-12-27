import type { Discipline, Measure, Muscle, SetKind } from './types';

export const DISCIPLINE_LABELS: Record<Discipline, string> = {
  sbd: 'SBD', streetlifting: 'Streetlifting', calisthenics: 'Calisthenics', accessori: 'Accessori',
};
export const MEASURE_LABELS: Record<Measure, string> = {
  weight_reps: 'Peso e ripetizioni', bodyweight_reps: 'Ripetizioni a corpo libero',
  added_weight_reps: 'Corpo libero con zavorra', hold_seconds: 'Tenuta in secondi',
};
export const KIND_LABELS: Record<SetKind, string> = {
  warmup: 'Riscaldamento', normal: 'Normale', failure: 'Cedimento', backoff: 'Back-off',
};
export const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const muscleLabel = (m: Muscle) => capitalize(m);

/** Per cercare senza badare a maiuscole, accenti e apostrofi: la tastiera dell'iPhone scrive quello curvo. */
export const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘ʼ]/g, '\'').toLowerCase().trim();
