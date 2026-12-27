import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import type { Template } from '../../domain/types';
import { go } from '../../ui/route';
import { useNow } from '../../ui/useNow';
import { useActiveWorkout } from '../workout/ActiveWorkout';

export function StartCard() {
  const { workout, start } = useActiveWorkout();
  const templates = useLiveQuery(async () =>
    (await db.templates.toArray()).filter((t) => t.exercises.length > 0).sort((a, b) => a.name.localeCompare(b.name, 'it')));
  const now = useNow(30_000);
  if (workout === undefined || !templates) return null;

  if (workout) {
    return (
      <section className="card" aria-label="Allenamento in corso">
        <div>
          <h2>{workout.name}</h2>
          <p className="muted">In corso da {Math.max(0, Math.floor((now - workout.startedAt) / 60_000))} minuti</p>
        </div>
        <button type="button" className="btn primary" onClick={() => go('/sessione')}>Riprendi allenamento</button>
      </section>
    );
  }
  const begin = (t: Template | null) => void start(t).then(() => go('/sessione'));
  return (
    <section className="card" aria-label="Inizia">
      <h2>Inizia un allenamento</h2>
      {templates.map((t) => (
        <button key={t.id} type="button" className="btn primary" aria-label={`Inizia ${t.name}`} onClick={() => begin(t)}>{t.name}</button>
      ))}
      <button type="button" className="btn" onClick={() => begin(null)}>Allenamento libero</button>
      {templates.length === 0 && <a className="link" href="#/allenamento">Crea la tua prima scheda</a>}
    </section>
  );
}
