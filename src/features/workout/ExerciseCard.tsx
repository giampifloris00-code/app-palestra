import { useMemo, useRef, useState } from 'react';
import { newRecords, type RecordKind } from '../../domain/history';
import { KIND_LABELS } from '../../domain/labels';
import { asWorkouts } from '../../domain/maxes';
import { formatKg } from '../../domain/numbers';
import { warmupSets } from '../../domain/plates';
import { suggestNextWeight } from '../../domain/progression';
import { restDuration } from '../../domain/rest';
import {
  addSet, addWarmup, confirmSet, mapSet, matchPrevious, previousSets, removeSet, removeWorkoutExercise, unconfirmSet, updateSet,
} from '../../domain/session';
import type { Exercise, Max, SetKind, Settings, Target, Workout, WorkoutExercise, WorkoutSet } from '../../domain/types';
import { ConfirmSheet, Sheet } from '../../ui/Sheet';
import { useActiveWorkout } from './ActiveWorkout';
import { PlateSheet } from './PlateSheet';
import { SetRow, setName } from './SetRow';

export const RECORD_LABELS: Record<RecordKind, string> = {
  e1rm: 'massimale stimato', maxWeight: 'peso', maxReps: 'ripetizioni', maxSeconds: 'secondi',
};

const missingData = (s: WorkoutSet, e: Exercise): string | null => {
  if (e.measure === 'hold_seconds') return s.seconds ? null : 'Inserisci i secondi';
  if (e.measure === 'weight_reps') return s.reps && s.weightKg !== null ? null : 'Inserisci peso e ripetizioni';
  return s.reps ? null : 'Inserisci le ripetizioni';
};

const targetText = (t: Target, e: Exercise) =>
  `${t.sets} × ${t.min === t.max ? t.min : `${t.min}–${t.max}`}${e.measure === 'hold_seconds' ? ' s' : ''}${t.rpe !== null ? ` @${formatKg(t.rpe)}` : ''}`;

const DOUBLE_TAP_MS = 600;

