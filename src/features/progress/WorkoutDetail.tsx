import { useMemo, useState } from 'react';
import { db } from '../../db/db';
import { deleteWorkout, saveWorkout } from '../../db/repositories';
import { workoutKcal } from '../../domain/energy';
import { newRecords } from '../../domain/history';
import { capitalize } from '../../domain/labels';
import { formatKg } from '../../domain/numbers';
import { removeSet, updateSet } from '../../domain/session';
import type { Workout } from '../../domain/types';
import { NumberField } from '../../ui/NumberField';
import { go } from '../../ui/route';
import { guardSave } from '../../ui/saveError';
import { ConfirmSheet } from '../../ui/Sheet';
import { useDocument } from '../../ui/useDocument';
import { tens } from '../nutrition/GoalScreen';
import { RECORD_LABELS } from '../workout/ExerciseCard';
import { setName } from '../workout/SetRow';
import { RPE_VALUES } from '../workout/TemplateEditor';
import { useProgressData } from './useProgressData';

export function WorkoutDetail({ id }: { id: string }) {
  const [workout, update] = useDocument<Workout>(id, () => db.workouts.get(id), saveWorkout);
  const data = useProgressData();
  const [deleting, setDeleting] = useState(false);
  const [removing, setRemoving] = useState<{ id: string; name: string } | null>(null);
  const before = useMemo(() => (workout && data ? data.workouts.filter((w) => w.startedAt < workout.startedAt) : []), [workout, data]);

  if (workout === undefined || !data) return <main className="screen" />;
  if (workout === null)
    return <main className="screen"><h1>Allenamento non trovato</h1><a className="btn" href="#/progressi/storico">Torna allo storico</a></main>;

  const date = new Date(workout.startedAt).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const minutes = workout.endedAt === null ? null : Math.round((workout.endedAt - workout.startedAt) / 60_000);

  const kcal = minutes && workout.bodyweightKg ? workoutKcal(workout.bodyweightKg, minutes) : null;

  return (
    <main className="screen">
      <header className="screen-head"><a className="back" href="#/progressi/storico">Storico</a></header>
      <div>
        <h1>{workout.name}</h1>
        <p className="muted">{capitalize(date)}{minutes !== null && ` · ${minutes} min`}</p>
        {kcal !== null && <p className="muted small">Circa {tens(kcal)} kcal, già comprese nel consumo.</p>}
      </div>
      <NumberField label="Peso corporeo" unit="kg" min={20} max={400} value={workout.bodyweightKg}
        onChange={(bodyweightKg) => update((w) => ({ ...w, bodyweightKg }))} />
      {workout.exercises.map((row) => {
        const exercise = data.exercises.find((e) => e.id === row.exerciseId);
        if (!exercise) return null;
        const records = newRecords(before, workout, exercise);
        const hold = exercise.measure === 'hold_seconds';
        return (
          <section key={row.id} className="card exercise" aria-label={exercise.name}>
            <header className="card-head">
              <i className="disc" data-discipline={exercise.disciplines[0]} aria-hidden="true" />
              <h2><a href={`#/progressi/esercizio/${exercise.id}`}>{exercise.name}</a></h2>
            </header>
            {row.note && <p className="muted small">{row.note}</p>}
            <div className="sets">
              <div className="set edit set-head" aria-hidden="true">
                <span>Serie</span><span>{exercise.measure === 'weight_reps' ? 'kg' : exercise.measure === 'bodyweight_reps' ? '' : '+ kg'}</span>
                <span>{hold ? 's' : 'rip.'}</span><span>RPE</span><span />
              </div>
              {row.sets.map((s, i) => {
                const name = setName(row.sets, i);
                const kinds = records.filter((r) => r.setId === s.id).map((r) => RECORD_LABELS[r.kind]);
                return (
                  <div key={s.id} className="set edit" data-kind={s.kind}>
                    <span className="set-name">{name}</span>
                    {exercise.measure === 'bodyweight_reps' ? <span /> : (
                      <NumberField hideLabel label={`Peso serie ${name}`} allowNegative={exercise.measure === 'added_weight_reps'}
                        min={exercise.measure === 'added_weight_reps' ? -200 : 0} max={1000} value={s.weightKg}
                        required={exercise.measure === 'weight_reps'} onChange={(weightKg) => update((w) => updateSet(w, s.id, { weightKg }))} />
                    )}
                    <NumberField hideLabel label={`${hold ? 'Secondi' : 'Ripetizioni'} serie ${name}`} integer required min={1} max={hold ? 3600 : 999}
                      value={hold ? s.seconds : s.reps} onChange={(v) => update((w) => updateSet(w, s.id, hold ? { seconds: v } : { reps: v }))} />
                    <select aria-label={`RPE serie ${name}`} value={s.rpe ?? ''}
                      onChange={(e) => update((w) => updateSet(w, s.id, { rpe: e.target.value ? Number(e.target.value) : null }))}>
                      <option value="">–</option>
                      {RPE_VALUES.map((r) => <option key={r} value={r}>{formatKg(r)}</option>)}
                    </select>
                    <button type="button" className="icon-btn" aria-label={`Elimina serie ${name}`} onClick={() => setRemoving({ id: s.id, name })}>✕</button>
                    {(kinds.length > 0 || s.restTakenSeconds !== null) && (
                      <p className="set-note muted">
                        {kinds.length > 0 && <span className="record">Record: {kinds.join(' e ')} </span>}
                        {s.restTakenSeconds !== null && `Recupero ${Math.floor(s.restTakenSeconds / 60)}:${String(s.restTakenSeconds % 60).padStart(2, '0')}`}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
      <p className="muted small">Le correzioni si salvano da sole e aggiornano record e grafici.</p>
      <button type="button" className="btn text-danger" onClick={() => setDeleting(true)}>Elimina allenamento</button>
      {removing && (
        <ConfirmSheet title={`Eliminare la serie ${removing.name}?`} danger confirm="Elimina" text="Non si può recuperare."
          onClose={() => setRemoving(null)}
          onConfirm={() => { update((w) => removeSet(w, removing.id)); setRemoving(null); }} />
      )}
      {deleting && (
        <ConfirmSheet title="Eliminare l’allenamento?" danger confirm="Elimina" text="Le sue serie spariscono anche da record e grafici."
          onClose={() => setDeleting(false)}
          onConfirm={() => guardSave(id, () => deleteWorkout(id).then(() => go('/progressi/storico')))} />
      )}
    </main>
  );
}
