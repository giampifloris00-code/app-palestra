import { expect, test } from 'vitest';
import { EXERCISES } from '../data/exercises';
import { aMax, aSet, aWorkout, aWorkoutExercise, anExercise } from '../test-utils';
import { exerciseHistory, newRecords, recordsFor } from './history';
import { asWorkouts, maxInstant } from './maxes';
import { sbdSummary, streetliftingSummary } from './totals';

const DAY = 86_400_000;
const NOW = 1000 * DAY;
const squat = EXERCISES.find((e) => e.id === 'squat')!;

test('i massimali inseriti a mano bastano per totale e DOTS', () => {
  const efforts = asWorkouts([
    aMax('squat', { weightKg: 180, at: NOW }), aMax('panca-piana', { weightKg: 120, at: NOW }), aMax('stacco', { weightKg: 200, at: NOW }),
  ]);
  const s = sbdSummary(efforts, EXERCISES, 'M', 80, NOW);
  expect(s.lifts[0]).toEqual({ exerciseId: 'squat', estimated: 180, actual: 180 });
  expect(s.total).toBe(500);
  expect(s.dots).toBeCloseTo(344.773, 2);
});

test('la zavorra massima vale anche senza peso corporeo registrato', () => {
  const s = streetliftingSummary(asWorkouts([aMax('trazioni-zavorrate', { weightKg: 60, at: NOW })]), EXERCISES, null, NOW);
  expect(s.lifts[1]).toEqual({ exerciseId: 'trazioni-zavorrate', estimated: 60, actual: 60 });
});

test('a corpo libero valgono le ripetizioni, nelle tenute i secondi', () => {
  const pull = anExercise({ measure: 'bodyweight_reps' });
  const hold = anExercise({ measure: 'hold_seconds' });
  const efforts = asWorkouts([aMax(pull.id, { reps: 20 }), aMax(hold.id, { seconds: 12 })]);
  expect(recordsFor(efforts, pull)).toMatchObject({ maxReps: 20, e1rm: null });
  expect(recordsFor(efforts, hold)).toMatchObject({ maxSeconds: 12, e1rm: null });
});

test('entra nell’andamento alla sua data', () => {
  expect(exerciseHistory(asWorkouts([aMax('squat', { weightKg: 150, at: 5 })]), squat)).toMatchObject([{ at: 5, e1rm: 150 }]);
});

test('una serie sotto il massimale inserito non è un record', () => {
  const before = asWorkouts([aMax('squat', { weightKg: 150, at: 5 })]);
  const single = (weightKg: number) => aWorkout({ startedAt: 10, exercises: [aWorkoutExercise('squat', [aSet({ weightKg, reps: 1 })])] });
  expect(newRecords(before, single(140), squat)).toEqual([]);
  expect(newRecords(before, single(155), squat).map((r) => r.kind)).toEqual(['e1rm', 'maxWeight']);
});

test('oggi conta l’istante, un giorno passato il mezzogiorno, e correggere il valore non sposta la data', () => {
  const now = new Date(2026, 0, 14, 18, 30).getTime();
  expect(maxInstant('2026-01-14', now)).toBe(now);
  expect(maxInstant('2026-01-10', now)).toBe(new Date(2026, 0, 10, 12).getTime());
  const saved = new Date(2026, 0, 14, 9).getTime();
  expect(maxInstant('2026-01-14', now, saved)).toBe(saved);
  expect(maxInstant('2026-01-10', now, saved)).toBe(new Date(2026, 0, 10, 12).getTime());
});
