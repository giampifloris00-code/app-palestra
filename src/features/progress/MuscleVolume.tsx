import { useState } from 'react';
import { weekStart } from '../../domain/dates';
import { MUSCLES, weeklyMuscleSets } from '../../domain/history';
import { muscleLabel } from '../../domain/labels';
import { formatKg } from '../../domain/numbers';
import type { ProgressData } from './useProgressData';

export function MuscleVolume({ data }: { data: ProgressData }) {
  const [back, setBack] = useState(0);
  const d = new Date();
  // Mezzogiorno: spostarsi di 7 giorni non sbaglia settimana al cambio d'ora.
  const day = new Date(d.getFullYear(), d.getMonth(), d.getDate() - back * 7, 12);
  const week = weekStart(day.getTime());
  const sets = weeklyMuscleSets(data.workouts, data.exercises, week);
  const top = Math.max(...MUSCLES.map((m) => sets[m]));
  const label = new Date(`${week}T12:00`).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' });
  return (
    <>
      <div className="pager">
        <button type="button" className="icon-btn" aria-label="Settimana precedente" onClick={() => setBack(back + 1)}>‹</button>
        <h2>{back === 0 ? 'Questa settimana' : `Settimana del ${label}`}</h2>
        <button type="button" className="icon-btn" aria-label="Settimana successiva" disabled={back === 0} onClick={() => setBack(back - 1)}>›</button>
      </div>
      {top === 0 ? <p className="empty">Nessuna serie in questa settimana.</p> : (
        <section className="card" aria-label="Serie per muscolo">
          <ul className="bars">
            {MUSCLES.map((m) => (
              <li key={m}>
                <span>{muscleLabel(m)}</span>
                <span className="bar"><i style={{ width: `${(sets[m] / top) * 100}%` }} /></span>
                <b>{formatKg(sets[m])}</b>
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className="muted small">Serie di lavoro: 1 per i muscoli principali dell’esercizio, mezza per i secondari.</p>
    </>
  );
}
