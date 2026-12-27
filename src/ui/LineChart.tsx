import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { formatKg } from '../domain/numbers';

export interface ChartPoint { at: number; value: number }

const HEIGHT = 210;
const PAD = { top: 14, right: 14, bottom: 26, left: 42 };
const DAY = 86_400_000;

const shortDate = (at: number, withYear: boolean) =>
  new Date(at).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', ...(withYear && { year: '2-digit' }) });

/** Tre o quattro valori tondi che comprendono tutti i dati. */
function niceTicks(min: number, max: number): number[] {
  if (min === max) { min -= 1; max += 1; }
  const raw = (max - min) / 3;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((k) => k * power).find((s) => s >= raw)!;
  const first = Math.floor(min / step);
  const last = Math.ceil(max / step);
  return Array.from({ length: last - first + 1 }, (_, i) => (first + i) * step);
}

export function LineChart({ points, unit, label, format = formatKg, noun = 'allenamenti', dots, dotsLabel, domain }: {
  points: ChartPoint[]; unit: string; label: string; format?(n: number): string; noun?: string;
  /** Misure singole dietro la linea, una per ogni punto e nello stesso ordine. */
  dots?: ChartPoint[]; dotsLabel?: string;
  /** Periodo mostrato, per allineare più grafici. */
  domain?: [from: number, to: number];
}) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(340);
  const [picked, setPicked] = useState<number | null>(null);

  useEffect(() => {
    if (!box.current || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => entry!.contentRect.width > 0 && setWidth(entry!.contentRect.width));
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => setPicked(null), [points]);

  if (points.length === 0) return <p className="empty">Ancora nessun dato</p>;

  const times = points.map((p) => p.at);
  const values = [...points, ...(dots ?? [])].map((p) => p.value);
  const ticks = niceTicks(Math.min(...values), Math.max(...values));
  const [t0, t1] = domain ?? [Math.min(...times), Math.max(...times)];
  const [v0, v1] = [ticks[0]!, ticks.at(-1)!];
  const plotWidth = width - PAD.left - PAD.right;
  const plotHeight = HEIGHT - PAD.top - PAD.bottom;
  const x = (at: number) => PAD.left + (t1 === t0 ? plotWidth / 2 : ((at - t0) / (t1 - t0)) * plotWidth);
  const y = (v: number) => PAD.top + plotHeight - ((v - v0) / (v1 - v0)) * plotHeight;

  const index = Math.min(picked ?? points.length - 1, points.length - 1);
  const current = points[index]!;
  const withYear = t1 - t0 > 300 * DAY || new Date(t0).getFullYear() !== new Date(t1).getFullYear();
  const text = (p: ChartPoint) => `${format(p.value)} ${unit}`.trim();

  const pick = (e: PointerEvent<SVGSVGElement>) => {
    const px = e.clientX - e.currentTarget.getBoundingClientRect().left;
    let nearest = 0;
    points.forEach((p, i) => { if (Math.abs(x(p.at) - px) < Math.abs(x(points[nearest]!.at) - px)) nearest = i; });
    setPicked(nearest);
  };
  const onKey = (e: KeyboardEvent) => {
    const by = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    if (by) { e.preventDefault(); setPicked(Math.min(points.length - 1, Math.max(0, index + by))); }
  };

  return (
    <figure className="chart">
      <p className="chart-readout" role="status">
        <strong>{text(current)}</strong> {shortDate(current.at, withYear)}{dots && ` · ${dotsLabel} ${text(dots[index]!)}`}
      </p>
      {dots && <p className="legend"><i data-line />{label.toLowerCase()}<i data-dot />{noun}</p>}
      <div ref={box}>
        <svg viewBox={`0 0 ${width} ${HEIGHT}`} height={HEIGHT} width="100%" role="img" tabIndex={0} onKeyDown={onKey}
          aria-label={`${label}: ${points.length} ${noun}, da ${text(points[0]!)} a ${text(points.at(-1)!)}`}
          onPointerDown={pick} onPointerMove={pick}>
          {ticks.map((t) => (
            <g key={t}>
              <line className="grid" x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} />
              <text x={PAD.left - 8} y={y(t) + 4} textAnchor="end">{formatKg(t)}</text>
            </g>
          ))}
          <text data-time x={t0 === t1 ? x(t0) : PAD.left} y={HEIGHT - 6} textAnchor={t0 === t1 ? 'middle' : 'start'}>{shortDate(t0, withYear)}</text>
          {t0 !== t1 && <text data-time x={width - PAD.right} y={HEIGHT - 6} textAnchor="end">{shortDate(t1, withYear)}</text>}
          <line className="crosshair" x1={x(current.at)} x2={x(current.at)} y1={PAD.top} y2={HEIGHT - PAD.bottom} />
          {dots?.map((p, i) => <circle key={`d${i}`} className="raw" r={3} cx={x(p.at)} cy={y(p.value)} />)}
          <polyline points={points.map((p) => `${x(p.at)},${y(p.value)}`).join(' ')} />
          {points.map((p, i) => (
            <circle key={i} data-point r={i === index ? 6 : points.length <= 24 && !dots ? 4 : 0} cx={x(p.at)} cy={y(p.value)} />
          ))}
        </svg>
      </div>
      <details>
        <summary>Mostra i valori</summary>
        <table>
          <thead><tr><th scope="col">Data</th><th scope="col">{label}</th>{dots && <th scope="col">{dotsLabel}</th>}</tr></thead>
          <tbody>
            {points.map((p, i) => <tr key={i}><td>{shortDate(p.at, true)}</td><td>{text(p)}</td>{dots && <td>{text(dots[i]!)}</td>}</tr>).reverse()}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
