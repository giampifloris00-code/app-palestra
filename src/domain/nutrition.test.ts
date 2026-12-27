import { describe, expect, test } from 'vitest';
import { forGrams, isInconsistent, recipePer100, sum } from './nutrition';
import type { Nutrients } from './types';

const pasta: Nutrients = { kcal: 359, protein: 13, carbs: 71, fat: 2, fiber: 3 };
const passata: Nutrients = { kcal: 30, protein: 1.5, carbs: 4.5, fat: 0.2, fiber: null };

test('i valori per la quantità scelta', () => {
  const n = forGrams(pasta, 80);
  expect(n.kcal).toBeCloseTo(287.2);
  expect(n.carbs).toBeCloseTo(56.8);
  expect(forGrams(passata, 80).fiber).toBeNull();
});

test('una fibra sconosciuta non vale zero: il totale è parziale', () => {
  expect(sum([forGrams(pasta, 100), forGrams(passata, 100)])).toMatchObject({ fiber: 3, fiberPartial: true });
  expect(sum([pasta]).fiberPartial).toBe(false);
  expect(sum([])).toEqual({ kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, fiberPartial: false });
});

describe('valori incoerenti', () => {
  test('calorie lontane da quelle dei macro', () => {
    expect(isInconsistent(pasta)).toBe(false);
    expect(isInconsistent({ ...pasta, kcal: 150 })).toBe(true);
    expect(isInconsistent({ ...pasta, kcal: 1502 })).toBe(true); // kJ scritti come kcal
  });
  test('nei cibi quasi senza calorie lo scarto è piccolo e non conta', () => {
    expect(isInconsistent({ kcal: 15, protein: 1, carbs: 1.5, fat: 0.1, fiber: 1.5 })).toBe(false);
  });
  test('tiene conto delle fibre', () => {
    expect(isInconsistent({ kcal: 216, protein: 16, carbs: 6, fat: 4, fiber: 44 })).toBe(false);
  });
});

describe('ricetta', () => {
  const items = [
    { foodId: 'a', name: 'Pasta', grams: 100, per100: pasta },
    { foodId: 'b', name: 'Passata', grams: 100, per100: passata },
  ];
  test('usa il peso da cotta', () => {
    expect(recipePer100({ items, cookedGrams: 250 }).kcal).toBeCloseTo(155.6);
  });
  test('senza peso da cotta usa la somma degli ingredienti', () => {
    expect(recipePer100({ items, cookedGrams: null }).kcal).toBeCloseTo(194.5);
  });
  test('una fibra sconosciuta rende sconosciuta quella della ricetta', () => {
    expect(recipePer100({ items, cookedGrams: null }).fiber).toBeNull();
  });
  test('vuota non divide per zero', () => {
    expect(recipePer100({ items: [], cookedGrams: null }).kcal).toBe(0);
  });
});
