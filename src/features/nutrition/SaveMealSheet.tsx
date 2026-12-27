import { useState } from 'react';
import { savedMeals, saveMeal } from '../../db/repositories';
import { fold } from '../../domain/labels';
import type { DiaryEntry } from '../../domain/types';
import { trySave } from '../../ui/saveError';
import { Sheet } from '../../ui/Sheet';

export function SaveMealSheet({ entries, onClose }: { entries: DiaryEntry[]; onClose(): void }) {
  const [id] = useState(() => crypto.randomUUID());
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const save = async () => {
    if ((await savedMeals()).some((m) => m.id !== id && fold(m.name) === fold(name))) return setError('Esiste già un pasto con questo nome.');
    const items = entries.map((e) => ({ foodId: e.foodId, name: e.name, grams: e.grams, nutrients: e.nutrients }));
    if (await trySave(id, () => saveMeal({ id, name: name.trim(), items }))) onClose();
  };
  return (
    <Sheet title="Salva come pasto" onClose={onClose}>
      <p className="muted">{entries.map((e) => e.name).join(', ')}</p>
      <label className="field">Nome del pasto
        <input className="text" value={name} placeholder="Colazione solita" onChange={(e) => { setName(e.target.value); setError(''); }} />
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      <button type="button" className="btn primary" disabled={!name.trim()} onClick={() => void save()}>Salva pasto</button>
    </Sheet>
  );
}
