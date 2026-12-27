import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db } from '../../db/db';
import { deleteTemplate, saveTemplate } from '../../db/repositories';
import { formatKg } from '../../domain/numbers';
import type { Exercise, TemplateExercise } from '../../domain/types';
import { NumberField } from '../../ui/NumberField';
import { go } from '../../ui/route';
import { ConfirmSheet, Sheet } from '../../ui/Sheet';
import { useDocument } from '../../ui/useDocument';
import { useActiveWorkout } from './ActiveWorkout';
import { ExercisePicker } from './ExercisePicker';

export const RPE_VALUES = [5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10];

const newRow = (exercise: Exercise): TemplateExercise => ({
  id: crypto.randomUUID(), exerciseId: exercise.id, sets: 3,
  ...(exercise.measure === 'hold_seconds' ? { min: 10, max: 20 } : { min: 5, max: 8 }),
  rpe: null, restSeconds: null, superset: null, note: '',
});

function Row(p: {
  row: TemplateExercise; exercise: Exercise | undefined; first: boolean; last: boolean;
  onChange(patch: Partial<TemplateExercise>): void; onMove(by: -1 | 1): void; onRemove(): void;
}) {
  const { row, onChange } = p;
  const name = p.exercise?.name ?? row.exerciseId;
  const unit = p.exercise?.measure === 'hold_seconds' ? 's' : 'rip.';
  return (
    <section className="card" aria-label={name}>
      <header className="card-head">
        <i className="disc" data-discipline={p.exercise?.disciplines[0]} aria-hidden="true" />
        <h3>{name}</h3>
        <button type="button" className="icon-btn" aria-label="Sposta su" disabled={p.first} onClick={() => p.onMove(-1)}>↑</button>
        <button type="button" className="icon-btn" aria-label="Sposta giù" disabled={p.last} onClick={() => p.onMove(1)}>↓</button>
        <button type="button" className="icon-btn" aria-label="Togli" onClick={p.onRemove}>✕</button>
      </header>
      <div className="grid3">
        <NumberField label="Serie" integer required min={1} max={20} value={row.sets} onChange={(v) => onChange({ sets: v! })} />
        <NumberField label="Minimo" unit={unit} integer required min={1} max={600} value={row.min} onChange={(v) => onChange({ min: v! })} />
        <NumberField label="Massimo" unit={unit} integer required min={1} max={600} value={row.max} onChange={(v) => onChange({ max: v! })} />
      </div>
      {row.min > row.max && <p className="error">Il minimo supera il massimo.</p>}
      <div className="grid3">
        <label className="field">RPE obiettivo
          <select value={row.rpe ?? ''} onChange={(e) => onChange({ rpe: e.target.value ? Number(e.target.value) : null })}>
            <option value="">–</option>
            {RPE_VALUES.map((r) => <option key={r} value={r}>{formatKg(r)}</option>)}
          </select>
        </label>
        <NumberField label="Recupero" unit="s" integer max={3600} placeholder="auto" value={row.restSeconds}
          onChange={(v) => onChange({ restSeconds: v })} />
        <label className="field">Superserie
          <select value={row.superset ?? ''} onChange={(e) => onChange({ superset: e.target.value || null })}>
            <option value="">–</option>
            {['A', 'B', 'C', 'D'].map((g) => <option key={g}>{g}</option>)}
          </select>
        </label>
      </div>
      <label className="field">Note
        <input className="text" value={row.note} onChange={(e) => onChange({ note: e.target.value })} />
      </label>
    </section>
  );
}

export function TemplateEditor({ id }: { id: string }) {
  const [template, update] = useDocument(id, () => db.templates.get(id), saveTemplate);
  const exercises = useLiveQuery(() => db.exercises.toArray());
  const [picking, setPicking] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const active = useActiveWorkout();
  if (template === undefined || !exercises) return <main className="screen" />;
  if (template === null)
    return <main className="screen"><h1>Scheda non trovata</h1><a className="btn" href="#/allenamento">Torna alle schede</a></main>;

  const byId = new Map(exercises.map((e) => [e.id, e]));
  const setRows = (fn: (rows: TemplateExercise[]) => TemplateExercise[]) =>
    update((t) => ({ ...t, exercises: fn(t.exercises), updatedAt: Date.now() }));
  const move = (i: number, by: -1 | 1) => setRows((rows) => {
    const next = [...rows];
    [next[i], next[i + by]] = [next[i + by]!, next[i]!];
    return next;
  });

  return (
    <main className="screen">
      <header className="screen-head"><a className="back" href="#/allenamento">Schede</a></header>
      <label className="field">Nome della scheda
        <input className="text title-input" value={template.name} onFocus={(e) => e.target.select()}
          onChange={(e) => update((t) => ({ ...t, name: e.target.value, updatedAt: Date.now() }))} />
      </label>
      {template.exercises.map((row, i) => (
        <Row key={row.id} row={row} exercise={byId.get(row.exerciseId)} first={i === 0} last={i === template.exercises.length - 1}
          onChange={(patch) => setRows((rows) => rows.map((r) => (r.id === row.id ? { ...r, ...patch } : r)))}
          onMove={(by) => move(i, by)} onRemove={() => setRows((rows) => rows.filter((r) => r.id !== row.id))} />
      ))}
      <button type="button" className="btn" onClick={() => setPicking(true)}>Aggiungi esercizio</button>
      {template.exercises.length > 0 && active.workout === null && (
        <button type="button" className="btn primary" onClick={() => void active.start(template).then(() => go('/sessione'))}>Inizia allenamento</button>
      )}
      <button type="button" className="btn text-danger" onClick={() => setDeleting(true)}>Elimina scheda</button>
      {picking && (
        <Sheet title="Aggiungi esercizio" onClose={() => setPicking(false)}>
          <ExercisePicker onPick={(exerciseId) => void db.exercises.get(exerciseId).then((e) => {
            if (e) setRows((rows) => [...rows, newRow(e)]);
            setPicking(false);
          })} />
        </Sheet>
      )}
      {deleting && (
        <ConfirmSheet title="Eliminare la scheda?" danger confirm="Elimina"
          text="Gli allenamenti già registrati con questa scheda restano nello storico."
          onClose={() => setDeleting(false)}
          onConfirm={() => void deleteTemplate(id).then(() => go('/allenamento'))} />
      )}
    </main>
  );
}
