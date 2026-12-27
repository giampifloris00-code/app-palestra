// Genera src/data/foods.ts dagli archivi USDA FoodData Central (pubblico dominio, CC0).
// Uso: scaricare ed estrarre in usda/ il file JSON "SR Legacy" di aprile 2018 da
// https://fdc.nal.usda.gov/download-datasets, poi `npm run foods`.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const dir = new URL('../usda/', import.meta.url);
const foods = new Map();
for (const file of readdirSync(dir).filter((f) => f.endsWith('.json'))) {
  const data = JSON.parse(readFileSync(new URL(file, dir), 'utf8'));
  for (const f of Object.values(data).flat()) foods.set(f.fdcId, f);
}
const round = (n) => Math.round(n * 10) / 10;
const slug = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const map = JSON.parse(readFileSync(new URL('foods-map.json', import.meta.url), 'utf8'));
const rows = map.map(({ fdcId, name, synonyms, portions }) => {
  const food = foods.get(fdcId);
  if (!food) throw new Error(`${name}: ${fdcId} non trovato`);
  const get = (number) => food.foodNutrients.find((n) => n.nutrient.number === number)?.amount;
  const [kcal, protein, total, fat, fiber] = ['208', '203', '205', '204', '291'].map(get);
  if ([kcal, protein, total, fat].includes(undefined)) throw new Error(`${name}: valori mancanti`);
  // USDA conta le fibre nei carboidrati, le etichette italiane no.
  const carbs = Math.max(0, total - (fiber ?? 0));
  return [slug(name), name, synonyms, portions.map((p) => [p.name, p.grams]),
    Math.round(kcal), round(protein), round(carbs), round(fat), fiber === undefined ? null : round(fiber)];
});
writeFileSync(new URL('../src/data/foods.ts', import.meta.url), `// Generato da scripts/foods.mjs: non modificare a mano.
// Valori per 100 g da USDA FoodData Central, SR Legacy (pubblico dominio, CC0). Carboidrati al netto delle fibre.
import type { Food } from '../domain/types';

export type BaseFood = Food & { synonyms: string[] };
type Row = [id: string, name: string, synonyms: string[], portions: [string, number][],
  kcal: number, protein: number, carbs: number, fat: number, fiber: number | null];

const ROWS: Row[] = [
${rows.map((r) => `  ${JSON.stringify(r)},`).join('\n')}
];

export const BASE_FOODS: BaseFood[] = ROWS.map(([id, name, synonyms, portions, kcal, protein, carbs, fat, fiber]) => ({
  id: \`base:\${id}\`, name, synonyms, brand: null, source: 'base', barcode: null, per100: { kcal, protein, carbs, fat, fiber },
  portions: portions.map(([label, grams]) => ({ name: label, grams })), recipe: null, archived: false, updatedAt: 0,
}));
`);
console.log(`${rows.length} alimenti`);
