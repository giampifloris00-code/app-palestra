import { useState } from 'react';
import { formatKg } from '../../domain/numbers';
import type { Measure, WorkoutSet } from '../../domain/types';
import { NumberField } from '../../ui/NumberField';
import { RPE_VALUES } from './TemplateEditor';

const LETTER = { warmup: 'R', normal: '', failure: 'C', backoff: 'B' } as const;

/** 1, 2, 3 per le serie normali; R1, C1, B1 per gli altri tipi. */
export function setName(sets: WorkoutSet[], index: number): string {
  const kind = sets[index]!.kind;
  return `${LETTER[kind]}${sets.slice(0, index + 1).filter((s) => s.kind === kind).length}`;
}

export function describeSet(s: WorkoutSet, measure: Measure): string {
  if (measure === 'hold_seconds') return `${s.seconds ?? '–'} s${s.weightKg ? ` +${formatKg(s.weightKg)}` : ''}`;
  if (measure === 'bodyweight_reps') return `${s.reps ?? '–'} rip.`;
  return `${s.weightKg === null ? '0' : formatKg(s.weightKg)} × ${s.reps ?? '–'}`;
}

export function SetRow(p: {
  set: WorkoutSet; name: string; measure: Measure; previous: WorkoutSet | null; error?: string; record?: string;
  onChange(patch: Partial<WorkoutSet>): void; onConfirm(): void; onOptions(): void;
}) {
  const { set, name, measure } = p;
  const done = set.completedAt !== null;
  const [invalid, setInvalid] = useState({ load: false, amount: false });
  const [blocked, setBlocked] = useState(false);
  const wrong = invalid.load || invalid.amount;
  const confirm = () => {
    // Confermare registrerebbe un valore diverso da quello che si legge.
    setBlocked(wrong && !done);
    if (!wrong || done) p.onConfirm();
  };
  const amountInvalid = (amount: boolean) => setInvalid((x) => ({ ...x, amount }));
  const hold = measure === 'hold_seconds';
  return (
    <div className="set" data-done={done || undefined} data-kind={set.kind}>
      <button type="button" className="set-name" aria-label={`Opzioni serie ${name}`} onClick={p.onOptions}>{name}</button>
      <span className="set-previous">
        {p.previous ? <>{describeSet(p.previous, measure)}{p.previous.rpe !== null && <small>@{formatKg(p.previous.rpe)}</small>}</> : '–'}
      </span>
      {measure === 'bodyweight_reps' ? <span /> : (
        <NumberField hideLabel label={`Peso serie ${name}`} allowNegative={measure === 'added_weight_reps'} signButton={false}
          min={measure === 'added_weight_reps' ? -200 : 0} max={1000} value={set.weightKg}
          onInvalid={(load) => setInvalid((x) => ({ ...x, load }))} onChange={(weightKg) => p.onChange({ weightKg })} />
      )}
      {hold
        ? <NumberField hideLabel label={`Secondi serie ${name}`} integer max={3600} onInvalid={amountInvalid} value={set.seconds} onChange={(seconds) => p.onChange({ seconds })} />
        : <NumberField hideLabel label={`Ripetizioni serie ${name}`} integer max={999} onInvalid={amountInvalid} value={set.reps} onChange={(reps) => p.onChange({ reps })} />}
      <select aria-label={`RPE serie ${name}`} value={set.rpe ?? ''} onChange={(e) => p.onChange({ rpe: e.target.value ? Number(e.target.value) : null })}>
        <option value="">–</option>
        {RPE_VALUES.map((r) => <option key={r} value={r}>{formatKg(r)}</option>)}
      </select>
      <button type="button" className="set-check" aria-label={`Conferma serie ${name}`} aria-pressed={done} onClick={confirm}>✓</button>
      {blocked && wrong && <p className="error set-note" role="alert">Correggi il valore evidenziato</p>}
      {p.error && <p className="error set-note" role="alert">{p.error}</p>}
      {p.record && <p className="record set-note">{p.record}</p>}
    </div>
  );
}
