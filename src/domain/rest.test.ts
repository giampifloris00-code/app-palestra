import { expect, test } from 'vitest';
import { aSet, aTarget, aWorkout, aWorkoutExercise, anExercise } from '../test-utils';
import { adjustRest, restDuration, restState, skipRest } from './rest';
import type { Settings } from './types';

const settings = { restMainSeconds: 180, restOtherSeconds: 90 } as Settings;
const NOW = 1_000_000;
const resting = aWorkout({
  endedAt: null, rest: { setId: 'a', startedAt: NOW - 80_000, endsAt: NOW + 10_000 },
  exercises: [aWorkoutExercise('squat', [aSet({ id: 'a' })])],
});

test('la durata viene da scheda, poi esercizio, poi impostazioni', () => {
  const e = anExercise({ restSeconds: 120 });
  expect(restDuration(aTarget({ restSeconds: 60 }), e, settings)).toBe(60);
  expect(restDuration(aTarget(), e, settings)).toBe(120);
  expect(restDuration(null, anExercise({ disciplines: ['streetlifting'] }), settings)).toBe(180);
  expect(restDuration(null, anExercise({ disciplines: ['sbd'] }), settings)).toBe(180);
  expect(restDuration(null, anExercise(), settings)).toBe(90);
});

test('il tempo rimasto si ricava dall’orario di fine', () => {
  expect(restState(null, NOW)).toEqual({ status: 'none', remainingSeconds: 0 });
  expect(restState(resting.rest, NOW)).toEqual({ status: 'running', remainingSeconds: 10 });
  expect(restState(resting.rest, NOW + 9_100)).toEqual({ status: 'running', remainingSeconds: 1 });
});

test('riaprendo l’app a recupero scaduto risulta finito, mai negativo', () => {
  expect(restState(resting.rest, NOW + 11_000)).toEqual({ status: 'done', remainingSeconds: 0 });
  expect(restState(resting.rest, NOW + 5 * 3_600_000)).toEqual({ status: 'done', remainingSeconds: 0 });
});

test('si accorcia e si allunga senza andare sotto zero', () => {
  expect(restState(adjustRest(resting, -15, NOW).rest, NOW)).toEqual({ status: 'done', remainingSeconds: 0 });
  expect(restState(adjustRest(resting, 15, NOW).rest, NOW).remainingSeconds).toBe(25);
  expect(restState(adjustRest(resting, 15, NOW + 60_000).rest, NOW + 60_000).remainingSeconds).toBe(15);
});

test('saltare il recupero lo chiude e registra quanto è durato', () => {
  const w = skipRest(resting, NOW);
  expect(w.rest).toBeNull();
  expect(w.exercises[0]!.sets[0]!.restTakenSeconds).toBe(80);
});
