import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { archivedFoods, ownFoods, removeMeal, restoreFood, saveFood, savedMeals } from '../../db/repositories';
import { searchFoods } from '../../domain/diary';
import { sum } from '../../domain/nutrition';
import { formatWhole } from '../../domain/numbers';
import type { Food, FoodDraft, SavedMeal } from '../../domain/types';
import { go } from '../../ui/route';
import { guardSave, trySave } from '../../ui/saveError';
import { ConfirmSheet, Sheet } from '../../ui/Sheet';
import { blankFood, FoodEditor, ownCopy } from './FoodEditor';
import { emptyRecipe } from './RecipeEditor';
import { foodDetail } from './texts';
import { UNNAMED, useFoods } from './useFoods';

export function FoodsScreen() {
  const foods = useFoods();
  const data = useLiveQuery(async () => ({ own: await ownFoods(), archived: await archivedFoods(), meals: await savedMeals() }));
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<{ draft: FoodDraft; canRemove: boolean } | null>(null);
  const [removing, setRemoving] = useState<SavedMeal | null>(null);
  if (!foods || !data) return <main className="screen" />;

  const shown = query.trim() ? searchFoods(foods.all, query).slice(0, 40) : [...data.own].sort((a, b) => a.name.localeCompare(b.name, 'it'));
  const openFood = (f: Food) =>
    f.recipe ? go(`/ricetta/${f.id}`) : setEditing({ draft: ownCopy(f), canRemove: f.source !== 'base' });
  const newRecipe = async () => {
    const r = emptyRecipe();
    if (await trySave(r.id, () => saveFood(r))) go(`/ricetta/${r.id}`);
  };
  const close = () => setEditing(null);

  return (
    <main className="screen">
      <header className="screen-head"><a className="back" href="#/nutrizione">Diario</a></header>
      <h1>Alimenti e ricette</h1>
      <div className="grid2">
        <button type="button" className="btn" onClick={() => setEditing({ draft: blankFood(''), canRemove: false })}>Crea un alimento</button>
        <button type="button" className="btn" onClick={() => void newRecipe()}>Crea una ricetta</button>
      </div>
      <input className="search" type="search" aria-label="Cerca un alimento" placeholder="Cerca un alimento"
        value={query} onChange={(e) => setQuery(e.target.value)} />
      {shown.length > 0 ? (
        <ul className="list">
          {shown.map((f) => (
            <li key={f.id}>
              <button type="button" className="list-item" onClick={() => openFood(f)}>
                <span>{f.name || UNNAMED}<small>{foodDetail(f)}</small></span><b className="chevron" aria-hidden="true">›</b>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty">{query.trim() ? 'Nessun alimento con questo nome.' : 'Ancora nessun alimento tuo: qui compaiono quelli che crei e i prodotti che usi.'}</p>
      )}
      {data.meals.length > 0 && (
        <section className="stack" aria-label="Pasti salvati">
          <h2>Pasti salvati</h2>
          <ul className="list">
            {data.meals.map((m) => (
              <li key={m.id} className="list-item">
                <span>{m.name}<small>{formatWhole(sum(m.items.map((x) => x.nutrients)).kcal)} kcal · {m.items.map((x) => x.name).join(', ')}</small></span>
                <button type="button" className="icon-btn" aria-label={`Elimina pasto ${m.name}`} onClick={() => setRemoving(m)}>✕</button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {data.archived.length > 0 && (
        <details>
          <summary className="link">Eliminati ({data.archived.length})</summary>
          <ul className="list">
            {data.archived.map((f) => (
              <li key={f.id} className="list-item">
                <span>{f.name || UNNAMED}<small>{foodDetail(f)}</small></span>
                <button type="button" className="btn small-btn" aria-label={`Ripristina ${f.name}`} onClick={() => guardSave(f.id, () => restoreFood(f.id))}>Ripristina</button>
              </li>
            ))}
          </ul>
        </details>
      )}
      {editing && (
        <Sheet title={editing.canRemove ? 'Modifica alimento' : 'Nuovo alimento'} onClose={close}>
          <FoodEditor draft={editing.draft} canRemove={editing.canRemove} onSaved={close} onCancel={close} onRemoved={close} />
        </Sheet>
      )}
      {removing && (
        <ConfirmSheet title={`Eliminare “${removing.name}”?`} danger confirm="Elimina" text="Gli alimenti già nel diario restano."
          onClose={() => setRemoving(null)} onConfirm={() => { guardSave(removing.id, () => removeMeal(removing.id)); setRemoving(null); }} />
      )}
    </main>
  );
}
