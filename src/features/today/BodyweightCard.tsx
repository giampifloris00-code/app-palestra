import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db } from '../../db/db';
import { latestBodyweight, saveBodyweight } from '../../db/repositories';
import { formatKg } from '../../domain/numbers';
import { guardSave } from '../../ui/saveError';
import { NumberField } from '../../ui/NumberField';
import { useActiveWorkout } from '../workout/ActiveWorkout';

export function BodyweightCard({ today }: { today: string }) {
  const { update } = useActiveWorkout();
  const saved = useLiveQuery(async () => ({
    today: (await db.bodyweights.get(today))?.kg ?? null, last: await latestBodyweight(),
  }), [today]);
  const [draft, setDraft] = useState<number | null | undefined>(undefined);
  if (!saved) return null;
  const value = draft === undefined ? saved.today : draft;
  const save = () => {
    if (value === null) return;
    update((w) => ({ ...w, bodyweightKg: value }));
    guardSave('peso', () => saveBodyweight({ date: today, kg: value }).then(() => setDraft(undefined)));
  };
  return (
    <section className="card" aria-label="Peso corporeo">
      <div className="row end">
        <NumberField label="Peso di oggi" unit="kg" min={20} max={400} value={value} onChange={setDraft}
          placeholder={saved.last ? formatKg(saved.last.kg) : undefined} />
        <button type="button" className="btn" disabled={value === null || value === saved.today} onClick={save}>Salva peso</button>
      </div>
    </section>
  );
}
