import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import { saveTemplate } from '../../db/repositories';
import { go } from '../../ui/route';
import { useActiveWorkout } from './ActiveWorkout';

export function TemplatesScreen() {
  const { workout } = useActiveWorkout();
  const data = useLiveQuery(async () => {
    const names = new Map((await db.exercises.toArray()).map((e) => [e.id, e.name]));
    const templates = await db.templates.toArray();
    return templates.sort((a, b) => a.name.localeCompare(b.name, 'it'))
      .map((t) => ({ ...t, summary: t.exercises.map((e) => names.get(e.exerciseId)).join(', ') }));
  });

  const create = async () => {
    const id = crypto.randomUUID();
    await saveTemplate({ id, name: 'Nuova scheda', exercises: [], updatedAt: Date.now() });
    go(`/scheda/${id}`);
  };

  return (
    <main className="screen">
      <header className="screen-head">
        <h1>Allenamento</h1>
        <a className="btn small-btn" href="#/esercizi">Esercizi</a>
      </header>
      {workout && <button type="button" className="btn primary" onClick={() => go('/sessione')}>Riprendi allenamento</button>}
      {data?.length === 0 && (
        <p className="empty">Scegli una scheda pronta per la tua disciplina, o creane una con gli esercizi, le serie e i recuperi che usi di solito.</p>
      )}
      <ul className="list">
        {data?.map((t) => (
          <li key={t.id}>
            <a className="list-item" href={`#/scheda/${t.id}`}>
              <span>{t.name}<small>{t.summary || 'Nessun esercizio'}</small></span>
              <b className="chevron" aria-hidden="true">›</b>
            </a>
          </li>
        ))}
      </ul>
      <button type="button" className="btn primary" onClick={() => void create()}>Nuova scheda</button>
      <a className="btn" href="#/programmi">Schede pronte</a>
    </main>
  );
}
