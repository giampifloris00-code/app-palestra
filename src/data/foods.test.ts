import { expect, test } from 'vitest';
import { fold } from '../domain/labels';
import { isInconsistent } from '../domain/nutrition';
import { BASE_FOODS } from './foods';

const find = (name: string) => BASE_FOODS.find((f) => f.name === name)!;

test('id e nomi sono unici', () => {
  expect(new Set(BASE_FOODS.map((f) => f.id)).size).toBe(BASE_FOODS.length);
  expect(new Set(BASE_FOODS.map((f) => fold(f.name))).size).toBe(BASE_FOODS.length);
  expect(BASE_FOODS.length).toBeGreaterThan(400);
});

test.each(BASE_FOODS.map((f) => [f.name, f] as const))('valori possibili: %s', (_, f) => {
  const { kcal, protein, carbs, fat, fiber } = f.per100;
  for (const n of [protein, carbs, fat, fiber ?? 0]) {
    expect(n).toBeGreaterThanOrEqual(0);
    expect(n).toBeLessThanOrEqual(100);
  }
  expect(kcal).toBeGreaterThanOrEqual(0);
  expect(kcal).toBeLessThanOrEqual(902);
  expect(protein + carbs + fat + (fiber ?? 0)).toBeLessThanOrEqual(101);
  for (const p of f.portions) expect(p.grams).toBeGreaterThan(0);
});

test('calorie e macro sono coerenti, tranne dove è normale che non lo siano', () => {
  // Alcol: le sue calorie non sono nei macro. Crusche e cacao: fibre che si digeriscono poco.
  const expected = ['Birra chiara', 'Birra light', 'Cacao amaro in polvere', 'Crusca di avena', 'Crusca di frumento',
    'Liquore dolce', 'Superalcolico 40%', 'Vino bianco', 'Vino dolce', 'Vino rosso'];
  expect(BASE_FOODS.filter((f) => isInconsistent(f.per100)).map((f) => f.name).sort()).toEqual(expected);
});

test('valori noti', () => {
  const near = (name: string, kcal: number, margin: number) =>
    expect(Math.abs(find(name).per100.kcal - kcal), name).toBeLessThanOrEqual(margin);
  near('Olio extravergine d\'oliva', 884, 20);
  near('Petto di pollo, crudo', 120, 15);
  near('Riso bianco, crudo', 360, 15);
  near('Uovo intero, crudo', 143, 10);
  near('Banana', 89, 5);
  near('Tè freddo al limone', 35, 10);
  near('Tè freddo senza zucchero', 1, 1);
  near('Pasta di semola, cruda', 365, 15);
});

test('i carboidrati sono al netto delle fibre', () => {
  // USDA: 26,4 g di carboidrati di cui 6,4 circa di fibre
  const beans = find('Lenticchie secche').per100;
  expect(beans.carbs + beans.fiber!).toBeCloseTo(63.4, 0);
  expect(beans.carbs).toBeLessThan(56);
});

test('contiene gli alimenti più comuni', () => {
  const names = BASE_FOODS.flatMap((f) => [f.name, ...f.synonyms]).map(fold);
  const common = ['pasta di semola', 'riso basmati', 'farro', 'cous cous', 'avena', 'pane bianco', 'pane integrale', 'crackers',
    'gallette di riso', 'cornetto', 'pizza margherita', 'petto di pollo', 'petto di tacchino', 'bistecca', 'macinato di manzo',
    'lonza di maiale', 'prosciutto cotto', 'salame', 'salmone', 'tonno', 'merluzzo', 'gamberi', 'uovo', 'albume', 'latte intero',
    'latte scremato', 'yogurt greco', 'parmigiano', 'ricotta', 'fiocchi di latte', 'burro', 'ceci', 'lenticchie', 'fagioli', 'piselli',
    'tofu', 'mandorle', 'noci', 'arachidi', 'burro di arachidi', 'olio extravergine', 'zucchero', 'miele', 'marmellata', 'nutella',
    'pomodori', 'lattuga', 'spinaci', 'broccoli', 'zucchine', 'melanzane', 'peperoni', 'carote', 'patate', 'patate dolci', 'avocado',
    'mela', 'banana', 'arancia', 'fragole', 'cioccolato fondente', 'whey', 'caffe', 'birra', 'vino rosso'];
  expect(common.filter((c) => !names.some((n) => n.startsWith(fold(c))))).toEqual([]);
});
