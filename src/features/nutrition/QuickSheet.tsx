import { useState } from 'react';
import type { Nutrients } from '../../domain/types';
import { NumberField } from '../../ui/NumberField';
import { Sheet } from '../../ui/Sheet';

/** Calorie scritte a mano, senza un alimento: per il ristorante o quando si va di fretta. */
export function QuickSheet(p: {
  name?: string; nutrients?: Nutrients; saveLabel: string; onSave(name: string, n: Nutrients): void; onRemove?(): void; onClose(): void;
}) {
  const [name, setName] = useState(p.name ?? '');
  const [kcal, setKcal] = useState<number | null>(p.nutrients?.kcal ?? null);
  const [macros, setMacros] = useState({ protein: p.nutrients?.protein ?? null, carbs: p.nutrients?.carbs ?? null, fat: p.nutrients?.fat ?? null });
  const [invalid, setInvalid] = useState<Record<string, boolean>>({});
  const mark = (key: string) => (x: boolean) => setInvalid((v) => ({ ...v, [key]: x }));
  const macro = (key: keyof typeof macros, label: string) => (
    <NumberField label={label} unit="g" max={1000} value={macros[key]} onInvalid={mark(key)} onChange={(v) => setMacros((m) => ({ ...m, [key]: v }))} />
  );
  const ok = kcal !== null && !Object.values(invalid).some(Boolean);
  return (
    <Sheet title="Aggiunta rapida" onClose={p.onClose}>
      <NumberField label="Calorie" unit="kcal" required min={1} max={10_000} value={kcal} onChange={setKcal} onInvalid={mark('kcal')} />
      <label className="field">Nome (facoltativo)
        <input className="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Aggiunta rapida" />
      </label>
      <div className="grid3">{macro('protein', 'Proteine')}{macro('carbs', 'Carboidrati')}{macro('fat', 'Grassi')}</div>
      <p className="muted small">I macro sono facoltativi: se li lasci vuoti contano solo le calorie.</p>
      <div className="row">
        {p.onRemove && <button type="button" className="btn text-danger" onClick={p.onRemove}>Elimina</button>}
        <button type="button" className="btn primary" disabled={!ok}
          onClick={() => p.onSave(name.trim() || 'Aggiunta rapida', {
            kcal: kcal!, protein: macros.protein ?? 0, carbs: macros.carbs ?? 0, fat: macros.fat ?? 0, fiber: p.nutrients?.fiber ?? null,
          })}>{p.saveLabel}</button>
      </div>
    </Sheet>
  );
}
