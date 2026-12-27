import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { BASE_FOODS } from '../../data/foods';
import { ownFoods } from '../../db/repositories';
import type { SearchableFood } from '../../domain/diary';

export const UNNAMED = 'Ricetta senza nome';

export interface Foods {
  all: SearchableFood[];
  byId: Map<string, SearchableFood>;
}

/** Alimenti che si possono scegliere: quelli di base, i propri e i prodotti già usati. */
export function useFoods(): Foods | undefined {
  const own = useLiveQuery(ownFoods);
  return useMemo(() => {
    if (!own) return undefined;
    // Una ricetta ancora vuota avrebbe zero calorie.
    const usable = own.filter((f) => f.recipe === null || f.recipe.items.length > 0).map((f) => (f.name.trim() ? f : { ...f, name: UNNAMED }));
    const all = [...usable, ...BASE_FOODS];
    return { all, byId: new Map(all.map((f) => [f.id, f])) };
  }, [own]);
}
