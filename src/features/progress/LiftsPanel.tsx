import { formatEstimate, formatKg } from '../../domain/numbers';
import { SBD_LIFTS, sbdSummary, STREETLIFTING_LIFTS, streetliftingSummary, type LiftSummary } from '../../domain/totals';
import type { Exercise } from '../../domain/types';
import { Stat } from '../../ui/Stat';
import { AddMax } from './Maxes';
import type { ProgressData } from './useProgressData';

const kg = (n: number | null, sign = false) => (n === null ? '–' : `${sign && n > 0 ? '+' : ''}${formatKg(n)}`);
const estimate = (n: number | null, sign = false) => (n === null ? '–' : `${sign && n > 0 ? '+' : ''}${formatEstimate(n)}`);
const joinIt = (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} e ${names.at(-1)}`);

function Missing({ lifts, exercises }: { lifts: LiftSummary[]; exercises: Exercise[] }) {
  const names = lifts.filter((l) => l.estimated === null).map((l) => exercises.find((e) => e.id === l.exerciseId)?.name ?? l.exerciseId);
  if (names.length === 0) return null;
  return (
    <p className="muted small">
      Per il totale {names.length === 1 ? 'manca' : 'mancano'} {joinIt(names)}: serve una serie da 1 a 12 ripetizioni negli ultimi 90 giorni, oppure un massimale inserito a mano.
    </p>
  );
}

function Lifts({ lifts, exercises }: { lifts: LiftSummary[]; exercises: Exercise[] }) {
  return (
    <ul className="list">
      {lifts.map((l) => {
        const e = exercises.find((x) => x.id === l.exerciseId);
        const added = e?.measure === 'added_weight_reps';
        return (
          <li key={l.exerciseId}>
            <a className="list-item lift" href={`#/progressi/esercizio/${l.exerciseId}`}>
              <span>{e?.name}<small>Reale {kg(l.actual, added)} kg</small></span>
              <strong>{estimate(l.estimated, added)}<small>kg stimati</small></strong>
              <b className="chevron" aria-hidden="true">›</b>
            </a>
          </li>
        );
      })}
    </ul>
  );
}

const pick = (ids: string[], exercises: Exercise[]) => ids.flatMap((id) => exercises.find((e) => e.id === id) ?? []);
const ESTIMATE_NOTE = 'Stime dagli ultimi 90 giorni, con ripetizioni e RPE. “Reale” è il peso più alto che hai sollevato o inserito a mano.';

export function SbdPanel({ data }: { data: ProgressData }) {
  const s = sbdSummary(data.efforts, data.exercises, data.settings.sex, data.bodyweightKg, Date.now());
  return (
    <>
      <div className="stats">
        <Stat label="Totale stimato" value={estimate(s.total)} unit="kg" />
        <Stat label="DOTS" value={s.dots === null ? '–' : formatEstimate(s.dots)} />
      </div>
      <Missing lifts={s.lifts} exercises={data.exercises} />
      {s.total !== null && s.dots === null && (
        <p className="muted small">Per il DOTS servono il sesso nelle <a href="#/impostazioni">impostazioni</a> e il peso corporeo in <a href="#/oggi">Oggi</a>.</p>
      )}
      <Lifts lifts={s.lifts} exercises={data.exercises} />
      <AddMax exercises={pick(SBD_LIFTS, data.exercises)} />
      <p className="muted small">{ESTIMATE_NOTE}</p>
    </>
  );
}

export function StreetliftingPanel({ data }: { data: ProgressData }) {
  const s = streetliftingSummary(data.efforts, data.exercises, data.bodyweightKg, Date.now());
  return (
    <>
      <div className="stats">
        <Stat label="Totale stimato" value={estimate(s.total)} unit="kg" />
        <Stat label="Rapporto con il peso" value={s.ratio === null ? '–' : s.ratio.toLocaleString('it-IT', { maximumFractionDigits: 2 })} unit="×" />
      </div>
      <Missing lifts={s.lifts} exercises={data.exercises} />
      <Lifts lifts={s.lifts} exercises={data.exercises} />
      <AddMax exercises={pick(STREETLIFTING_LIFTS, data.exercises)} />
      <p className="muted small">{ESTIMATE_NOTE} Per muscle-up, trazioni e dip il valore è la sola zavorra.</p>
    </>
  );
}
