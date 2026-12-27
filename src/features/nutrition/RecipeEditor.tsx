import { useEffect, useRef, useState } from 'react';
import { db } from '../../db/db';
import { deleteFood, removeFood, saveFood } from '../../db/repositories';
import { fold } from '../../domain/labels';
import { forGrams, recipePer100 } from '../../domain/nutrition';
import { formatKg, formatWhole } from '../../domain/numbers';
import type { Food, Recipe, RecipeItem } from '../../domain/types';
import { NumberField } from '../../ui/NumberField';
import { go } from '../../ui/route';
import { guardSave } from '../../ui/saveError';
import { ConfirmSheet, Sheet } from '../../ui/Sheet';
import { useDocument } from '../../ui/useDocument';
import { FoodPicker } from './FoodPicker';
import { FoodSheet } from './FoodSheet';
import { useFoods } from './useFoods';

export const emptyRecipe = (): Food => ({
  id: crypto.randomUUID(), name: '', brand: null, source: 'proprio', barcode: null, portions: [], archived: false, updatedAt: Date.now(),
  per100: { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 }, recipe: { items: [], cookedGrams: null },
});

const rawGrams = (r: Recipe) => r.items.reduce((t, i) => t + i.grams, 0);
const weightOf = (r: Recipe) => r.cookedGrams ?? rawGrams(r);
/** Il numero di porzioni non si salva: si ricava dal peso di una. */
const servingsOf = (f: Food) => (f.portions[0] ? Math.round(weightOf(f.recipe!) / f.portions[0].grams) : null);

function withRecipe(f: Food, recipe: Recipe, servings = servingsOf(f)): Food {
  const weight = weightOf(recipe);
  return {
    ...f, recipe, per100: recipePer100(recipe), updatedAt: Date.now(),
    portions: servings && weight > 0 ? [{ name: '1 porzione', grams: weight / servings }] : [],
  };
}

export function RecipeEditor({ id }: { id: string }) {
  const [food, update] = useDocument<Food>(id, () => db.foods.get(id), saveFood);
  const foods = useFoods();
  const [adding, setAdding] = useState(false);
  const [picked, setPicked] = useState<{ food: Food; grams?: number } | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);

  const latest = useRef(food);
  latest.current = food;
  // Aperta per sbaglio e lasciata vuota: non deve restare nell'elenco.
  useEffect(() => () => {
    const f = latest.current;
    if (f && !f.name.trim() && f.recipe?.items.length === 0) guardSave(id, () => deleteFood(id));
  }, [id]);

  if (food === undefined || !foods) return <main className="screen" />;
  if (food === null || !food.recipe)
    return <main className="screen"><h1>Ricetta non trovata</h1><a className="btn" href="#/alimenti">Torna agli alimenti</a></main>;

  const { items, cookedGrams } = food.recipe;
  const setItems = (fn: (items: RecipeItem[]) => RecipeItem[]) => update((f) => withRecipe(f, { ...f.recipe!, items: fn(f.recipe!.items) }));
  const duplicate = food.name.trim() !== '' && foods.all.some((f) => f.id !== id && fold(f.name) === fold(food.name));
  const item = open === null ? undefined : items[open];

  return (
    <main className="screen">
      <header className="screen-head"><a className="back" href="#/alimenti">Alimenti</a></header>
      <label className="field">Nome della ricetta
        <input className="text title-input" value={food.name} onChange={(e) => update((f) => ({ ...f, name: e.target.value, updatedAt: Date.now() }))} />
      </label>
      {duplicate && <p className="error" role="alert">Esiste già un alimento con questo nome: nella ricerca li confonderesti.</p>}
      {items.length > 0 && (
        <>
          <p className="macros"><strong>{formatWhole(food.per100.kcal)} kcal per 100 g</strong>
            <span>Proteine {formatKg(food.per100.protein)} g</span><span>Carb. {formatKg(food.per100.carbs)} g</span><span>Grassi {formatKg(food.per100.fat)} g</span>
          </p>
          <ul className="list" aria-label="Ingredienti">
            {items.map((x, i) => (
              <li key={i}>
                <button type="button" className="list-item entry" onClick={() => setOpen(i)}>
                  <span>{x.name} <small>{formatKg(x.grams)} g</small></span><b>{formatWhole(forGrams(x.per100, x.grams).kcal)}</b>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <button type="button" className="btn" onClick={() => setAdding(true)}>Aggiungi ingrediente</button>
      {items.length > 0 && (
        <>
          <div className="grid2">
            <NumberField label="Peso da cotta" unit="g" min={1} max={50_000} value={cookedGrams} placeholder={formatKg(rawGrams(food.recipe))}
              onChange={(v) => update((f) => withRecipe(f, { ...f.recipe!, cookedGrams: v }))} />
            <NumberField label="Porzioni" integer min={1} max={100} value={servingsOf(food)} onChange={(v) => update((f) => withRecipe(f, f.recipe!, v))} />
          </div>
          <p className="muted small">Pesa il piatto finito: cuocendo l’acqua cambia, e con essa le calorie per 100 g. Se lo lasci vuoto vale la somma degli ingredienti.</p>
        </>
      )}
      <button type="button" className="btn text-danger" onClick={() => setDeleting(true)}>Elimina ricetta</button>
      {adding && (
        <Sheet title="Aggiungi ingrediente" onClose={() => setAdding(false)}>
          <FoodPicker exclude={id} onPick={(f, grams) => setPicked({ food: f, grams })} />
        </Sheet>
      )}
      {picked && (
        <FoodSheet food={picked.food} grams={picked.grams} saveLabel="Aggiungi alla ricetta" onClose={() => setPicked(null)}
          onSave={(grams) => {
            const { id: foodId, name, per100 } = picked.food;
            setItems((list) => [...list, { foodId, name, grams, per100 }]);
            setPicked(null);
            setAdding(false);
          }} />
      )}
      {item && (
        <FoodSheet food={{ name: item.name, brand: null, source: 'proprio', per100: item.per100, portions: foods.byId.get(item.foodId)?.portions ?? [] }}
          grams={item.grams} onClose={() => setOpen(null)}
          onRemove={() => { setItems((list) => list.filter((_, i) => i !== open)); setOpen(null); }}
          onSave={(grams) => { setItems((list) => list.map((x, i) => (i === open ? { ...x, grams } : x))); setOpen(null); }} />
      )}
      {deleting && (
        <ConfirmSheet title="Eliminare la ricetta?" danger confirm="Elimina" text="Non comparirà più nella ricerca. Le voci già nel diario restano."
          onClose={() => setDeleting(false)} onConfirm={() => guardSave(id, () => removeFood(id).then(() => go('/alimenti')))} />
      )}
    </main>
  );
}
