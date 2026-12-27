import { useState } from 'react';
import { removeBodyweight, saveBodyweight } from '../../db/repositories';
import { dayKey } from '../../domain/dates';
import { capitalize } from '../../domain/labels';
import { formatKg } from '../../domain/numbers';
import type { BodyweightEntry } from '../../domain/types';
import { NumberField } from '../../ui/NumberField';
import { trySave } from '../../ui/saveError';
import { Sheet } from '../../ui/Sheet';

const SHOWN = 7;
const long = (date: string) =>
  capitalize(new Date(`${date}T12:00:00`).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }));

function WeighInSheet({ entry, weights, onClose }: { entry: BodyweightEntry | null; weights: BodyweightEntry[]; onClose(): void }) {
  const today = dayKey(Date.now());
  const [date, setDate] = useState(entry?.date ?? '');
  const [kg, setKg] = useState<number | null>(entry?.kg ?? null);
  const [invalid, setInvalid] = useState(false);
  const replaced = entry ? undefined : weights.find((w) => w.date === date);
  const write = async (what: () => Promise<unknown>) => { if (await trySave(`peso ${date}`, what)) onClose(); };
  return (
    <Sheet title={entry ? long(entry.date) : 'Aggiungi una pesata'} onClose={onClose}>
      {!entry && (
        <label className="field">Giorno
          <input className="text" type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
      )}
      <NumberField label="Peso" unit="kg" min={20} max={400} value={kg} onChange={setKg} onInvalid={setInvalid} />
      {replaced && <p className="notice">Quel giorno c’è già una pesata di {formatKg(replaced.kg)} kg: verrà sostituita.</p>}
      <div className="row">
        {entry && <button type="button" className="btn text-danger" onClick={() => void write(() => removeBodyweight(entry.date))}>Elimina</button>}
        <button type="button" className="btn primary" disabled={!date || date > today || kg === null || invalid}
          onClick={() => void write(() => saveBodyweight({ date, kg: kg! }))}>Salva</button>
      </div>
    </Sheet>
  );
}

/** Una pesata sbagliata falsa tendenza e obiettivo per settimane: deve potersi correggere. */
export function WeighIns({ weights }: { weights: BodyweightEntry[] }) {
  const [open, setOpen] = useState<BodyweightEntry | 'nuova' | null>(null);
  const [all, setAll] = useState(false);
  const list = [...weights].sort((a, b) => b.date.localeCompare(a.date));
  return (
    <section className="stack" aria-label="Pesate">
      <h2>Pesate</h2>
      {list.length > 0 && (
        <ul className="list">
          {(all ? list : list.slice(0, SHOWN)).map((w) => (
            <li key={w.date}>
              <button type="button" className="list-item entry" onClick={() => setOpen(w)}><span>{long(w.date)}</span><b>{formatKg(w.kg)} kg</b></button>
            </li>
          ))}
        </ul>
      )}
      {!all && list.length > SHOWN && <button type="button" className="link plain" onClick={() => setAll(true)}>Mostra tutte ({list.length})</button>}
      <button type="button" className="btn" onClick={() => setOpen('nuova')}>Aggiungi una pesata</button>
      {open && <WeighInSheet entry={open === 'nuova' ? null : open} weights={weights} onClose={() => setOpen(null)} />}
    </section>
  );
}
