import { useState } from 'react';
import { dayKey } from '../../domain/dates';
import { capitalize } from '../../domain/labels';
import type { ProgressData } from './useProgressData';

export function HistoryCalendar({ data }: { data: ProgressData }) {
  const today = new Date();
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const move = (by: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + by, 1));
  const inMonth = data.workouts.filter((w) => {
    const d = new Date(w.startedAt);
    return d.getFullYear() === month.getFullYear() && d.getMonth() === month.getMonth();
  });
  const trained = new Map(inMonth.map((w) => [dayKey(w.startedAt), w.id]));
  const lead = (month.getDay() + 6) % 7;
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const name = (id: string) => data.exercises.find((e) => e.id === id)?.name;

  return (
    <>
      <div className="pager">
        <button type="button" className="icon-btn" aria-label="Mese precedente" onClick={() => move(-1)}>‹</button>
        <h2>{capitalize(month.toLocaleDateString('it-IT', { month: 'long', year: 'numeric' }))}</h2>
        <button type="button" className="icon-btn" aria-label="Mese successivo"
          disabled={month.getTime() >= new Date(today.getFullYear(), today.getMonth(), 1).getTime()} onClick={() => move(1)}>›</button>
      </div>
      <div className="calendar" aria-hidden="true">
        {['L', 'M', 'M', 'G', 'V', 'S', 'D'].map((d, i) => <b key={i}>{d}</b>)}
        {Array.from({ length: days }, (_, i) => {
          const key = dayKey(new Date(month.getFullYear(), month.getMonth(), i + 1).getTime());
          const id = trained.get(key);
          const props = { style: i === 0 ? { gridColumnStart: lead + 1 } : undefined, 'data-today': key === dayKey(today.getTime()) || undefined };
          return id ? <a key={key} href={`#/storico/${id}`} tabIndex={-1} {...props}>{i + 1}</a> : <span key={key} {...props}>{i + 1}</span>;
        })}
      </div>
      {inMonth.length === 0 ? <p className="empty">Nessun allenamento in questo mese.</p> : (
        <ul className="list">
          {inMonth.map((w) => {
            const date = new Date(w.startedAt).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' });
            return (
              <li key={w.id}>
                <a className="list-item" href={`#/storico/${w.id}`} aria-label={`${date}, ${w.name}`}>
                  <span>{w.name}<small>{date} · {[...new Set(w.exercises.map((e) => name(e.exerciseId)))].join(', ')}</small></span>
                  <b className="chevron" aria-hidden="true">›</b>
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
