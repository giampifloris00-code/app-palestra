import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState } from 'react';
import { db } from '../../db/db';
import { trend } from '../../domain/energy';
import { exerciseHistory } from '../../domain/history';
import { formatEstimate } from '../../domain/numbers';
import { LineChart, type ChartPoint } from '../../ui/LineChart';
import { WeighIns } from './WeighIns';
import type { ProgressData } from './useProgressData';

const RANGES = [['3 mesi', 3], ['6 mesi', 6], ['12 mesi', 12], ['Tutto', null]] as const;
const noon = (date: string) => new Date(`${date}T12:00:00`).getTime();

/** Due grafici uno sotto l'altro sullo stesso periodo: due scale in uno solo suggerirebbero incroci che non esistono. */
export function WeightPanel({ data }: { data: ProgressData }) {
  const weights = useLiveQuery(() => db.bodyweights.toArray());
  const [months, setMonths] = useState<number | null>(3);
  const [chosen, setChosen] = useState<string | null>(null);

  const lifts = useMemo(() => data.exercises
    .map((exercise) => ({
      exercise,
      points: exerciseHistory(data.efforts, exercise).flatMap((p): ChartPoint[] => (p.e1rm === null ? [] : [{ at: p.at, value: p.e1rm }])),
    }))
    .filter((x) => x.points.length > 0)
    .sort((a, b) => b.points.length - a.points.length || a.exercise.name.localeCompare(b.exercise.name, 'it')), [data]);

  const view = useMemo(() => {
    if (!weights) return null;
    // La tendenza si calcola su tutte le pesate e poi si taglia: tagliare prima la farebbe ripartire da capo.
    const smooth = trend(weights).map((w) => ({ at: noon(w.date), value: w.kg }));
    const raw = [...weights].sort((a, b) => a.date.localeCompare(b.date)).map((w) => ({ at: noon(w.date), value: w.kg }));
    const lift = lifts.find((x) => x.exercise.id === chosen) ?? lifts[0];
    const now = new Date();
    const start = new Date(now);
    if (months !== null) start.setMonth(start.getMonth() - months);
    const times = [...raw, ...(lift?.points ?? [])].map((p) => p.at);
    const from = months === null ? Math.min(now.getTime(), ...times) : start.getTime();
    const inside = (p: ChartPoint) => p.at >= from;
    return {
      lift, domain: [from, Math.max(now.getTime(), ...times)] as [number, number],
      smooth: smooth.filter(inside), raw: raw.filter(inside), points: lift?.points.filter(inside) ?? [],
    };
  }, [weights, lifts, chosen, months]);
  if (!view) return null;

  return (
    <>
      <div className="chips scroll" role="radiogroup" aria-label="Periodo">
        {RANGES.map(([label, n]) => (
          <label key={label} className="chip">
            <input type="radio" name="periodo" checked={months === n} onChange={() => setMonths(n)} />{label}
          </label>
        ))}
      </div>
      <section className="card" aria-label="Peso corporeo">
        <h2>Peso corporeo</h2>
        {weights!.length === 0
          ? <p className="empty">Registra il peso in <a href="#/oggi">Oggi</a>, meglio al mattino: bastano tre o quattro volte a settimana.</p>
          : <LineChart label="Tendenza" unit="kg" noun="pesate" format={formatEstimate} points={view.smooth} dots={view.raw} dotsLabel="Pesata" domain={view.domain} />}
      </section>
      <section className="card" aria-label="Massimale stimato">
        <h2>Massimale stimato</h2>
        {view.lift ? (
          <>
            <label className="field">Esercizio
              <select value={view.lift.exercise.id} onChange={(e) => setChosen(e.target.value)}>
                {lifts.map((x) => <option key={x.exercise.id} value={x.exercise.id}>{x.exercise.name}</option>)}
              </select>
            </label>
            <LineChart label="Massimale stimato" unit="kg" format={formatEstimate} points={view.points} domain={view.domain} />
          </>
        ) : <p className="empty">Compare qui dopo il primo allenamento con i pesi o il primo massimale inserito a mano.</p>}
      </section>
      <WeighIns weights={weights!} />
    </>
  );
}
