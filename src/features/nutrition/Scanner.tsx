import { useEffect, useRef, useState, type FormEvent } from 'react';
import { foodByBarcode, saveFood } from '../../db/repositories';
import { normalizeBarcode } from '../../domain/barcode';
import { toFood } from '../../domain/nutrition';
import type { Food, FoodDraft } from '../../domain/types';
import { OffError, productByBarcode } from '../../platform/openFoodFacts';
import { frameOf, openCamera, readBarcode } from '../../platform/scanner';
import { trySave } from '../../ui/saveError';
import { Sheet } from '../../ui/Sheet';
import { blankFood, FoodEditor } from './FoodEditor';
import { offMessage, problemOf } from './texts';

const EVERY_MS = 150;

/** Accende la fotocamera finché è sullo schermo; smontarla è l'unico modo in cui si ferma, quindi si ferma sempre. */
function Camera({ onCode, onError, onHidden }: { onCode(code: string): void; onError(text: string): void; onHidden(): void }) {
  const video = useRef<HTMLVideoElement>(null);
  const handlers = useRef({ onCode, onError, onHidden });
  handlers.current = { onCode, onError, onHidden };

  useEffect(() => {
    let live = true;
    let timer: ReturnType<typeof setTimeout>;
    const canvas = document.createElement('canvas');
    const camera = openCamera(video.current!);
    const look = async () => {
      const image = video.current && frameOf(video.current, canvas);
      const code = image ? await readBarcode(image) : null;
      if (!live) return;
      if (code) return handlers.current.onCode(code);
      timer = setTimeout(() => void run(), EVERY_MS);
    };
    const run = () => look().catch(() => { if (live) handlers.current.onError('Il lettore di codici non si è avviato. Scrivi il codice qui sotto.'); });
    camera.then(() => { if (live) void run(); }, (e: unknown) => {
      if (!live) return;
      const denied = e instanceof DOMException && e.name === 'NotAllowedError';
      handlers.current.onError(denied
        ? 'La fotocamera non è permessa. Su iPhone: Impostazioni, App, Safari, Fotocamera, Consenti. Intanto puoi scrivere il codice.'
        : 'La fotocamera non è disponibile. Puoi scrivere il codice.');
    });
    const hidden = () => { if (document.visibilityState === 'hidden') handlers.current.onHidden(); };
    document.addEventListener('visibilitychange', hidden);
    return () => {
      live = false;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', hidden);
      // Anche se si stava ancora aprendo.
      camera.then((c) => c.stop(), () => {});
    };
  }, []);

  return (
    <div className="camera">
      <video ref={video} playsInline muted aria-label="Fotocamera" />
      <i aria-hidden="true" />
    </div>
  );
}

type State =
  | { step: 'camera' } | { step: 'pausa' } | { step: 'senza'; text: string } | { step: 'ricerca'; code: string }
  | { step: 'errore'; code: string; text: string } | { step: 'completa'; draft: FoodDraft; reason: string };

export function Scanner({ onFood, onClose }: { onFood(food: Food): void; onClose(): void }) {
  const [state, setState] = useState<State>({ step: 'camera' });
  const [typed, setTyped] = useState('');
  const [wrong, setWrong] = useState(false);
  const live = useRef(true);
  useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);

  const lookUp = async (code: string) => {
    setState({ step: 'ricerca', code });
    const own = await foodByBarcode(code);
    if (!live.current) return;
    if (own) return onFood(own);
    try {
      const result = await productByBarcode(code);
      if (!live.current) return;
      const food = toFood(result.draft);
      const reason = problemOf(result);
      if (reason || !food) return setState({ step: 'completa', draft: result.draft, reason: reason ?? '' });
      if (await trySave(food.id, () => saveFood(food))) onFood(food);
    } catch (e) {
      if (!live.current) return;
      if (e instanceof OffError && e.kind === 'assente')
        setState({ step: 'completa', draft: blankFood('', code), reason: 'Questo prodotto non è in Open Food Facts: copia i dati dall’etichetta, la prossima volta lo riconosco.' });
      else setState({ step: 'errore', code, text: offMessage(e) });
    }
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const code = normalizeBarcode(typed);
    setWrong(!code);
    if (code) void lookUp(code);
  };

  if (state.step === 'completa')
    return (
      <Sheet title="Controlla il prodotto" onClose={onClose}>
        <FoodEditor draft={state.draft} reason={state.reason} onSaved={onFood} onCancel={onClose} />
      </Sheet>
    );
  return (
    <Sheet title="Scansiona un codice" onClose={onClose}>
      {state.step === 'camera' && (
        <Camera onCode={(code) => void lookUp(code)} onError={(text) => setState({ step: 'senza', text })} onHidden={() => setState({ step: 'pausa' })} />
      )}
      {state.step === 'pausa' && <button type="button" className="btn primary" onClick={() => setState({ step: 'camera' })}>Riprendi</button>}
      {state.step === 'senza' && <p className="error" role="alert">{state.text}</p>}
      {state.step === 'ricerca' && <p role="status">Cerco il codice {state.code}…</p>}
      {state.step === 'errore' && (
        <>
          <p className="error" role="alert">{state.text}</p>
          <div className="row">
            <button type="button" className="btn" onClick={() => setState({ step: 'completa', draft: blankFood('', state.code), reason: 'Copia i dati dall’etichetta.' })}>Scrivi i dati</button>
            <button type="button" className="btn primary" onClick={() => void lookUp(state.code)}>Riprova</button>
          </div>
        </>
      )}
      <form className="row end" onSubmit={submit}>
        <label className="field">Codice a barre
          <input className="text" inputMode="numeric" autoComplete="off" value={typed} onChange={(e) => { setTyped(e.target.value); setWrong(false); }} />
        </label>
        <button type="submit" className="btn" disabled={state.step === 'ricerca'}>Cerca codice</button>
      </form>
      {wrong && <p className="error" role="alert">Il codice non è valido: ricontrolla le cifre sotto le barre.</p>}
    </Sheet>
  );
}
