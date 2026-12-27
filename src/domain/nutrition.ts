import type { Food, FoodDraft, Nutrients, Recipe } from './types';

export function forGrams(per100: Nutrients, grams: number): Nutrients {
  const x = (n: number) => (n * grams) / 100;
  return {
    kcal: x(per100.kcal), protein: x(per100.protein), carbs: x(per100.carbs), fat: x(per100.fat),
    fiber: per100.fiber === null ? null : x(per100.fiber),
  };
}

export type Total = Omit<Nutrients, 'fiber'> & {
  fiber: number;
  /** Qualche alimento non dichiara le fibre: il totale vero è almeno questo. */
  fiberPartial: boolean;
};

export function sum(list: Nutrients[]): Total {
  const add = (pick: (n: Nutrients) => number) => list.reduce((total, n) => total + pick(n), 0);
  return {
    kcal: add((n) => n.kcal), protein: add((n) => n.protein), carbs: add((n) => n.carbs), fat: add((n) => n.fat),
    fiber: add((n) => n.fiber ?? 0), fiberPartial: list.some((n) => n.fiber === null),
  };
}

export function kcalFromMacros(n: Pick<Nutrients, 'protein' | 'carbs' | 'fat' | 'fiber'>): number {
  return n.protein * 4 + n.carbs * 4 + n.fat * 9 + (n.fiber ?? 0) * 2;
}

/** Calorie dichiarate lontane da quelle dei macro: di solito un errore di chi ha inserito i dati. */
export function isInconsistent(n: Nutrients): boolean {
  const expected = kcalFromMacros(n);
  const gap = Math.abs(n.kcal - expected);
  return gap > 20 && gap > expected * 0.2;
}

export function recipePer100({ items, cookedGrams }: Recipe): Nutrients {
  const total = sum(items.map((i) => forGrams(i.per100, i.grams)));
  const grams = cookedGrams ?? items.reduce((t, i) => t + i.grams, 0);
  const x = (n: number) => (grams > 0 ? (n * 100) / grams : 0);
  return {
    kcal: x(total.kcal), protein: x(total.protein), carbs: x(total.carbs), fat: x(total.fat),
    fiber: total.fiberPartial ? null : x(total.fiber),
  };
}

const REQUIRED = ['kcal', 'protein', 'carbs', 'fat'] as const;
export type MissingValue = (typeof REQUIRED)[number];

export const missingValues = (draft: FoodDraft): MissingValue[] => REQUIRED.filter((k) => draft.per100[k] === null);

/** `null` finché manca un valore necessario. */
export function toFood(draft: FoodDraft): Food | null {
  return missingValues(draft).length > 0 ? null : (draft as Food);
}
