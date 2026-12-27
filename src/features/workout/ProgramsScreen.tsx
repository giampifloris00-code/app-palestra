import { PROGRAMS } from '../../data/programs';
import { DISCIPLINE_LABELS } from '../../domain/labels';

const TABS = ['sbd', 'streetlifting', 'calisthenics'] as const;

export function ProgramsScreen({ tab }: { tab: string | undefined }) {
  const current = TABS.find((t) => t === tab) ?? 'sbd';
  return (
    <main className="screen">
      <header className="screen-head"><a className="back" href="#/allenamento">Schede</a></header>
      <h1>Schede pronte</h1>
      <div className="chips">
        {TABS.map((t) => (
          <a key={t} className="chip" href={`#/programmi/${t}`} aria-current={t === current ? 'page' : undefined}>{DISCIPLINE_LABELS[t]}</a>
        ))}
      </div>
      <ul className="list">
        {PROGRAMS.filter((p) => p.discipline === current).map((p) => (
          <li key={p.id}>
            <a className="list-item program" href={`#/programma/${p.id}`}>
              <span>{p.name}<small>{p.level} · {p.days.length} giorni a settimana</small><small>{p.goal}</small></span>
              <b className="chevron" aria-hidden="true">›</b>
            </a>
          </li>
        ))}
      </ul>
      <p className="muted small">
        Nessuno studio indica una scheda migliore di tutte. Queste sono costruite seguendo le prove su quanto lavoro fare,
        con che carichi e quante volte a settimana. In ogni scheda trovi gli studi usati.
      </p>
    </main>
  );
}