export function ExerciseCard(p: {
  row: WorkoutExercise; exercise: Exercise; workout: Workout; history: Workout[]; maxes: Max[]; settings: Settings;
  /** Chiede il peso corporeo, poi richiama la funzione. */
  onNeedBodyweight(then: () => void): void;
}) {
  const { row, exercise, workout, history, maxes, settings } = p;
  const { update } = useActiveWorkout();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [options, setOptions] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const [plates, setPlates] = useState(false);
  const [removing, setRemoving] = useState(false);
  const lastTap = useRef<{ id: string; at: number }>({ id: '', at: 0 });

  const previous = useMemo(() => previousSets(history, exercise.id), [history, exercise.id]);
  const records = useMemo(() => newRecords([...history, ...asWorkouts(maxes.filter((m) => m.at < workout.startedAt))], workout, exercise), [history, maxes, workout, exercise]);
  const suggestion = row.target && suggestNextWeight(row.target, previous, exercise.measure, exercise.incrementKg);
  const work = row.sets.filter((s) => s.kind !== 'warmup');
  const main = work.filter((s) => s.kind !== 'backoff');
  const untouched = work.length > 0 && work.every((s) => s.completedAt === null);
  const showSuggestion = !!suggestion && untouched && main.some((s) => s.weightKg !== suggestion);
  const nextWeight = (work.find((s) => s.completedAt === null) ?? work.at(-1))?.weightKg ?? null;
  const barbell = exercise.measure === 'weight_reps';
  const warmup = barbell && nextWeight !== null ? warmupSets(nextWeight, settings.barKg) : [];

  const toggle = (s: WorkoutSet) => {
    const now = Date.now();
    const double = lastTap.current.id === s.id && now - lastTap.current.at < DOUBLE_TAP_MS;
    lastTap.current = { id: s.id, at: now };
    if (double) return;
    if (s.completedAt !== null) return update((w) => unconfirmSet(w, s.id));
    const error = missingData(s, exercise);
    setErrors((x) => ({ ...x, [s.id]: error ?? '' }));
    if (error) return;
    const confirm = () => update((w) => confirmSet(w, s.id, restDuration(row.target, exercise, settings), Date.now()));
    if (exercise.measure === 'added_weight_reps' && workout.bodyweightKg === null) p.onNeedBodyweight(confirm);
    else confirm();
  };

  const accept = () => update((w) => main.reduce((acc, s) =>
    mapSet(acc, s.id, (x) => ({ ...x, weightKg: suggestion, reps: row.target!.min })), w));

  const recordText = (id: string) => {
    const kinds = records.filter((r) => r.setId === id).map((r) => RECORD_LABELS[r.kind]);
    return kinds.length > 0 ? `Nuovo record: ${kinds.join(' e ')}` : undefined;
  };
  const selected = row.sets.find((s) => s.id === options);

  return (
    <section className="card exercise" aria-label={exercise.name}>
      <header className="card-head">
        <i className="disc" data-discipline={exercise.disciplines[0]} aria-hidden="true" />
        <h2>{exercise.name}{row.target?.superset && <span className="tag">{row.target.superset}</span>}</h2>
        <button type="button" className="icon-btn" aria-label={`Altro: ${exercise.name}`} onClick={() => setMore(true)}>⋯</button>
      </header>
      {row.target && (
        <p className="muted small">Obiettivo {targetText(row.target, exercise)}{row.target.note && ` · ${row.target.note}`}</p>
      )}
      {row.note && <p className="muted small">{row.note}</p>}
      {showSuggestion && (
        <div className="suggestion">
          <p>L’ultima volta hai completato l’obiettivo.</p>
          <button type="button" className="btn small-btn" onClick={accept}>Usa {formatKg(suggestion)} kg</button>
        </div>
      )}
      <div className="sets">
        <div className="set set-head" aria-hidden="true">
          <span>Serie</span><span>Ultima</span>
          <span>{barbell ? 'kg' : exercise.measure === 'bodyweight_reps' ? '' : '+ kg'}</span>
          <span>{exercise.measure === 'hold_seconds' ? 's' : 'rip.'}</span><span>RPE</span><span />
        </div>
        {row.sets.map((s, i) => (
          <SetRow key={s.id} set={s} name={setName(row.sets, i)} measure={exercise.measure}
            previous={matchPrevious(previous, row.sets, i)} error={errors[s.id]} record={recordText(s.id)}
            onChange={(patch) => { setErrors((x) => ({ ...x, [s.id]: '' })); update((w) => updateSet(w, s.id, patch)); }}
            onConfirm={() => toggle(s)} onOptions={() => setOptions(s.id)} />
        ))}
      </div>
      <div className="row">
        <button type="button" className="btn small-btn" onClick={() => update((w) => addSet(w, row.id))}>Aggiungi serie</button>
        {barbell && <button type="button" className="btn small-btn" onClick={() => setPlates(true)}>Dischi</button>}
      </div>

      {plates && <PlateSheet weightKg={nextWeight} settings={settings} onClose={() => setPlates(false)} />}
      {selected && (
        <Sheet title={`Serie ${setName(row.sets, row.sets.indexOf(selected))}`} onClose={() => setOptions(null)}>
          <fieldset>
            <legend>Tipo di serie</legend>
            <div className="chips">
              {(Object.keys(KIND_LABELS) as SetKind[]).map((k) => (
                <label key={k} className="chip">
                  <input type="radio" name="tipo" checked={selected.kind === k} onChange={() => update((w) => updateSet(w, selected.id, { kind: k }))} />
                  {KIND_LABELS[k]}
                </label>
              ))}
            </div>
          </fieldset>
          {exercise.measure === 'added_weight_reps' && (
            <button type="button" className="btn" disabled={!selected.weightKg}
              onClick={() => update((w) => updateSet(w, selected.id, { weightKg: -selected.weightKg! }))}>
              {(selected.weightKg ?? 0) < 0 ? 'Il peso è zavorra' : 'Il peso è assistenza (−)'}
            </button>
          )}
          <button type="button" className="btn text-danger" onClick={() => { setOptions(null); update((w) => removeSet(w, selected.id)); }}>Elimina serie</button>
        </Sheet>
      )}
      {more && (
        <Sheet title={exercise.name} onClose={() => setMore(false)}>
          <label className="field">Note di oggi
            <textarea className="text" rows={3} value={row.note} onChange={(e) => {
              const note = e.target.value;
              update((w) => ({ ...w, exercises: w.exercises.map((x) => (x.id === row.id ? { ...x, note } : x)) }));
            }} />
          </label>
          {barbell && (
            <button type="button" className="btn" disabled={warmup.length === 0}
              onClick={() => { update((w) => addWarmup(w, row.id, warmup)); setMore(false); }}>Aggiungi riscaldamento</button>
          )}
          <button type="button" className="btn text-danger" onClick={() => {
            if (row.sets.every((s) => s.completedAt === null)) return update((w) => removeWorkoutExercise(w, row.id));
            setMore(false);
            setRemoving(true);
          }}>Togli esercizio</button>
        </Sheet>
      )}
      {removing && (
        <ConfirmSheet title="Togliere l’esercizio?" danger confirm="Togli" text="Le serie che hai già confermato vanno perse."
          onClose={() => setRemoving(false)} onConfirm={() => update((w) => removeWorkoutExercise(w, row.id))} />
      )}
    </section>
  );
}
