import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { archivedExercises, restoreExercise, selectableExercises } from '../../db/repositories';
import { DISCIPLINE_LABELS, fold } from '../../domain/labels';
import type { Discipline } from '../../domain/types';
import { ExerciseEditor } from './ExerciseEditor';

const FILTERS = ['tutti', ...Object.keys(DISCIPLINE_LABELS)] as ('tutti' | Discipline)[];

export function ExercisePicker({ onPick }: { onPick(id: string): void }) {
  const exercises = useLiveQuery(selectableExercises);
  const archived = useLiveQuery(archivedExercises);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'tutti' | Discipline>('tutti');
  const [creating, setCreating] = useState(false);
  if (!exercises || !archived) return null;

  const words = fold(query).split(/\s+/);
  const found = exercises.filter((e) =>
    (filter === 'tutti' || e.disciplines.includes(filter)) && words.every((w) => fold(e.name).includes(w)));
  const deleted = query.trim() ? archived.filter((e) => words.every((w) => fold(e.name).includes(w))) : [];
  // Ricrearlo con lo stesso nome spezzerebbe lo storico: si offre di ripristinarlo.
  const exact = [...exercises, ...deleted].some((e) => fold(e.name) === fold(query));

  if (creating)
    return <ExerciseEditor initialName={query.trim()} onSaved={onPick} onCancel={() => setCreating(false)} />;

  return (
    <div className="stack">
      <input className="search" type="search" aria-label="Cerca esercizio" placeholder="Cerca esercizio"
        value={query} onChange={(e) => setQuery(e.target.value)} />
      <div className="chips scroll" role="radiogroup" aria-label="Disciplina">
        {FILTERS.map((f) => (
          <label key={f} className="chip">
            <input type="radio" name="disciplina" checked={filter === f} onChange={() => setFilter(f)} />
            {f === 'tutti' ? 'Tutti' : DISCIPLINE_LABELS[f]}
          </label>
        ))}
      </div>
      <ul className="list">
        {found.map((e) => (
          <li key={e.id}>
            <button type="button" className="list-item" aria-label={e.name} onClick={() => onPick(e.id)}>
              <i className="disc" data-discipline={e.disciplines[0]} aria-hidden="true" />
              <span>{e.name}<small>{e.primary.join(', ')}</small></span>
            </button>
          </li>
        ))}
      </ul>
      {found.length === 0 && <p className="empty">Nessun esercizio trovato.</p>}
      {deleted.map((e) => (
        <button key={e.id} type="button" className="btn" onClick={() => void restoreExercise(e.id).then(() => onPick(e.id))}>
          Ripristina “{e.name}”
        </button>
      ))}
      {!exact && (
        <button type="button" className="btn" onClick={() => setCreating(true)}>
          {query.trim() ? `Crea “${query.trim()}”` : 'Crea un esercizio'}
        </button>
      )}
    </div>
  );
}
