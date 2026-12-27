import { readFileSync } from 'node:fs';
import { afterEach, expect, test, vi } from 'vitest';
import { OffError, productByBarcode, searchProducts } from './openFoodFacts';

const fixture = (name: string) => JSON.parse(readFileSync(`src/platform/fixtures/${name}.json`, 'utf8'));
const reply = (body: unknown, status = 200) => {
  const fetch = vi.fn(async (_url: string, _init?: RequestInit) => new Response(JSON.stringify(body), { status }));
  vi.stubGlobal('fetch', fetch);
  return fetch;
};
const product = (p: object) => ({ status: 1, product: { code: '8076800195057', product_name: 'Prova', nutriments: {}, ...p } });
const kind = (p: Promise<unknown>) => p.then(() => 'riuscito', (e: unknown) => (e instanceof OffError ? e.kind : String(e)));
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

test('legge un prodotto vero', async () => {
  const fetch = reply(fixture('product'));
  const { draft, missing, inconsistent } = await productByBarcode('8076800195057');
  expect(fetch.mock.calls[0]![0]).toContain('https://world.openfoodfacts.org/api/v2/product/8076800195057?');
  expect(draft).toMatchObject({ id: 'off:8076800195057', brand: 'Barilla', source: 'off', barcode: '8076800195057', per100: { kcal: 359, carbs: 71, fat: 2 } });
  expect(missing).toEqual([]);
  expect(inconsistent).toBe(false);
});

test('cerca: marche pulite, senza calorie in fondo', async () => {
  const fetch = reply(fixture('search'));
  const found = await searchProducts('petto di pollo');
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(fetch.mock.calls[0]![0]).toContain('q=petto+di+pollo');
  expect(found.length).toBeGreaterThan(3);
  expect(found.some((r) => r.draft.brand?.includes('xx:'))).toBe(false);
  const complete = found.map((r) => !r.missing.includes('kcal'));
  expect(complete.lastIndexOf(true)).toBeLessThan(complete.includes(false) ? complete.indexOf(false) : complete.length);
});

test('un valore assente resta sconosciuto, mai zero', async () => {
  reply(product({ nutriments: { 'energy-kcal_100g': 100, proteins_100g: 20 } }));
  const { draft, missing } = await productByBarcode('8076800195057');
  expect(draft.per100).toEqual({ kcal: 100, protein: 20, carbs: null, fat: null, fiber: null });
  expect(missing).toEqual(['carbs', 'fat']);
});

test('ricava le calorie dai kJ e accetta numeri scritti come testo', async () => {
  reply(product({ nutriments: { 'energy-kj_100g': '418.4', proteins_100g: '10', carbohydrates_100g: '12.5', fat_100g: 1 } }));
  const { draft } = await productByBarcode('8076800195057');
  expect(draft.per100.kcal).toBeCloseTo(100);
  expect(draft.per100.carbs).toBe(12.5);
});

test('scarta valori impossibili e segnala quelli incoerenti', async () => {
  reply(product({ nutriments: { 'energy-kcal_100g': 5000, proteins_100g: -3, carbohydrates_100g: 140, fat_100g: 1 } }));
  expect((await productByBarcode('8076800195057')).missing).toEqual(['kcal', 'protein', 'carbs']);
  reply(product({ nutriments: { 'energy-kcal_100g': 40, proteins_100g: 20, carbohydrates_100g: 50, fat_100g: 10 } }));
  expect((await productByBarcode('8076800195057')).inconsistent).toBe(true);
});

test('nome italiano e porzioni', async () => {
  reply(product({ product_name: 'Yogurt nature', product_name_it: 'Yogurt bianco', serving_quantity: '125', quantity: '500 g' }));
  const { draft } = await productByBarcode('8076800195057');
  expect(draft.name).toBe('Yogurt bianco');
  expect(draft.portions).toEqual([{ name: '1 porzione', grams: 125 }, { name: '1 confezione', grams: 500 }]);
  reply(product({ product_name: '', quantity: '4 x 125 g' }));
  const other = (await productByBarcode('8076800195057')).draft;
  expect(other).toMatchObject({ name: 'Prodotto senza nome', portions: [] });
});

test('errori riconoscibili', async () => {
  reply({ status: 0 }, 404);
  expect(await kind(productByBarcode('2099999999994'))).toBe('assente');
  reply({}, 429);
  expect(await kind(searchProducts('x'))).toBe('occupato');
  reply({}, 503);
  expect(await kind(searchProducts('x'))).toBe('occupato');
  reply({}, 500);
  expect(await kind(searchProducts('x'))).toBe('guasto');
  vi.stubGlobal('fetch', async () => new Response('<html>'));
  expect(await kind(searchProducts('x'))).toBe('guasto');
  vi.stubGlobal('fetch', async () => { throw new TypeError('Failed to fetch'); });
  expect(await kind(searchProducts('x'))).toBe('offline');
});

test('dopo dieci secondi rinuncia', async () => {
  vi.useFakeTimers();
  vi.stubGlobal('fetch', (_: string, init: RequestInit) => new Promise((_ok, no) => {
    init.signal!.addEventListener('abort', () => no(new DOMException('', 'AbortError')));
  }));
  const result = kind(searchProducts('x'));
  await vi.advanceTimersByTimeAsync(10_000);
  expect(await result).toBe('lento');
});
