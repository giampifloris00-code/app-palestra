import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { EVIDENCE, PROGRAMS, type ProgramRow } from '../../data/programs';
import { db } from '../../db/db';
import { saveTemplates } from '../../db/repositories';
import { formatKg } from '../../domain/numbers';
import { alreadyAdded, templatesOf } from '../../domain/programs';
import type { Exercise } from '../../domain/types';
import { go } from '../../ui/route';
import { trySave } from '../../ui/saveError';
import { ConfirmSheet } from '../../ui/Sheet';

const restText = (s: number) => (s < 120 ? `${s} s` : `${formatKg(s / 60)} min`);

function Row({ row, exercise }: { row: ProgramRow; exercise: Exercise | undefined }) {
  const unit = exercise?.measure === 'hold_seconds' ? ' s' : '';
  return (
    <li>
      <span>{exercise?.name ?? row.exerciseId}
        <small>{row.rpe !== null && `RPE ${formatKg(row.rpe)} · `}recupero {restText(row.restSeconds)}</small>
        {row.note && <small>{row.note}</small>}
      </span>
      <b>{row.sets} × {row.min}–{row.max}{unit}</b>
    </li>
  );
}

export function ProgramScreen({ id }: { id: string }) {
  const program = PROGRAMS.find((p) => p.id === id);
  const data = useLiveQuery(async () => ({
    exercises: new Map((await db.exercises.toArray()).map((e) => [e.id, e])), templates: await db.templates.toArray(),
  }));
  const [asking, setAsking] = useState(false);
  const [adding, setAdding] = useState(false);
  if (!program)
    return <main className="screen"><h1>Scheda non trovata</h1><a className="btn" href="#/programmi">Torna alle schede pronte</a></main>;
  if (!data) return <main className="screen" />;

  const have = alreadyAdded(program, data.templates);
  const add = async () => {
    setAdding(true);
    if (await trySave(`programma ${id}`, () => saveTemplates(templatesOf(program, Date.now())))) go('/allenamento');
    else setAdding(false);
  };
  return (
    <main className="screen">
      <header className="screen-head"><a className="back" href={`#/programmi/${program.discipline}`}>Schede pronte</a></header>
      <div>
        <h1>{program.name}</h1>
        <p className="muted">{program.level} · {program.days.length} giorni a settimana</p>
      </div>
      <p>{program.goal}</p>
      <section className="card" aria-label="Per chi è"><h2>Per chi è</h2><p>{program.who}</p></section>
      {program.days.map((day, i) => (
        <section key={day.name} className="card" aria-label={`${i + 1} ${day.name}`}>
          <h2>{i + 1}. {day.name}</h2>
          <ul className="plan">
            {day.rows.map((row) => <Row key={row.exerciseId} row={row} exercise={data.exercises.get(row.exerciseId)} />)}
          </ul>
        </section>
      ))}
      <section className="card" aria-label="Come progredire">
        <h2>Come progredire</h2>
        <p>{program.progress}</p>
        <p className="muted small">Prima delle serie indicate fai qualche serie leggera di riscaldamento. Se per più sedute di fila
          peggiori o ti senti scarico, fai una settimana con metà delle serie: è una pratica comune, con ancora poche prove.</p>
      </section>
      <section className="card" aria-label="Perché è fatta così">
        <h2>Perché è fatta così</h2>
        <ul className="plan evidence">
          {program.evidence.map((k) => (
            <li key={k}><span>{EVIDENCE[k].finding}
              <a className="link" href={EVIDENCE[k].url} target="_blank" rel="noreferrer">{EVIDENCE[k].source}</a></span></li>
          ))}
        </ul>
        <p className="muted small">La scelta degli esercizi e la divisione dei giorni sono un’applicazione di questi principi, non una scheda provata in uno studio.</p>
      </section>
      {have && <p className="notice">Queste schede le hai già. Le trovi in Allenamento.</p>}
      <button type="button" className={have ? 'btn' : 'btn primary'} disabled={adding}
        onClick={() => (have ? setAsking(true) : void add())}>Aggiungi alle mie schede</button>
      <p className="muted small">Diventano {program.days.length} schede tue, che puoi modificare come vuoi.</p>
      {asking && (
        <ConfirmSheet title="Aggiungerle di nuovo?" confirm="Aggiungi" text="Avrai due copie delle stesse schede. Quelle che hai già non cambiano."
          onClose={() => setAsking(false)} onConfirm={() => { setAsking(false); void add(); }} />
      )}
    </main>
  );
}
