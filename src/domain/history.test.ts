import { describe, expect, test } from 'vitest';
import { aSet, aWorkout, aWorkoutExercise, anExercise } from '../test-utils';
import { exerciseHistory, newRecords, recordsFor, weeklyMuscleSets } from './history';
import type { WorkoutSet } from './types';

const bench = anExercise({ id: 'panca', primary: ['petto'], secondary: ['tricipiti'] });
const pullup = anExercise({ id: 'traz', measure: 'added_weight_reps' });
const pushup = anExercise({ id: 'pieg', measure: 'bodyweight_reps' });
const hold = anExercise({ id: 'planche', measure: 'hold_seconds' });
const wo = (at: number, exerciseId: string, sets: WorkoutSet[], bodyweightKg: number | null = 80) =>
  aWorkout({ startedAt: at, bodyweightKg, exercises: [aWorkoutExercise(exerciseId, sets)] });

describe('andamento di un esercizio', () => {
  test('dal più vecchio, con massimale stimato, miglior serie e volume', () => {
    const top = aSet({ weightKg: 100, reps: 5, rpe: 8 });
    const points = exerciseHistory([wo(20, 'panca', [aSet({ weightKg: 90, reps: 5, rpe: 8 }), top]), wo(10, 'panca', [aSet({ weightKg: 80, reps: 5 })])], bench);
    expect(points.map((p) => p.at)).toEqual([10, 20]);
    expect(points[1]!.e1rm).toBeCloseTo(123.333, 2);
    expect(points[1]!.best).toBe(top);
    expect(points[1]!.volume).toBe(950);
  });
  test('riscaldamento e serie non confermate non contano', () => {
    const sets = [aSet({ kind: 'warmup', weightKg: 200, reps: 1 }), aSet({ weightKg: 300, reps: 1, completedAt: null })];
    expect(exerciseHistory([wo(1, 'panca', sets)], bench)).toEqual([]);
    expect(recordsFor([wo(1, 'panca', sets)], bench)).toEqual({ e1rm: null, maxWeight: null, maxReps: null, maxSeconds: null });
  });
  test('con la zavorra il volume include il peso corporeo e il massimale è la sola zavorra', () => {
    const [p] = exerciseHistory([wo(1, 'traz', [aSet({ weightKg: 20, reps: 5, rpe: 10 })])], pullup);
    expect(p!.e1rm).toBeCloseTo(36.667, 2);
    expect(p!.volume).toBe(500);
  });
  test('a corpo libero conta le ripetizioni, nelle tenute i secondi', () => {
    const reps = exerciseHistory([wo(1, 'pieg', [aSet({ reps: 20 }), aSet({ reps: 25 })])], pushup)[0]!;
    expect([reps.volume, reps.best.reps]).toEqual([45, 25]);
    const secs = exerciseHistory([wo(1, 'planche', [aSet({ seconds: 12 }), aSet({ seconds: 8 })])], hold)[0]!;
    expect([secs.volume, secs.best.seconds]).toEqual([20, 12]);
  });
});

describe('record', () => {
  test('il massimo reale richiede almeno una ripetizione', () => {
    const ws = [wo(1, 'panca', [aSet({ weightKg: 120, reps: 0 }), aSet({ weightKg: 110, reps: 1 }), aSet({ weightKg: 60, reps: 20 })])];
    expect(recordsFor(ws, bench)).toMatchObject({ maxWeight: 110, maxReps: null });
  });
  test('correggere un errore di battitura corregge i record', () => {
    const wrong = wo(1, 'panca', [aSet({ id: 'x', weightKg: 200, reps: 5 })]);
    const fixed = { ...wrong, exercises: [aWorkoutExercise('panca', [aSet({ weightKg: 100, reps: 5 })])] };
    expect(recordsFor([wrong], bench).maxWeight).toBe(200);
    expect(recordsFor([fixed], bench).maxWeight).toBe(100);
  });
  test('segnala la serie che supera i precedenti, una sola per tipo', () => {
    const before = [wo(1, 'panca', [aSet({ weightKg: 100, reps: 5 })])];
    const now = wo(2, 'panca', [aSet({ id: 'a', weightKg: 102.5, reps: 5 }), aSet({ id: 'b', weightKg: 105, reps: 5 })]);
    expect(newRecords(before, now, bench)).toEqual([{ setId: 'b', kind: 'e1rm' }, { setId: 'b', kind: 'maxWeight' }]);
  });
  test('un pareggio non è un record', () => {
    const w = (at: number) => wo(at, 'panca', [aSet({ weightKg: 100, reps: 5 })]);
    expect(newRecords([w(1)], w(2), bench)).toEqual([]);
  });
  test('il primo allenamento non genera record', () => {
    expect(newRecords([], wo(1, 'panca', [aSet({ weightKg: 100, reps: 5 })]), bench)).toEqual([]);
  });
  test('vale anche per ripetizioni e secondi', () => {
    expect(newRecords([wo(1, 'pieg', [aSet({ reps: 20 })])], wo(2, 'pieg', [aSet({ id: 'r', reps: 21 })]), pushup)).toEqual([{ setId: 'r', kind: 'maxReps' }]);
    expect(newRecords([wo(1, 'planche', [aSet({ seconds: 8 })])], wo(2, 'planche', [aSet({ id: 's', seconds: 9 })]), hold)).toEqual([{ setId: 's', kind: 'maxSeconds' }]);
  });
});

test('serie settimanali: 1 per i muscoli principali, 0,5 per i secondari', () => {
  const day = (d: number) => new Date(2026, 0, d, 12).getTime(); // lunedì 5 gennaio
  const three = [aSet({ weightKg: 1, reps: 1 }), aSet({ weightKg: 1, reps: 1 }), aSet({ weightKg: 1, reps: 1 }), aSet({ kind: 'warmup' })];
  const r = weeklyMuscleSets([wo(day(5), 'panca', three), wo(day(4), 'panca', three)], [bench], '2026-01-05');
  expect(r).toMatchObject({ petto: 3, tricipiti: 1.5, dorso: 0 });
});
