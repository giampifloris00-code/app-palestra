import type { Energy } from '../../domain/energy';
import type { Total } from '../../domain/nutrition';
import { formatWhole } from '../../domain/numbers';

/** Il consumo è una stima: si arrotonda a 10 kcal solo dove si parla di consumo, non nei conti. */
export const remainingText = (eaten: number, target: number) => {
  const left = Math.round(target) - Math.round(eaten);
  return left >= 0 ? ([formatWhole(left), 'rimaste di'] as const) : ([formatWhole(-left), 'oltre'] as const);
};

function Macro({ label, value, target, atLeast }: { label: string; value: number; target: number | undefined; atLeast?: boolean }) {
  return (
    <div className="macro">
      <p>{label} <b>{atLeast && 'almeno '}{formatWhole(value)}{target !== undefined && `/${formatWhole(target)}`} g</b></p>
      {target !== undefined && <i aria-hidden="true"><i style={{ width: `${Math.min(100, target > 0 ? (value / target) * 100 : 0)}%` }} /></i>}
    </div>
  );
}

export function Summary({ total, energy }: { total: Total; energy: Energy | null | undefined }) {
  const t = energy?.target;
  const [amount, words] = t ? remainingText(total.kcal, t.kcal) : [formatWhole(total.kcal), ''];
  return (
    <section className="card" aria-label="Riepilogo">
      {t ? (
        <a className="big-link" href="#/nutrizione/obiettivo">
          <strong className="big">{amount}</strong> {words} {formatWhole(t.kcal)} <small className="muted">kcal, obiettivo stimato</small>
        </a>
      ) : (
        <>
          <p><strong className="big">{amount}</strong> kcal</p>
          {energy === null && <a className="link" href="#/nutrizione/obiettivo">Imposta il tuo obiettivo</a>}
        </>
      )}
      <div className="grid2 macro-grid">
        <Macro label="Proteine" value={total.protein} target={t?.protein} />
        <Macro label="Carb." value={total.carbs} target={t?.carbs} />
        <Macro label="Grassi" value={total.fat} target={t?.fat} />
        <Macro label="Fibre" value={total.fiber} target={t?.fiber} atLeast={total.fiberPartial} />
      </div>
    </section>
  );
}
