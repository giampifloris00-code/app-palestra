import { addDays } from './dates';
import { fold } from './labels';
import type { DiaryEntry, Food, Meal } from './types';

export const MEALS: Meal[] = ['colazione', 'pranzo', 'cena', 'spuntini'];
/** Sotto queste calorie una giornata "completa" è di solito una dimenticanza. */
export const LOW_DAY_KCAL = 800;
export const FREQUENT_DAYS = 60;

export interface FrequentFood {
  foodId: string;
  name: string;
  grams: number;
}

export function frequentFoods(entries: DiaryEntry[], today: string): FrequentFood[] {
  const from = addDays(today, -FREQUENT_DAYS);
  const seen = new Map<string, FrequentFood & { times: number; last: number }>();
  for (const e of [...entries].sort((a, b) => a.createdAt - b.createdAt)) {
    if (e.foodId === null || e.grams === null || e.date < from) continue;
    seen.set(e.foodId, { foodId: e.foodId, name: e.name, grams: e.grams, times: (seen.get(e.foodId)?.times ?? 0) + 1, last: e.createdAt });
  }
  return [...seen.values()].sort((a, b) => b.times - a.times || b.last - a.last).map(({ foodId, name, grams }) => ({ foodId, name, grams }));
}

export type SearchableFood = Food & { synonyms?: string[] };

function rank(names: string[], text: string): number {
  if (names.some((n) => n === text)) return 0;
  if (names.some((n) => n.startsWith(text))) return 1;
  return names.some((n) => n.includes(` ${text}`)) ? 2 : 3;
}

export function searchFoods(foods: SearchableFood[], query: string): SearchableFood[] {
  const text = fold(query).replace(/\s+/g, ' ');
  if (text === '') return [];
  const words = text.split(' ');
  return foods
    .map((food) => ({ food, names: [food.name, ...(food.synonyms ?? [])].map(fold), brand: fold(food.brand ?? '') }))
    .filter(({ names, brand }) => {
      const all = [...names, brand].join(' ');
      return words.every((w) => all.includes(w));
    })
    .map(({ food, names }) => ({ food, score: rank(names, text) }))
    .sort((a, b) => a.score - b.score || a.food.name.length - b.food.name.length || a.food.name.localeCompare(b.food.name, 'it'))
    .map((x) => x.food);
}
