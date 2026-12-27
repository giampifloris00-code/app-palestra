import { useState } from 'react';
import { forGrams } from '../../domain/nutrition';
import { formatKg, formatWhole } from '../../domain/numbers';
import type { Food, Nutrients } from '../../domain/types';
import { NumberField } from '../../ui/NumberField';
import { Sheet } from '../../ui/Sheet';

export function MacroLine({ n }: { n: Nutrients }) {
  return (
    <p className="macros">
      <strong>{formatWhole(n.kcal)} kcal</strong>
      <span>Proteine {formatKg(n.protein)} g</span><span>Carb. {formatKg(n.carbs)} g</span><span>Grassi {formatKg(n.fat)} g</span>
      <span>Fibre {n.fiber === null ? 'non dichiarate' : `${formatKg(n.fiber)} g`}</span>
    </p>
  );
}

/** Quanto se ne mangia, in grammi o in porzioni. */
export function FoodSheet(p: {
  food: Pick<Food, 'name' | 'brand' | 'source' | 'per100' | 'portions'>;
  grams?: number;
  saveLabel?: string;
  onSave(grams: number): void;
  onRemove?(): void;
  onClose(): void;
}) {
  const { portions } = p.food;
  /** Posizione della porzione scelta, `null` per i grammi. */
  const [unit, setUnit] = useState<number | null>(p.grams === undefined && portions.length > 0 ? 0 : null);
  const [amount, setAmount] = useState<number | null>(p.grams ?? (portions.length > 0 ? 1 : 100));
  const [invalid, setInvalid] = useState(false);
  const size = unit === null ? 1 : portions[unit]!.grams;
  const grams = (amount ?? 0) * size;
  const ok = !invalid && grams > 0;
  const choose = (next: number | null) => {
    if (next === unit) return;
    setAmount(next === null ? Math.round(grams * 10) / 10 || 100 : 1);
    setUnit(next);
  };
  return (
    <Sheet title={p.food.name} onClose={p.onClose}>
      {(p.food.brand || p.food.source === 'off') && (
        <p className="muted small">{[p.food.brand, p.food.source === 'off' && 'dati Open Food Facts'].filter(Boolean).join(' · ')}</p>
      )}
      {portions.length > 0 && (
        <div className="chips" role="radiogroup" aria-label="Unità">
          {[null, ...portions.keys()].map((i) => (
            <label key={i ?? 'g'} className="chip">
              <input type="radio" name="unita" checked={unit === i} onChange={() => choose(i)} />
              {i === null ? 'Grammi' : `${portions[i]!.name} (${formatKg(portions[i]!.grams)} g)`}
            </label>
          ))}
        </div>
      )}
      <NumberField key={unit ?? 'g'} label="Quantità" unit={unit === null ? 'g' : `× ${formatKg(size)} g`} required min={0.1} max={unit === null ? 5000 : 100}
        value={amount} onChange={setAmount} onInvalid={setInvalid} />
      {ok ? <MacroLine n={forGrams(p.food.per100, grams)} /> : <p className="muted">Scrivi una quantità maggiore di zero.</p>}
      <div className="row">
        {p.onRemove && <button type="button" className="btn text-danger" onClick={p.onRemove}>Elimina</button>}
        <button type="button" className="btn primary" disabled={!ok} onClick={() => p.onSave(grams)}>{p.saveLabel ?? 'Salva'}</button>
      </div>
    </Sheet>
  );
}
