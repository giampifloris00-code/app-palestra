import { expect, test } from 'vitest';
import { aFood, anEntry } from '../test-utils';
import { frequentFoods, searchFoods } from './diary';

test('frequenti: prima i più usati, poi i più recenti, con l’ultima quantità', () => {
  const list = [
    anEntry({ foodId: 'uova', name: 'Uova', date: '2026-01-01', grams: 100, createdAt: 1 }),
    anEntry({ foodId: 'riso', name: 'Riso', date: '2026-01-02', grams: 80, createdAt: 2 }),
    anEntry({ foodId: 'riso', name: 'Riso', date: '2026-01-03', grams: 90, createdAt: 3 }),
    anEntry({ foodId: 'pane', name: 'Pane', date: '2026-01-04', grams: 50, createdAt: 4 }),
    anEntry({ foodId: 'vecchio', date: '2025-10-01', createdAt: 0 }),
    anEntry({ foodId: null, name: 'Aggiunta rapida', grams: null }),
  ];
  expect(frequentFoods(list, '2026-01-05')).toEqual([
    { foodId: 'riso', name: 'Riso', grams: 90 }, { foodId: 'pane', name: 'Pane', grams: 50 }, { foodId: 'uova', name: 'Uova', grams: 100 },
  ]);
});

test('la ricerca ignora accenti e ordine delle parole, e usa sinonimi e marca', () => {
  const foods = [
    aFood({ name: 'Petto di pollo, crudo' }), aFood({ name: 'Caffè' }), aFood({ name: 'Crema spalmabile alle nocciole', synonyms: ['nutella'] }),
    aFood({ name: 'Spaghetti n.5', brand: 'Barilla' }),
  ];
  const names = (text: string) => searchFoods(foods, text).map((f) => f.name);
  expect(names('pollo petto')).toEqual(['Petto di pollo, crudo']);
  expect(names('caffe')).toEqual(['Caffè']);
  expect(names('nutel')).toEqual(['Crema spalmabile alle nocciole']);
  expect(names('barilla spag')).toEqual(['Spaghetti n.5']);
  expect(names('petto di manzo')).toEqual([]);
  expect(names('  ')).toEqual([]);
});

test('prima chi inizia con il testo, poi chi ha una parola che inizia così', () => {
  const foods = ['Biscotti al latte', 'Semi di lattuga', 'Latte intero', 'Cioccolatte', 'Latte'].map((name) => aFood({ name }));
  expect(searchFoods(foods, 'latt').map((f) => f.name)).toEqual(['Latte', 'Latte intero', 'Semi di lattuga', 'Biscotti al latte', 'Cioccolatte']);
});

test('l’apostrofo curvo dell’iPhone vale come quello dritto', () => {
  const foods = [aFood({ name: 'Olio extravergine d\'oliva' })];
  for (const text of ['olio d’oliva', 'olio d\'oliva', 'olio dʼoliva']) expect(searchFoods(foods, text)).toHaveLength(1);
});
