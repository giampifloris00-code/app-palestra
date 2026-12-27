import { useState } from 'react';
import { archivedFoods, ownFoods, removeFood, saveFood } from '../../db/repositories';
import { fold } from '../../domain/labels';
import { isInconsistent, kcalFromMacros, toFood } from '../../domain/nutrition';
import { formatWhole } from '../../domain/numbers';
import type { Food, FoodDraft, Nutrients } from '../../domain/types';
import { NumberField } from '../../ui/NumberField';
import { guardSave, trySave } from '../../ui/saveError';
import { ConfirmSheet } from '../../ui/Sheet';

export const blankFood = (name: string, barcode: string | null = null): FoodDraft => ({
  id: crypto.randomUUID(), name, brand: null, source: 'proprio', barcode, portions: [], recipe: null, archived: false, updatedAt: 0,
  per100: { kcal: null, protein: null, carbs: null, fat: null, fiber: null },
});

/** Un alimento di base non si tocca: si lavora su una copia. */
export const ownCopy = (f: Food): FoodDraft =>
  f.source === 'base' ? { ...blankFood(`${f.name} (mia versione)`), per100: f.per100, portions: f.portions } : f;

export function FoodEditor(p: {
  draft: FoodDraft; reason?: string | null; canRemove?: boolean; onSaved(food: Food): void; onCancel(): void; onRemoved?(): void;
}) {
  const [f, setF] = useState(p.draft);
  const [invalid, setInvalid] = useState<Record<string, boolean>>({});
  const [error, setError] = useState('');
  const [doubtful, setDoubtful] = useState(false);
  const [removing, setRemoving] = useState(false);
  const set = (patch: Partial<FoodDraft>) => { setF((x) => ({ ...x, ...patch })); setDoubtful(false); setError(''); };
  const mark = (key: string) => (x: boolean) => setInvalid((v) => ({ ...v, [key]: x }));
  const value = (key: keyof Nutrients, label: string, max = 100) => (
    <NumberField label={label} unit={key === 'kcal' ? 'kcal' : 'g'} max={max} value={f.per100[key]} onInvalid={mark(key)}
      onChange={(v) => set({ per100: { ...f.per100, [key]: v } })} />
  );

  const save = async (anyway = false) => {
    const name = f.name.trim();
    const portions = f.portions.filter((x) => x.grams > 0).map((x) => ({ ...x, name: x.name.trim() || '1 porzione' }));
    const food = toFood({ ...f, name, brand: f.brand?.trim() || null, portions, updatedAt: Date.now() });
    if (!name) return setError('Scrivi il nome dell’alimento.');
    if (Object.values(invalid).some(Boolean)) return setError('Controlla i valori segnati in rosso.');
    if (!food) return setError('Servono calorie, proteine, carboidrati e grassi. Se un valore è zero, scrivi 0.');
    const n = food.per100;
    if (n.protein + n.carbs + n.fat + (n.fiber ?? 0) > 101) return setError('Proteine, carboidrati, grassi e fibre insieme superano 100 g.');
    const same = (x: Food) => x.id !== food.id && fold(x.name) === fold(name) && fold(x.brand ?? '') === fold(food.brand ?? '');
    if ((await ownFoods()).some(same)) return setError(`Esiste già un alimento di nome “${name}”.`);
    if ((await archivedFoods()).some(same)) return setError(`Hai eliminato un alimento di nome “${name}”: ripristinalo da Alimenti e ricette.`);
    if (!anyway && isInconsistent(n)) {
      setDoubtful(true);
      return setError(`Le calorie non tornano: con questi valori sarebbero circa ${formatWhole(kcalFromMacros(n))}. Controlla l’etichetta.`);
    }
    if (await trySave(food.id, () => saveFood(food))) p.onSaved(food);
  };

  return (
    <div className="stack">
      {p.reason && <p className="notice">{p.reason}</p>}
      <label className="field">Nome
        <input className="text" value={f.name} onChange={(e) => set({ name: e.target.value })} />
      </label>
      <label className="field">Marca (facoltativa)
        <input className="text" value={f.brand ?? ''} onChange={(e) => set({ brand: e.target.value })} />
      </label>
      {f.barcode && <p className="muted small">Codice a barre {f.barcode}</p>}
      <fieldset>
        <legend>Valori per 100 g</legend>
        {value('kcal', 'Calorie', 910)}
        <div className="grid2">
          {value('protein', 'Proteine')}{value('carbs', 'Carboidrati')}{value('fat', 'Grassi')}{value('fiber', 'Fibre')}
        </div>
        <p className="muted small">Se l’etichetta non riporta le fibre lascia vuoto.</p>
      </fieldset>
      <fieldset>
        <legend>Porzioni (facoltative)</legend>
        {f.portions.map((x, i) => {
          const change = (patch: Partial<typeof x>) => set({ portions: f.portions.map((y, j) => (j === i ? { ...y, ...patch } : y)) });
          return (
            <div key={i} className="row end">
              <label className="field">Descrizione
                <input className="text" value={x.name} onChange={(e) => change({ name: e.target.value })} />
              </label>
              <NumberField label="Peso" unit="g" min={0} max={5000} value={x.grams || null} onInvalid={mark(`porzione ${i}`)} onChange={(v) => change({ grams: v ?? 0 })} />
              <button type="button" className="icon-btn" aria-label={`Togli ${x.name}`}
                onClick={() => { mark(`porzione ${f.portions.length - 1}`)(false); set({ portions: f.portions.filter((_, j) => j !== i) }); }}>✕</button>
            </div>
          );
        })}
        <button type="button" className="link plain" onClick={() => set({ portions: [...f.portions, { name: '1 porzione', grams: 0 }] })}>Aggiungi porzione</button>
      </fieldset>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="row">
        <button type="button" className="btn" onClick={p.onCancel}>Annulla</button>
        {doubtful
          ? <button type="button" className="btn primary" onClick={() => void save(true)}>Salva comunque</button>
          : <button type="button" className="btn primary" onClick={() => void save()}>Salva alimento</button>}
      </div>
      {p.canRemove && <button type="button" className="btn text-danger" onClick={() => setRemoving(true)}>Elimina alimento</button>}
      {removing && (
        <ConfirmSheet title="Eliminare l’alimento?" danger confirm="Elimina" text="Non comparirà più nella ricerca. Le voci già nel diario restano."
          onClose={() => setRemoving(false)}
          onConfirm={() => { guardSave(f.id, () => removeFood(f.id)); p.onRemoved?.(); }} />
      )}
    </div>
  );
}
