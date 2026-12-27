import { expect, test } from 'vitest';
import { EXERCISES } from '../data/exercises';
import { aSet, aWorkout, aWorkoutExercise } from '../test-utils';
import { sbdSummary, streetliftingSummary } from './totals';

const DAY = 86_400_000;
const NOW = 1000 * DAY;
const single = (exerciseId: string, weightKg: number) => aWorkoutExercise(exerciseId, [aSet({ weightKg, reps: 1, rpe: 10 })]);
const meet = (at: number, k = 1) => aWorkout({ startedAt: at, bodyweightKg: 80, exercises: [single('squat', 180 * k), single('panca-piana', 120 * k), single('stacco', 200 * k)] });

test('totale SBD e DOTS', () => {
  const s = sbdSummary([meet(NOW - DAY)], EXERCISES, 'M', 80, NOW);
  expect(s.lifts).toEqual([
    { exerciseId: 'squat', estimated: 180, actual: 180 },
    { exerciseId: 'panca-piana', estimated: 120, actual: 120 },
    { exerciseId: 'stacco', estimated: 200, actual: 200 },
  ]);
  expect(s.total).toBe(500);
  expect(s.dots).toBeCloseTo(344.773, 2);
});
test('le stime guardano gli ultimi 90 giorni, i massimi reali tutto lo storico', () => {
  const s = sbdSummary([meet(NOW - 91 * DAY, 2), meet(NOW - 90 * DAY)], EXERCISES, 'M', 80, NOW);
  expect(s.lifts[0]).toEqual({ exerciseId: 'squat', estimated: 180, actual: 360 });
});
test('senza un’alzata non c’è totale, senza sesso o peso non c’è DOTS', () => {
  const partial = aWorkout({ startedAt: NOW, exercises: [single('squat', 180)] });
  expect(sbdSummary([partial], EXERCISES, 'M', 80, NOW)).toMatchObject({ total: null, dots: null });
  expect(sbdSummary([meet(NOW)], EXERCISES, null, 80, NOW)).toMatchObject({ total: 500, dots: null });
  expect(sbdSummary([meet(NOW)], EXERCISES, 'M', null, NOW).dots).toBeNull();
});
test('totale streetlifting e rapporto con il peso corporeo', () => {
  const w = aWorkout({ startedAt: NOW, bodyweightKg: 80, exercises: [
    single('muscle-up-zavorrato', 20), single('trazioni-zavorrate', 60), single('dip-zavorrati', 80), single('squat', 160)] });
  const s = streetliftingSummary([w], EXERCISES, 80, NOW);
  expect(s.lifts.map((l) => l.exerciseId)).toEqual(['muscle-up-zavorrato', 'trazioni-zavorrate', 'dip-zavorrati', 'squat']);
  expect(s).toMatchObject({ total: 320, ratio: 4 });
  expect(streetliftingSummary([w], EXERCISES, null, NOW)).toMatchObject({ total: 320, ratio: null });
});
