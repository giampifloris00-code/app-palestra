import { useState } from 'react';
import { archivedExercises, removeExercise, saveExercise, selectableExercises } from '../../db/repositories';
import { MUSCLES } from '../../domain/history';
import { DISCIPLINE_LABELS, fold, MEASURE_LABELS, muscleLabel } from '../../domain/labels';
import type { Discipline, Exercise, Measure, Muscle } from '../../domain/types';
import { NumberField } from '../../ui/NumberField';
import { ConfirmSheet } from '../../ui/Sheet';

const blank = (name: string): Exercise => ({
  id: crypto.randomUUID(), name, disciplines: ['accessori'], measure: 'weight_reps', primary: [], secondary: [],
  restSeconds: null, incrementKg: 2.5, custom: true, archived: false,
});
const toggle = <T,>(items: T[], x: T) => (items.includes(x) ? items.filter((i) => i !== x) : [...items, x]);

function Checks<T extends string>(p: { legend: string; options: T[]; label(x: T): string; value: T[]; onToggle(x: T): void }) {
  return (
    <fieldset>
      <legend>{p.legend}</legend>
      <div className="chips">
        {p.options.map((x) => (
          <label key={x} className="chip">
            <input type="checkbox" checked={p.value.includes(x)} onChange={() => p.onToggle(x)} />{p.label(x)}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function ExerciseEditor(p: { exercise?: Exercise; initialName?: string; onSaved(id: string): void; onCancel(): void; onRemoved?(): void }) {
  const [e, setE] = useState<Exercise>(() => p.exercise ?? blank(p.initialName ?? ''));
  const [error, setError] = useState('');
  const [removing, setRemoving] = useState(false);
  const set = (patch: Partial<Exercise>) => setE((x) => ({ ...x, ...patch }));

  const save = async () => {
    const name = e.name.trim();
    if (!name) return setError('Scrivi il nome dell’esercizio.');
    if (e.primary.length === 0) return setError('Scegli almeno un muscolo principale.');
    if ((await selectableExercises()).some((x) => x.id !== e.id && fold(x.name) === fold(name)))
      return setError('Esiste già un esercizio con questo nome.');
    if ((await archivedExercises()).some((x) => x.id !== e.id && fold(x.name) === fold(name)))
      return setError('Hai eliminato un esercizio con questo nome: cercalo nell’elenco e ripristinalo.');
    await saveExercise({ ...e, name });
    p.onSaved(e.id);
  };

  return (
    <div className="stack">
      {e.custom && (
        <>
          <label className="field">Nome
            <input className="text" value={e.name} onChange={(x) => set({ name: x.target.value })} />
          </label>
          {!p.exercise && (
            <label className="field">Come si misura
              <select value={e.measure} onChange={(x) => set({ measure: x.target.value as Measure })}>
                {Object.entries(MEASURE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </label>
          )}
          <Checks<Discipline> legend="Discipline" options={Object.keys(DISCIPLINE_LABELS) as Discipline[]}
            label={(d) => DISCIPLINE_LABELS[d]} value={e.disciplines}
            onToggle={(d) => set({ disciplines: toggle(e.disciplines, d) })} />
          <Checks<Muscle> legend="Muscoli principali" options={MUSCLES} label={muscleLabel} value={e.primary}
            onToggle={(m) => set({ primary: toggle(e.primary, m), secondary: e.secondary.filter((x) => x !== m) })} />
          <Checks<Muscle> legend="Muscoli secondari" options={MUSCLES} label={muscleLabel} value={e.secondary}
            onToggle={(m) => set({ secondary: toggle(e.secondary, m), primary: e.primary.filter((x) => x !== m) })} />
        </>
      )}
      <div className="grid2">
        <NumberField label="Recupero" unit="s" integer max={3600} value={e.restSeconds} placeholder="auto"
          onChange={(v) => set({ restSeconds: v })} />
        {(e.measure === 'weight_reps' || e.measure === 'added_weight_reps') && (
          <NumberField label="Incremento" unit="kg" required min={0.25} max={50} value={e.incrementKg}
            onChange={(v) => v !== null && set({ incrementKg: v })} />
        )}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="row">
        <button type="button" className="btn" onClick={p.onCancel}>Annulla</button>
        <button type="button" className="btn primary" onClick={() => void save()}>Salva esercizio</button>
      </div>
      {p.exercise && (
        <button type="button" className="btn text-danger" onClick={() => setRemoving(true)}>Elimina esercizio</button>
      )}
      {removing && (
        <ConfirmSheet title="Eliminare l’esercizio?" danger confirm="Elimina"
          text="Non comparirà più nella scelta. Gli allenamenti già registrati restano."
          onClose={() => setRemoving(false)}
          onConfirm={() => void removeExercise(e.id).then(() => p.onRemoved?.())} />
      )}
    </div>
  );
}
