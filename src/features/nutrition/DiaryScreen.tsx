import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { copyDay, entriesOf, isComplete, removeEntry, saveEntries, setComplete } from '../../db/repositories';
import { addDays, dayKey, daysBetween } from '../../domain/dates';
import { LOW_DAY_KCAL, MEALS } from '../../domain/diary';
import { capitalize } from '../../domain/labels';
import { forGrams, sum } from '../../domain/nutrition';
import { formatKg, formatWhole } from '../../domain/numbers';
import type { DiaryEntry, Meal } from '../../domain/types';
import { guardSave } from '../../ui/saveError';
import { ConfirmSheet } from '../../ui/Sheet';
import { useNow } from '../../ui/useNow';
import { FoodSheet } from './FoodSheet';
import { QuickSheet } from './QuickSheet';
import { SaveMealSheet } from './SaveMealSheet';
import { Summary } from './Summary';
import { useEnergy } from './useEnergy';
import { useFoods } from './useFoods';

export function dayTitle(date: string, today: string): string {
  const day = new Date(`${date}T12:00:00`);
  const near = { '-1': 'Ieri', 0: 'Oggi', 1: 'Domani' }[daysBetween(today, date)];
  if (near) return `${near}, ${day.toLocaleDateString('it-IT', { weekday: 'long' })} ${day.getDate()}`;
  return capitalize(day.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' }));
}

export const isDate = (x: string | undefined): x is string => x !== undefined && /^\d{4}-\d\d-\d\d$/.test(x) && !Number.isNaN(Date.parse(x));

function EntrySheet({ entry, onClose }: { entry: DiaryEntry; onClose(): void }) {
  const food = useFoods()?.byId.get(entry.foodId ?? '');
  const save = (patch: Partial<DiaryEntry>) => { guardSave(entry.id, () => saveEntries([{ ...entry, ...patch }])); onClose(); };
  const remove = () => { guardSave(entry.id, () => removeEntry(entry.id)); onClose(); };
  if (entry.grams === null)
    return <QuickSheet name={entry.name} nutrients={entry.nutrients} saveLabel="Salva" onClose={onClose} onRemove={remove}
      onSave={(name, nutrients) => save({ name, nutrients })} />;
  // I valori sono quelli salvati nella voce: correggere un alimento non cambia i giorni passati.
  const per100 = forGrams(entry.nutrients, 10_000 / entry.grams);
  return (
    <FoodSheet food={{ name: entry.name, brand: food?.brand ?? null, source: food?.source ?? 'proprio', portions: food?.portions ?? [], per100 }}
      grams={entry.grams} onClose={onClose} onRemove={remove} onSave={(grams) => save({ grams, nutrients: forGrams(per100, grams) })} />
  );
}

function MealSection(p: { meal: Meal; date: string; entries: DiaryEntry[]; canCopy: boolean; onOpen(e: DiaryEntry): void; onSaveMeal(): void }) {
  return (
    <section className="meal" aria-label={capitalize(p.meal)}>
      <header>
        <h2>{capitalize(p.meal)}</h2>
        <span className="muted">{formatWhole(sum(p.entries.map((e) => e.nutrients)).kcal)} kcal</span>
        <a className="icon-btn plus" href={`#/nutrizione/${p.date}/aggiungi/${p.meal}`} aria-label={`Aggiungi a ${p.meal}`}>+</a>
      </header>
      {p.entries.length > 0 && (
        <ul className="list">
          {p.entries.map((e) => (
            <li key={e.id}>
              <button type="button" className="list-item entry" onClick={() => p.onOpen(e)}>
                <span>{e.name}{e.grams !== null && <> <small>{formatKg(e.grams)} g</small></>}</span>
                <b>{formatWhole(e.nutrients.kcal)}<span className="sr-only"> kcal</span></b>
              </button>
            </li>
          ))}
        </ul>
      )}
      {p.entries.length > 0 && <button type="button" className="link plain" onClick={p.onSaveMeal}>Salva come pasto</button>}
      {p.canCopy && (
        <button type="button" className="link plain" onClick={() => guardSave('copia', () => copyDay(addDays(p.date, -1), p.date, p.meal))}>Copia da ieri</button>
      )}
    </section>
  );
}

export function DiaryScreen({ day }: { day: string | undefined }) {
  const today = dayKey(useNow(60_000));
  const date = isDate(day) ? day : today;
  const data = useLiveQuery(async () => ({
    entries: await entriesOf(date), before: await entriesOf(addDays(date, -1)), complete: await isComplete(date),
  }), [date]);
  const energy = useEnergy(date);
  const [open, setOpen] = useState<DiaryEntry | null>(null);
  const [saving, setSaving] = useState<Meal | null>(null);
  /** Giorno per cui si chiede conferma: a mezzanotte `date` può cambiare. */
  const [low, setLow] = useState<string | null>(null);
  if (!data) return <main className="screen" />;

  const { entries, before, complete } = data;
  const total = sum(entries.map((e) => e.nutrients));
  const copyable = MEALS.filter((m) => !entries.some((e) => e.meal === m) && before.some((e) => e.meal === m));
  const mark = (day: string, value: boolean) => guardSave(`completo ${day}`, () => setComplete(day, value));
  const link = (by: number) => `#/nutrizione/${addDays(date, by)}`;

  return (
    <main className="screen">
      <header className="pager">
        <a className="icon-btn" href={link(-1)} aria-label="Giorno precedente">‹</a>
        <h1 className="day-title">{dayTitle(date, today)}</h1>
        <a className="icon-btn" href={link(1)} aria-label="Giorno successivo">›</a>
      </header>
      <Summary total={total} energy={energy} />
      {MEALS.map((meal) => (
        <MealSection key={meal} meal={meal} date={date} entries={entries.filter((e) => e.meal === meal)} canCopy={copyable.includes(meal)}
          onOpen={setOpen} onSaveMeal={() => setSaving(meal)} />
      ))}
      {copyable.length > 1 && (
        <button type="button" className="btn" onClick={() => guardSave('copia', () => copyDay(addDays(date, -1), date))}>Copia tutto da ieri</button>
      )}
      {date <= today && (
        <>
          <button type="button" className="btn toggle" aria-pressed={complete}
            onClick={() => (!complete && total.kcal < LOW_DAY_KCAL ? setLow(date) : mark(date, !complete))}>Giornata completa</button>
          <p className="muted small">Segnala quando hai registrato tutto: solo le giornate complete servono a calcolare il tuo consumo.</p>
        </>
      )}
      <a className="btn" href="#/alimenti">Alimenti, ricette e pasti salvati</a>
      {low && (
        <ConfirmSheet title="La giornata è davvero completa?" confirm="È completa" onClose={() => setLow(null)}
          text={`Hai registrato solo ${formatWhole(total.kcal)} kcal. Se manca qualcosa, il consumo calcolato risulterebbe troppo basso.`}
          onConfirm={() => { mark(low, true); setLow(null); }} />
      )}
      {saving && <SaveMealSheet entries={entries.filter((e) => e.meal === saving)} onClose={() => setSaving(null)} />}
      {open && <EntrySheet entry={open} onClose={() => setOpen(null)} />}
    </main>
  );
}
