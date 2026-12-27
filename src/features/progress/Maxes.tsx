import { useState } from 'react';
import { removeMax, saveMax } from '../../db/repositories';
import { dayKey } from '../../domain/dates';
import { capitalize } from '../../domain/labels';
import { maxInstant } from '../../domain/maxes';
import { formatKg } from '../../domain/numbers';
import { SBD_LIFTS, STREETLIFTING_LIFTS, WINDOW_MS } from '../../domain/totals';
import type { Exercise, Max } from '../../domain/types';
import { NumberField } from '../../ui/NumberField';
import { trySave } from '../../ui/saveError';
import { Sheet } from '../../ui/Sheet';

type Key = 'weightKg' | 'reps' | 'seconds';
const FIELDS = {
  weight_reps: { key: 'weightKg', label: 'Peso', unit: 'kg', min: 1, max: 1000 },
  added_weight_reps: { key: 'weightKg', label: 'Zavorra', unit: 'kg', min: -200, max: 1000, allowNegative: true },
  bodyweight_reps: { key: 'reps', label: 'Ripetizioni', unit: 'rip.', min: 1, max: 999, integer: true },
  hold_seconds: { key: 'seconds', label: 'Secondi', unit: 's', min: 1, max: 3600, integer: true },
} as const satisfies Record<Exercise['measure'], { key: Key; label: string; unit: string; min: number; max: number; allowNegative?: boolean; integer?: boolean }>;

const long = (at: number) => capitalize(new Date(at).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }));
const valueText = (m: Max, e: Exercise) => {
  const f = FIELDS[e.measure];
  const v = m[f.key];
  return v === null ? '–' : `${e.measure === 'added_weight_reps' && v > 0 ? '+' : ''}${formatKg(v)} ${f.unit}`;
};

function MaxSheet({ entry, exercises, onClose }: { entry: Max | null; exercises: Exercise[]; onClose(): void }) {
  const [exerciseId, setExerciseId] = useState(entry?.exerciseId ?? exercises[0]!.id);
  const exercise = exercises.find((e) => e.id === exerciseId)!;
  const { key, ...field } = FIELDS[exercise.measure];
  const [now] = useState(() => Date.now());
  const today = dayKey(now);
  const [date, setDate] = useState(entry ? dayKey(entry.at) : today);
  const [value, setValue] = useState<number | null>(entry?.[key] ?? null);
  const [invalid, setInvalid] = useState(false);
  const inTotals = [...SBD_LIFTS, ...STREETLIFTING_LIFTS].includes(exerciseId);
  const at = date && date <= today ? maxInstant(date, now, entry?.at) : null;
  const write = async (what: () => Promise<unknown>) => { if (await trySave(`massimale ${entry?.id ?? 'nuovo'}`, what)) onClose(); };
  const save = () => saveMax({
    id: entry?.id ?? crypto.randomUUID(), exerciseId, at: at!, weightKg: null, reps: null, seconds: null, [key]: value,
  });
  return (
    <Sheet title={entry || exercises.length === 1 ? exercise.name : 'Inserisci un massimale'} onClose={onClose}>
      {!entry && exercises.length > 1 && (
        <label className="field">Esercizio
          <select value={exerciseId} onChange={(e) => { setExerciseId(e.target.value); setValue(null); }}>
            {exercises.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>
        </label>
      )}
      <NumberField key={exerciseId} {...field} value={value} onChange={setValue} onInvalid={setInvalid} />
      {exercise.measure === 'added_weight_reps' && <p className="muted small">Solo la zavorra, senza il peso corporeo.</p>}
      <label className="field">Giorno
        <input className="text" type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} />
      </label>
      {inTotals && at !== null && at < now - WINDOW_MS && (
        <p className="notice">È di più di 90 giorni fa: conta come peso reale, ma non nel totale stimato.</p>
      )}
      <div className="row">
        {entry && <button type="button" className="btn text-danger" onClick={() => void write(() => removeMax(entry.id))}>Elimina</button>}
        <button type="button" className="btn primary" disabled={at === null || value === null || invalid} onClick={() => void write(save)}>Salva</button>
      </div>
    </Sheet>
  );
}

/** `exercises`: quelli tra cui scegliere; con uno solo la scelta non compare. */
export function AddMax({ exercises }: { exercises: Exercise[] }) {
  const [open, setOpen] = useState(false);
  if (exercises.length === 0) return null;
  return (
    <>
      <button type="button" className="btn" onClick={() => setOpen(true)}>Inserisci un massimale</button>
      {open && <MaxSheet entry={null} exercises={exercises} onClose={() => setOpen(false)} />}
    </>
  );
}

export function MaxList({ maxes, exercise }: { maxes: Max[]; exercise: Exercise }) {
  const [editing, setEditing] = useState<Max | null>(null);
  const list = maxes.filter((m) => m.exerciseId === exercise.id).sort((a, b) => b.at - a.at);
  return (
    <section className="stack" aria-label="Massimali inseriti a mano">
      <h2>Massimali inseriti a mano</h2>
      {list.length > 0 && (
        <ul className="list">
          {list.map((m) => (
            <li key={m.id}>
              <button type="button" className="list-item entry" onClick={() => setEditing(m)}><span>{long(m.at)}</span><b>{valueText(m, exercise)}</b></button>
            </li>
          ))}
        </ul>
      )}
      <AddMax exercises={[exercise]} />
      {editing && <MaxSheet entry={editing} exercises={[exercise]} onClose={() => setEditing(null)} />}
    </section>
  );
}
