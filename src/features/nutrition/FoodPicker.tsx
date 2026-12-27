import { useLiveQuery } from 'dexie-react-hooks';
import { useRef, useState, type ReactNode } from 'react';
import { db } from '../../db/db';
import { saveFood } from '../../db/repositories';
import { dayKey } from '../../domain/dates';
import { frequentFoods, searchFoods } from '../../domain/diary';
import { toFood } from '../../domain/nutrition';
import type { Food, FoodDraft } from '../../domain/types';
import { searchProducts, type OffResult } from '../../platform/openFoodFacts';
import { trySave } from '../../ui/saveError';
import { Sheet } from '../../ui/Sheet';
import { blankFood, FoodEditor } from './FoodEditor';
import { Scanner } from './Scanner';
import { foodDetail, offMessage, problemOf } from './texts';
import { useFoods } from './useFoods';

const MAX_SHOWN = 40;

type Online = { state: 'ricerca' } | { state: 'errore'; text: string } | { state: 'risultati'; list: OffResult[] };

function Row({ food, detail, onPick }: { food: Pick<Food, 'name'>; detail: string; onPick(): void }) {
  return (
    <li><button type="button" className="list-item" onClick={onPick}><span>{food.name}<small>{detail}</small></span></button></li>
  );
}

/** Ricerca di un alimento: sul telefono mentre si scrive, su Open Food Facts solo al tocco. */
export function FoodPicker({ onPick, exclude, children }: { onPick(food: Food, grams?: number): void; exclude?: string; children?: ReactNode }) {
  const foods = useFoods();
  const entries = useLiveQuery(() => db.diary.toArray());
  const [query, setQuery] = useState('');
  const [online, setOnline] = useState<Online | null>(null);
  const [editing, setEditing] = useState<{ draft: FoodDraft; reason: string | null } | null>(null);
  const [scanning, setScanning] = useState(false);
  /** Numero dell'ultima ricerca: una risposta in ritardo non deve sostituire quella nuova. */
  const request = useRef(0);
  if (!foods || !entries) return null;

  const text = query.trim();
  const change = (t: string) => { setQuery(t); setOnline(null); request.current++; };
  const found = searchFoods(foods.all, text).filter((f) => f.id !== exclude);
  const frequent = frequentFoods(entries, dayKey(Date.now())).flatMap((x) => {
    const food = foods.byId.get(x.foodId);
    return food && food.id !== exclude ? [{ food, grams: x.grams }] : [];
  });

  const searchOnline = async () => {
    const id = ++request.current;
    setOnline({ state: 'ricerca' });
    const result = await searchProducts(text).then(
      (list): Online => ({ state: 'risultati', list }), (e: unknown): Online => ({ state: 'errore', text: offMessage(e) }));
    if (id === request.current) setOnline(result);
  };
  const pickOnline = async (r: OffResult) => {
    const own = foods.byId.get(r.draft.id);
    if (own) return onPick(own); // può essere stato corretto a mano
    const reason = problemOf(r);
    const food = toFood(r.draft);
    if (reason || !food) return setEditing({ draft: r.draft, reason });
    if (await trySave(food.id, () => saveFood(food))) onPick(food);
  };

  return (
    <div className="stack">
      <div className="row">
        <input className="search" type="search" aria-label="Cerca un alimento" placeholder="Cerca un alimento" enterKeyHint="done"
          value={query} onChange={(e) => change(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
        <button type="button" className="btn scan" onClick={() => setScanning(true)}>Scansiona</button>
      </div>
      {text === '' ? (
        <>
          {children}
          {frequent.length > 0 && (
            <section className="stack" aria-label="Frequenti">
              <h2>Frequenti</h2>
              <ul className="list">
                {frequent.slice(0, MAX_SHOWN).map(({ food, grams }) => <Row key={food.id} food={food} detail={foodDetail(food)} onPick={() => onPick(food, grams)} />)}
              </ul>
            </section>
          )}
        </>
      ) : (
        <>
          {found.length > 0
            ? <ul className="list">{found.slice(0, MAX_SHOWN).map((f) => <Row key={f.id} food={f} detail={foodDetail(f)} onPick={() => onPick(f)} />)}</ul>
            : <p className="empty">Nessun alimento sul telefono con questo nome.</p>}
          {online?.state === 'risultati' && (
            <section className="stack" aria-label="Confezionati">
              <h2>Confezionati</h2>
              {online.list.length === 0
                ? <p className="empty">Nessun prodotto trovato.</p>
                : <ul className="list">{online.list.map((r) => {
                  const own = foods.byId.get(r.draft.id);
                  const food = own ?? toFood(r.draft);
                  return <Row key={r.draft.id} food={own ?? r.draft} onPick={() => void pickOnline(r)}
                    detail={food ? foodDetail(food) : [r.draft.brand, 'dati da completare'].filter(Boolean).join(' · ')} />;
                })}</ul>}
              <p className="muted small">Dati di <a href="https://world.openfoodfacts.org" target="_blank" rel="noreferrer">Open Food Facts</a>, licenza ODbL.</p>
            </section>
          )}
          {online?.state === 'errore' && <p className="error" role="alert">{online.text}</p>}
          {online?.state !== 'risultati' && (
            <button type="button" className="btn" disabled={text.length < 2 || online?.state === 'ricerca'} onClick={() => void searchOnline()}>
              {online?.state === 'ricerca' ? 'Ricerca in corso…' : 'Cerca tra i confezionati'}
            </button>
          )}
          <button type="button" className="btn" onClick={() => setEditing({ draft: blankFood(text), reason: null })}>Crea “{text}”</button>
        </>
      )}
      {scanning && <Scanner onClose={() => setScanning(false)} onFood={(food) => { setScanning(false); onPick(food); }} />}
      {editing && (
        <Sheet title={editing.reason ? 'Controlla il prodotto' : 'Nuovo alimento'} onClose={() => setEditing(null)}>
          <FoodEditor draft={editing.draft} reason={editing.reason} onCancel={() => setEditing(null)}
            onSaved={(food) => { setEditing(null); onPick(food); }} />
        </Sheet>
      )}
    </div>
  );
}
