import { useEffect, useId, useRef, useState } from 'react';
import { formatKg, parseDecimal } from '../domain/numbers';

export interface NumberFieldProps {
  label: string;
  value: number | null;
  onChange(value: number | null): void;
  unit?: string;
  allowNegative?: boolean;
  /** Il tasto ± serve perché la tastiera decimale di iOS non ha il meno. */
  signButton?: boolean;
  integer?: boolean;
  required?: boolean;
  min?: number;
  max?: number;
  hideLabel?: boolean;
  placeholder?: string;
  /** Avvisa quando il testo sullo schermo non corrisponde a un valore accettabile. */
  onInvalid?(invalid: boolean): void;
}

const show = (v: number | null) => (v === null ? '' : formatKg(v));

/** Campo di testo e non `type=number`: con la virgola italiana quest'ultimo perde il valore. */
export function NumberField(p: NumberFieldProps) {
  const id = useId();
  const [text, setText] = useState(show(p.value));
  /** Valore di quando si è entrati nel campo: ci si torna se il testo diventa non valido. */
  const origin = useRef(p.value);
  const sent = useRef<{ value: number | null } | null>(null);
  const justFocused = useRef(false);

  const read = (t: string): { ok: true; value: number | null } | { ok: false } => {
    if (t.trim() === '') return p.required ? { ok: false } : { ok: true, value: null };
    const n = parseDecimal(t);
    const low = p.min ?? (p.allowNegative ? -Infinity : 0);
    if (n === null || n < low || n > (p.max ?? Infinity) || (p.integer && !Number.isInteger(n))) return { ok: false };
    return { ok: true, value: n };
  };
  const current = read(text);

  // Il valore può cambiare da fuori (serie copiata, suggerimento accettato).
  useEffect(() => {
    const own = sent.current?.value === p.value && sent.current !== null;
    sent.current = null;
    if (own) return;
    origin.current = p.value;
    setText((t) => {
      const r = read(t);
      return r.ok && r.value === p.value ? t : show(p.value);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.value]);

  const { onInvalid } = p;
  const invalid = !current.ok;
  const report = useRef(onInvalid);
  report.current = onInvalid;
  useEffect(() => report.current?.(invalid), [invalid]);

  const change = (t: string) => {
    setText(t);
    const r = read(t);
    // Senza questo, scrivendo "92,,5" resterebbe salvato il pezzo ancora valido: 92.
    const value = r.ok ? r.value : origin.current;
    if (value === p.value) return;
    sent.current = { value };
    p.onChange(value);
  };

  return (
    <div className="field">
      <label htmlFor={id} className={p.hideLabel ? 'sr-only' : undefined}>{p.label}</label>
      <div className="field-box" data-invalid={!current.ok || undefined}>
        {p.allowNegative && p.signButton !== false && (
          <button type="button" className="sign" aria-label={`Cambia segno: ${p.label}`}
            onClick={() => p.value && change(show(-p.value))}>±</button>
        )}
        <input id={id} type="text" inputMode={p.integer ? 'numeric' : 'decimal'} autoComplete="off" enterKeyHint="done"
          value={text} placeholder={p.placeholder} aria-invalid={!current.ok}
          onChange={(e) => change(e.target.value)} 
          onFocus={(e) => { origin.current = p.value; justFocused.current = true; e.target.select(); }}
          onClick={(e) => { if (justFocused.current) e.currentTarget.select(); justFocused.current = false; }}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
        {p.unit && <span className="unit" aria-hidden="true">{p.unit}</span>}
      </div>
    </div>
  );
}
