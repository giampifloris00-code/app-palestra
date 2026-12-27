import { describe, expect, test } from 'vitest';
import { dayKey, weekStart } from './dates';
import { dots } from './dots';
import { formatEstimate, formatKg, parseDecimal } from './numbers';
import { effectiveReps, estimateAddedMax, estimateOneRepMax, loadKg } from './strength';
import type { WorkoutSet } from './types';

const set = (p: Partial<WorkoutSet>): WorkoutSet => ({
  id: 's', kind: 'normal', weightKg: null, reps: null, seconds: null, rpe: null,
  completedAt: 1, restTakenSeconds: null, ...p,
});

describe('numeri', () => {
  test('la virgola della tastiera italiana vale come il punto', () => {
    expect(parseDecimal('92,5')).toBe(92.5);
    expect(parseDecimal('92.5')).toBe(92.5);
    expect(parseDecimal(' 100 ')).toBe(100);
    expect(parseDecimal('92,')).toBe(92);
    expect(parseDecimal('-20')).toBe(-20);
  });
  test.each(['', 'abc', '1,2,3', '1.000,5', '-', ','])('rifiuta %j', (t) => {
    expect(parseDecimal(t)).toBeNull();
  });
  test('scrive i kg all’italiana', () => {
    expect(formatKg(92.5)).toBe('92,5');
    expect(formatKg(100)).toBe('100');
    expect(formatKg(36.66666)).toBe('36,7');
    expect(formatKg(1.25)).toBe('1,25');
  });
});

test('le stime hanno un solo decimale: di più fingerebbe precisione', () => {
  expect(formatEstimate(175.75)).toBe('175,8');
  expect(formatEstimate(120)).toBe('120');
});

describe('massimale stimato', () => {
  test('le ripetizioni effettive includono quelle in riserva', () => {
    expect(effectiveReps(5, 8)).toBe(7);
    expect(effectiveReps(5, null)).toBe(5);
  });
  test('usa Epley', () => {
    expect(estimateOneRepMax(100, 5, 8)).toBeCloseTo(123.333, 2);
    expect(estimateOneRepMax(100, 12, 10)).toBeCloseTo(140, 5);
  });
  test('una singola a RPE 10 vale il carico stesso', () => {
    expect(estimateOneRepMax(140, 1, 10)).toBe(140);
  });
  test('non stima oltre 12 ripetizioni effettive né senza ripetizioni', () => {
    expect(estimateOneRepMax(100, 12, 9)).toBeNull();
    expect(estimateOneRepMax(100, 0, null)).toBeNull();
    expect(estimateOneRepMax(0, 5, null)).toBeNull();
  });
  test('per la zavorra conta anche il peso corporeo', () => {
    expect(estimateAddedMax(20, 80, 5, 10)).toBeCloseTo(36.667, 2);
    expect(estimateAddedMax(20, 80, 1, 10)).toBe(20);
  });
});

test('carico spostato secondo il tipo di esercizio', () => {
  expect(loadKg(set({ weightKg: 100 }), 'weight_reps', null)).toBe(100);
  expect(loadKg(set({ weightKg: 20 }), 'added_weight_reps', 80)).toBe(100);
  expect(loadKg(set({ weightKg: -20 }), 'added_weight_reps', 80)).toBe(60);
  expect(loadKg(set({ weightKg: null }), 'added_weight_reps', 80)).toBe(80);
  expect(loadKg(set({ weightKg: 20 }), 'added_weight_reps', null)).toBeNull();
  expect(loadKg(set({}), 'bodyweight_reps', 80)).toBe(80);
  expect(loadKg(set({ seconds: 10 }), 'hold_seconds', 80)).toBeNull();
});

test('DOTS coincide con i valori di riferimento', () => {
  expect(dots('M', 80, 500)).toBeCloseTo(344.773, 2);
  expect(dots('M', 100, 700)).toBeCloseTo(430.861, 2);
  expect(dots('F', 60, 350)).toBeCloseTo(387.991, 2);
  expect(dots('M', 250, 900)).toBeCloseTo(dots('M', 210, 900), 5);
});

test('giorni e settimane in ora locale, da lunedì', () => {
  expect(dayKey(new Date(2026, 0, 5, 23, 59).getTime())).toBe('2026-01-05');
  expect(weekStart(new Date(2026, 11, 27, 23, 30).getTime())).toBe('2026-12-21');
  expect(weekStart(new Date(2026, 11, 28, 0, 5).getTime())).toBe('2026-12-28');
  // Settimana del cambio d'ora
  expect(weekStart(new Date(2026, 2, 29, 12).getTime())).toBe('2026-03-23');
});
