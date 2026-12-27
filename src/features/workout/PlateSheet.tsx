import { useState } from 'react';
import { formatKg } from '../../domain/numbers';
import { platesPerSide } from '../../domain/plates';
import type { Settings } from '../../domain/types';
import { NumberField } from '../../ui/NumberField';
import { Sheet } from '../../ui/Sheet';

export function PlateSheet({ weightKg, settings, onClose }: { weightKg: number | null; settings: Settings; onClose(): void }) {
  const [kg, setKg] = useState(weightKg);
  const { plates, missingKg } = platesPerSide(kg ?? 0, settings.barKg, settings.platesKg);
  return (
    <Sheet title="Dischi per lato" onClose={onClose}>
      <NumberField label="Peso totale" unit="kg" max={1000} value={kg} onChange={setKg} />
      <div className="barbell" aria-hidden="true">
        {plates.map((p, i) => <i key={i} data-kg={p} style={{ height: `${34 + Math.min(p, 25) * 3.4}px` }} />)}
      </div>
      <p className="plates-text">{plates.length > 0 ? plates.map(formatKg).join(' + ') : `Solo il bilanciere (${formatKg(settings.barKg)} kg)`}</p>
      {missingKg > 0 && <p className="error">Con i tuoi dischi mancano {formatKg(missingKg)} kg.</p>}
    </Sheet>
  );
}
