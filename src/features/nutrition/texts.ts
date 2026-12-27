import type { MissingValue } from '../../domain/nutrition';
import { formatWhole } from '../../domain/numbers';
import type { Food } from '../../domain/types';
import { OffError, type OffErrorKind, type OffResult } from '../../platform/openFoodFacts';

const MISSING: Record<MissingValue, string> = { kcal: 'le calorie', protein: 'le proteine', carbs: 'i carboidrati', fat: 'i grassi' };

/** Perché un prodotto va controllato prima di usarlo, `null` se è a posto. */
export function problemOf(r: OffResult): string | null {
  if (r.missing.length > 0) {
    const names = r.missing.map((k) => MISSING[k]);
    return `Mancano ${names.length > 1 ? `${names.slice(0, -1).join(', ')} e ${names.at(-1)}` : names[0]}: completa i dati leggendo l’etichetta.`;
  }
  return r.inconsistent ? 'Le calorie non tornano con proteine, carboidrati e grassi: controlla l’etichetta.' : null;
}

const ERRORS: Record<OffErrorKind, string> = {
  offline: 'Nessuna connessione a Open Food Facts. Gli alimenti sul telefono funzionano lo stesso.',
  lento: 'Open Food Facts non risponde. Riprova tra poco.',
  occupato: 'Open Food Facts ha ricevuto troppe richieste. Riprova tra un minuto.',
  assente: 'Prodotto non presente in Open Food Facts.',
  guasto: 'Open Food Facts ha un problema. Riprova più tardi.',
};
export const offMessage = (e: unknown) => ERRORS[e instanceof OffError ? e.kind : 'guasto'];

export const foodDetail = (f: Pick<Food, 'brand' | 'per100' | 'recipe'>) =>
  [f.brand, f.recipe && 'ricetta', `${formatWhole(f.per100.kcal)} kcal per 100 g`].filter(Boolean).join(' · ');
