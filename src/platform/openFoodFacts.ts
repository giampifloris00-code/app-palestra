import { isInconsistent, missingValues, toFood, type MissingValue } from '../domain/nutrition';
import type { FoodDraft } from '../domain/types';

/** Dati inseriti da volontari (licenza ODbL): possono mancare o essere sbagliati. */
export interface OffResult {
  draft: FoodDraft;
  missing: MissingValue[];
  inconsistent: boolean;
}

export type OffErrorKind = 'offline' | 'lento' | 'occupato' | 'assente' | 'guasto';

export class OffError extends Error {
  readonly kind: OffErrorKind;
  constructor(kind: OffErrorKind) {
    super(kind);
    this.kind = kind;
  }
}

const FIELDS = 'code,product_name,product_name_it,brands,quantity,serving_quantity,nutriments';
const TIMEOUT_MS = 10_000;

interface RawProduct {
  code?: string;
  product_name?: string;
  product_name_it?: string;
  brands?: string | string[] | null;
  quantity?: string;
  serving_quantity?: number | string;
  nutriments?: Record<string, unknown>;
}

async function load(url: string): Promise<Record<string, unknown>> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(url, { signal: stop.signal });
    if (response.status === 404) throw new OffError('assente');
    if (response.status === 429 || response.status === 503) throw new OffError('occupato');
    if (!response.ok) throw new OffError('guasto');
    return await response.json();
  } catch (e) {
    if (e instanceof OffError) throw e;
    if (stop.signal.aborted) throw new OffError('lento');
    throw new OffError(e instanceof TypeError ? 'offline' : 'guasto');
  } finally {
    clearTimeout(timer);
  }
}

function number(x: unknown, max: number): number | null {
  const n = typeof x === 'string' && x.trim() !== '' ? Number(x) : x;
  return typeof n === 'number' && n >= 0 && n <= max ? n : null;
}

function brandOf(brands: RawProduct['brands']): string | null {
  const first = (Array.isArray(brands) ? brands[0] : brands?.split(',')[0])?.replace(/^\w\w:/, '').trim();
  return first ? first.charAt(0).toUpperCase() + first.slice(1) : null;
}

function read(p: RawProduct, code: string): OffResult {
  const n = p.nutriments ?? {};
  const kj = number(n['energy-kj_100g'] ?? n['energy_100g'], 3800);
  const portions: { name: string; grams: number }[] = [];
  const serving = number(p.serving_quantity, 5000);
  if (serving) portions.push({ name: '1 porzione', grams: serving });
  const pack = Number(/^\s*(\d+(?:[.,]\d+)?)\s*(?:g|gr|ml)\.?\s*$/i.exec(p.quantity ?? '')?.[1]?.replace(',', '.'));
  if (pack > 0 && pack !== serving) portions.push({ name: '1 confezione', grams: pack });
  const draft: FoodDraft = {
    id: `off:${code}`, name: p.product_name_it?.trim() || p.product_name?.trim() || 'Prodotto senza nome', brand: brandOf(p.brands),
    source: 'off', barcode: code, portions, recipe: null, archived: false, updatedAt: Date.now(),
    per100: {
      kcal: number(n['energy-kcal_100g'], 910) ?? (kj === null ? null : kj / 4.184),
      protein: number(n['proteins_100g'], 100), carbs: number(n['carbohydrates_100g'], 100), fat: number(n['fat_100g'], 100),
      fiber: number(n['fiber_100g'], 100),
    },
  };
  const food = toFood(draft);
  return { draft, missing: missingValues(draft), inconsistent: food !== null && isInconsistent(food.per100) };
}

export async function productByBarcode(code: string): Promise<OffResult> {
  const data = await load(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}?${new URLSearchParams({ fields: FIELDS })}`);
  if (!data.product) throw new OffError('assente');
  return read(data.product as RawProduct, code);
}

export async function searchProducts(text: string): Promise<OffResult[]> {
  const query = new URLSearchParams({ q: text, langs: 'it', page_size: '30', fields: FIELDS });
  const data = await load(`https://search.openfoodfacts.org/search?${query}`);
  if (!Array.isArray(data.hits)) throw new OffError('guasto');
  const found = (data.hits as RawProduct[]).filter((p) => p.code).map((p) => read(p, p.code!));
  // Senza calorie servono a poco: in fondo, da completare a mano.
  const [complete, incomplete] = [found.filter((r) => !r.missing.includes('kcal')), found.filter((r) => r.missing.includes('kcal'))];
  return [...complete, ...incomplete];
}
