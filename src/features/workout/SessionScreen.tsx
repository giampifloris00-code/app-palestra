import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db } from '../../db/db';
import { finishedWorkouts, getSettings, saveBodyweight } from '../../db/repositories';
import { dayKey } from '../../domain/dates';
import { addExercise } from '../../domain/session';
import { NumberField } from '../../ui/NumberField';
import { go } from '../../ui/route';
import { guardSave } from '../../ui/saveError';
import { ConfirmSheet, Sheet } from '../../ui/Sheet';
import { useNow } from '../../ui/useNow';
import { useActiveWorkout } from './ActiveWorkout';
import { ExerciseCard } from './ExerciseCard';
import { ExercisePicker } from './ExercisePicker';

function BodyweightSheet({ onSave, onClose }: { onSave(kg: number): void; onClose(): void }) {
  const [kg, setKg] = useState<number | null>(null);
  return (
    <Sheet title="Quanto pesi oggi?" onClose={onClose}>
      <p className="muted">Serve per calcolare il carico totale con la zavorra.</p>
      <NumberField label="Peso corporeo" unit="kg" min={20} max={400} value={kg} onChange={setKg} />
      <button type="button" className="btn primary" disabled={kg === null} onClick={() => onSave(kg!)}>Salva e conferma</button>
    </Sheet>
  );
}

export function SessionScreen() {
  const { workout, update, finish, discard } = useActiveWorkout();
  const data = useLiveQuery(async () => ({
    history: await finishedWorkouts(), maxes: await db.maxes.toArray(), settings: await getSettings(),
    exercises: new Map((await db.exercises.toArray()).map((e) => [e.id, e])),
  }));
  const now = useNow(10_000);
  const [picking, setPicking] = useState(false);
  const [ending, setEnding] = useState(false);
  const [discarding, setDiscarding] = useState(false);
  const [notSaved, setNotSaved] = useState(false);
  const [needWeight, setNeedWeight] = useState<{ then(): void } | null>(null);

  if (workout === undefined || !data) return <main className="screen" />;
  if (workout === null)
    return (
      <main className="screen">
        <h1>Nessun allenamento in corso</h1>
        <a className="btn primary" href="#/oggi">Scegli da dove iniziare</a>
      </main>
    );

  const sets = workout.exercises.flatMap((e) => e.sets);
  const done = sets.filter((s) => s.completedAt !== null).length;
  const save = async () => {
    setNotSaved(false);
    const id = await finish();
    if (id) go(`/storico/${id}`);
    else setNotSaved(true);
  };
  const drop = () => { discard(); go('/oggi'); };
  const minutes = Math.max(0, Math.floor((now - workout.startedAt) / 60_000));

  return (
    <main className="screen session">
      <header className="screen-head">
        <div><h1>{workout.name}</h1><p className="muted small">{minutes} min · {done} di {sets.length} serie</p></div>
        <button type="button" className="btn small-btn" onClick={() => { setNotSaved(false); setEnding(true); }}>Termina</button>
      </header>
      {workout.exercises.map((row) => {
        const exercise = data.exercises.get(row.exerciseId);
        return exercise && (
          <ExerciseCard key={row.id} row={row} exercise={exercise} workout={workout} history={data.history} maxes={data.maxes} settings={data.settings}
            onNeedBodyweight={(then) => setNeedWeight({ then })} />
        );
      })}
      <button type="button" className="btn" onClick={() => setPicking(true)}>Aggiungi esercizio</button>

      {picking && (
        <Sheet title="Aggiungi esercizio" onClose={() => setPicking(false)}>
          <ExercisePicker onPick={(id) => { update((w) => addExercise(w, id, data.history)); setPicking(false); }} />
        </Sheet>
      )}
      {needWeight && (
        <BodyweightSheet onClose={() => setNeedWeight(null)} onSave={(kg) => {
          guardSave('peso', () => saveBodyweight({ date: dayKey(Date.now()), kg }));
          update((w) => ({ ...w, bodyweightKg: kg }));
          needWeight.then();
          setNeedWeight(null);
        }} />
      )}
      {ending && (
        <Sheet title="Terminare l’allenamento?" onClose={() => setEnding(false)}>
          <p>{done === 0
            ? 'Non hai confermato nessuna serie: non c’è nulla da salvare.'
            : `Salvi ${done} serie.${sets.length > done ? ` Le ${sets.length - done} non confermate vengono tolte.` : ''}`}</p>
          {notSaved && <p className="error" role="alert">L’allenamento non è stato salvato, ma è ancora aperto. Libera spazio sul telefono e riprova.</p>}
          {done > 0 && (
            <button type="button" className="btn primary" onClick={() => void save()}>Salva allenamento</button>
          )}
          <button type="button" className="btn text-danger" onClick={() => {
            if (done === 0) return drop();
            setEnding(false);
            setDiscarding(true);
          }}>Scarta allenamento</button>
        </Sheet>
      )}
      {discarding && (
        <ConfirmSheet title="Scartare l’allenamento?" danger confirm="Scarta" onClose={() => setDiscarding(false)} onConfirm={drop}
          text={`${done === 1 ? 'La serie che hai confermato va persa' : `Le ${done} serie che hai confermato vanno perse`} per sempre.`} />
      )}
    </main>
  );
}
