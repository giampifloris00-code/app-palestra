import { useEffect, useRef } from 'react';
import { countingSets } from '../../domain/history';
import { HistoryCalendar } from './HistoryCalendar';
import { SbdPanel, StreetliftingPanel } from './LiftsPanel';
import { AddMax } from './Maxes';
import { MuscleVolume } from './MuscleVolume';
import { SkillsPanel } from './SkillsPanel';
import { WeightPanel } from './WeightPanel';
import { useProgressData, type ProgressData } from './useProgressData';

const TABS = [['sbd', 'SBD'], ['streetlifting', 'Streetlifting'], ['skill', 'Skill'], ['esercizi', 'Esercizi'], ['peso', 'Peso'], ['settimana', 'Settimana'], ['storico', 'Storico']] as const;

function ExerciseList({ data }: { data: ProgressData }) {
  const done = data.exercises
    .map((e) => ({ e, n: data.workouts.filter((w) => countingSets(w, e.id).length > 0).length }))
    .filter((x) => x.n > 0 || data.maxes.some((m) => m.exerciseId === x.e.id)).sort((a, b) => a.e.name.localeCompare(b.e.name, 'it'));
  const all = data.exercises.filter((e) => !e.archived).sort((a, b) => a.name.localeCompare(b.name, 'it'));
  return (
    <>
      {done.length === 0 && <p className="empty">Gli esercizi compaiono qui dopo il primo allenamento o il primo massimale inserito a mano.</p>}
      <AddMax exercises={all} />
      {done.length > 0 && (
        <ul className="list">
          {done.map(({ e, n }) => (
            <li key={e.id}>
              <a className="list-item" href={`#/progressi/esercizio/${e.id}`}>
                <i className="disc" data-discipline={e.disciplines[0]} aria-hidden="true" />
                <span>{e.name}<small>{n === 0 ? 'Massimale inserito a mano' : n === 1 ? '1 sessione' : `${n} sessioni`}</small></span>
                <b className="chevron" aria-hidden="true">›</b>
              </a>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export function ProgressScreen({ tab }: { tab: string | undefined }) {
  const data = useProgressData();
  const current = TABS.find(([id]) => id === tab)?.[0] ?? 'sbd';
  const active = useRef<HTMLAnchorElement>(null);
  // Le graffe servono: in alcuni browser scrollIntoView restituisce una Promise, che React userebbe come pulizia.
  useEffect(() => { active.current?.scrollIntoView({ inline: 'center', block: 'nearest' }); }, [current]);
  return (
    <main className="screen">
      <header className="screen-head"><h1>Progressi</h1></header>
      <div className="chips scroll">
        {TABS.map(([id, label]) => (
          <a key={id} ref={id === current ? active : undefined} className="chip" href={`#/progressi/${id}`} aria-current={id === current ? 'page' : undefined}>{label}</a>
        ))}
      </div>
      {data && (
        current === 'sbd' ? <SbdPanel data={data} />
          : current === 'streetlifting' ? <StreetliftingPanel data={data} />
          : current === 'skill' ? <SkillsPanel data={data} />
          : current === 'esercizi' ? <ExerciseList data={data} />
          : current === 'peso' ? <WeightPanel data={data} />
          : current === 'settimana' ? <MuscleVolume data={data} />
          : <HistoryCalendar data={data} />
      )}
    </main>
  );
}
