import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { entriesOf, saveEntries, savedMeals } from '../../db/repositories';
import { dayKey } from '../../domain/dates';
import { forGrams, sum } from '../../domain/nutrition';
import { formatWhole } from '../../domain/numbers';
import type { DiaryEntry, Food, Meal, MealItem } from '../../domain/types';
import { trySave } from '../../ui/saveError';
import { useNow } from '../../ui/useNow';
import { dayTitle } from './DiaryScreen';
import { FoodPicker } from './FoodPicker';
import { FoodSheet } from './FoodSheet';
import { QuickSheet } from './QuickSheet';

export function AddFood({ date, meal }: { date: string; meal: Meal }) {
  // L'app può riaprirsi qui il giorno dopo: si vede sempre dove finisce ciò che si aggiunge.
  const today = dayKey(useNow(60_000));
  const [picked, setPicked] = useState<{ food: Food; grams?: number } | null>(null);
  const [quick, setQuick] = useState(false);
  const [added, setAdded] = useState<{ times: number; text: string }>({ times: 0, text: '' });
  const [usedMeals, setUsedMeals] = useState<string[]>([]);
  const meals = useLiveQuery(savedMeals);
  const entries = useLiveQuery(() => entriesOf(date), [date]);
  const total = sum((entries ?? []).filter((e) => e.meal === meal).map((e) => e.nutrients));

  const add = async (items: MealItem[], name: string) => {
    const now = Date.now();
    const created: DiaryEntry[] = items.map((x, i) => ({ ...x, id: crypto.randomUUID(), date, meal, createdAt: now + i }));
    if (!(await trySave('diario', () => saveEntries(created)))) return;
    const kcal = formatWhole(sum(items.map((x) => x.nutrients)).kcal);
    setAdded((a) => ({ times: a.times + 1, text: `Aggiunto: ${name}, ${kcal} kcal` }));
  };

  return (
    <main className="screen">
      <header className="screen-head"><a className="back" href={`#/nutrizione/${date}`}>Diario</a></header>
      <div>
        <h1>Aggiungi a {meal}</h1>
        <p className="muted">{dayTitle(date, today)} · finora {formatWhole(total.kcal)} kcal</p>
      </div>
      <p className="added" role="status">{added.text}</p>
      <FoodPicker key={added.times} onPick={(food, grams) => setPicked({ food, grams })}>
        <button type="button" className="btn" onClick={() => setQuick(true)}>Aggiunta rapida</button>
        {meals && meals.length > 0 && (
          <section className="stack" aria-label="Pasti salvati">
            <h2>Pasti salvati</h2>
            <ul className="list">
              {meals.map((m) => (
                <li key={m.id}>
                  <button type="button" className="list-item" disabled={usedMeals.includes(m.id)}
                    onClick={() => { setUsedMeals((u) => [...u, m.id]); void add(m.items, m.name); }}>
                    <span>{m.name}<small>{m.items.map((x) => x.name).join(', ')}</small></span>
                    <b>{usedMeals.includes(m.id) ? '✓' : formatWhole(sum(m.items.map((x) => x.nutrients)).kcal)}</b>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </FoodPicker>
      {picked && (
        <FoodSheet food={picked.food} grams={picked.grams} saveLabel={`Aggiungi a ${meal}`} onClose={() => setPicked(null)}
          onSave={(grams) => {
            const { food } = picked;
            setPicked(null);
            void add([{ foodId: food.id, name: food.name, grams, nutrients: forGrams(food.per100, grams) }], food.name);
          }} />
      )}
      {quick && (
        <QuickSheet saveLabel={`Aggiungi a ${meal}`} onClose={() => setQuick(false)}
          onSave={(name, nutrients) => { setQuick(false); void add([{ foodId: null, name, grams: null, nutrients }], name); }} />
      )}
    </main>
  );
}
