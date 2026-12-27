import { useMemo, useState } from 'react';
import { exerciseHistory, recordsFor, type ExercisePoint } from '../../domain/history';
import { formatEstimate, formatKg } from '../../domain/numbers';
import type { Exercise } from '../../domain/types';
import { LineChart, type ChartPoint } from '../../ui/LineChart';
import { Stat } from '../../ui/Stat';
import { MaxList } from './Maxes';
import { useProgressData } from './useProgressData';

const RANGES = [['1 mese', 1], ['3 mesi', 3], ['6 mesi', 6], ['12 mesi', 12], ['Tutto', null]] as const;

/** `work`: descrive il lavoro fatto, quindi non riguarda i massimali inseriti a mano. */
interface Metric { label: string; unit: string; estimate?: boolean; work?: boolean; value(p: ExercisePoint): number | null }

function metricsFor(e: Exercise): Metric[] {
  if (e.measure === 'hold_seconds')
    return [{ label: 'Miglior tenuta', unit: 's', value: (p) => p.best.seconds }, { label: 'Volume', unit: 's', work: true, value: (p) => p.volume }];
  if (e.measure === 'bodyweight_reps')
    return [{ label: 'Miglior serie', unit: 'rip.', value: (p) => p.best.reps }, { label: 'Volume', unit: 'rip.', work: true, value: (p) => p.volume }];
  return [
    { label: 'Massimale stimato', unit: 'kg', estimate: true, value: (p) => p.e1rm },
    { label: 'Miglior serie', unit: 'kg', value: (p) => p.best.weightKg },
    { label: 'Volume', unit: 'kg', work: true, value: (p) => p.volume },
  ];
}

export function ExerciseProgress({ id }: { id: string }) {
  const data = useProgressData();
  const [months, setMonths] = useState<number | null>(6);
  const [metricIndex, setMetricIndex] = useState(0);
  const exercise = data?.exercises.find((e) => e.id === id);
  const history = useMemo(() => (data && exercise ? exerciseHistory(data.efforts, exercise) : []), [data, exercise]);
  const sessions = useMemo(() => (data && exercise ? exerciseHistory(data.workouts, exercise) : []), [data, exercise]);

  const metrics = exercise ? metricsFor(exercise) : [];
  const metric = metrics[metricIndex] ?? metrics[0];
  const points = useMemo((): ChartPoint[] => {
    if (!metric) return [];
    const from = new Date();
    if (months !== null) from.setMonth(from.getMonth() - months);
    return (metric.work ? sessions : history).filter((p) => months === null || p.at >= from.getTime())
      .flatMap((p) => { const value = metric.value(p); return value === null ? [] : [{ at: p.at, value }]; });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [history, sessions, months, metricIndex]);

  if (!data) return <main className="screen" />;
  if (!exercise || !metric) return <main className="screen"><h1>Esercizio non trovato</h1><a className="btn" href="#/progressi">Torna ai progressi</a></main>;
  const r = recordsFor(data.efforts, exercise);

  return (
    <main className="screen">
      <header className="screen-head"><a className="back" href="#/progressi">Progressi</a></header>
      <h1>{exercise.name}</h1>
      <div className="stats">
        {r.e1rm !== null && <Stat label="Massimale stimato" value={formatEstimate(r.e1rm)} unit="kg" />}
        {r.maxWeight !== null && <Stat label="Massimo reale" value={formatKg(r.maxWeight)} unit="kg" />}
        {r.maxReps !== null && <Stat label="Record ripetizioni" value={String(r.maxReps)} />}
        {r.maxSeconds !== null && <Stat label="Record tenuta" value={String(r.maxSeconds)} unit="s" />}
        <Stat label="Sessioni" value={String(sessions.length)} />
      </div>
      <div className="chips scroll" role="radiogroup" aria-label="Valore">
        {metrics.map((m, i) => (
          <label key={m.label} className="chip">
            <input type="radio" name="valore" checked={metric === m} onChange={() => setMetricIndex(i)} />{m.label}
          </label>
        ))}
      </div>
      <div className="chips scroll" role="radiogroup" aria-label="Periodo">
        {RANGES.map(([label, n]) => (
          <label key={label} className="chip">
            <input type="radio" name="periodo" checked={months === n} onChange={() => setMonths(n)} />{label}
          </label>
        ))}
      </div>
      <section className="card" aria-label="Andamento"><LineChart format={metric.estimate ? formatEstimate : formatKg} label={metric.label} unit={metric.unit} points={points} /></section>
      {exercise.measure === 'added_weight_reps' && (
        <p className="muted small">Massimali e miglior serie sono la sola zavorra. Il volume include il peso corporeo.</p>
      )}
      <MaxList maxes={data.maxes} exercise={exercise} />
    </main>
  );
}
