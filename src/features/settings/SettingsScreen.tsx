import { getSettings, saveSettings } from '../../db/repositories';
import { formatKg } from '../../domain/numbers';
import type { Settings, Sex } from '../../domain/types';
import { BackupPanel } from './BackupPanel';
import { NumberField } from '../../ui/NumberField';
import { useDocument } from '../../ui/useDocument';

const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25, 1, 0.5, 0.25];

export function SettingsScreen() {
  // Si salvano solo i campi di questa pagina: altri (backup) li aggiorna chi li gestisce.
  const [s, update] = useDocument<Settings>('settings', getSettings, ({ sex, restMainSeconds, restOtherSeconds, barKg, platesKg }) =>
    saveSettings({ sex, restMainSeconds, restOtherSeconds, barKg, platesKg }));
  if (!s) return <main className="screen" />;
  const set = (patch: Partial<Settings>) => update((x) => ({ ...x, ...patch }));
  return (
    <main className="screen">
      <header className="screen-head"><a className="back" href="#/oggi">Oggi</a></header>
      <h1>Impostazioni</h1>
      <BackupPanel />
      <section className="card" aria-label="Recupero">
        <h2>Recupero</h2>
        <div className="grid2">
          <NumberField label="Recupero fondamentali" unit="s" integer required min={5} max={3600} value={s.restMainSeconds}
            onChange={(v) => set({ restMainSeconds: v! })} />
          <NumberField label="Recupero altri esercizi" unit="s" integer required min={5} max={3600} value={s.restOtherSeconds}
            onChange={(v) => set({ restOtherSeconds: v! })} />
        </div>
        <p className="muted small">Una scheda o un esercizio possono avere un recupero diverso.</p>
      </section>
      <section className="card" aria-label="Bilanciere e dischi">
        <h2>Bilanciere e dischi</h2>
        <NumberField label="Bilanciere" unit="kg" required min={1} max={50} value={s.barKg} onChange={(v) => set({ barKg: v! })} />
        <fieldset>
          <legend>Dischi disponibili (kg)</legend>
          <div className="chips">
            {PLATES.map((p) => (
              <label key={p} className="chip">
                <input type="checkbox" checked={s.platesKg.includes(p)}
                  onChange={() => set({ platesKg: PLATES.filter((x) => (x === p ? !s.platesKg.includes(x) : s.platesKg.includes(x))) })} />
                {formatKg(p)}
              </label>
            ))}
          </div>
        </fieldset>
      </section>
      <section className="card" aria-label="Profilo">
        <h2>Punteggio DOTS</h2>
        <label className="field">Sesso
          <select value={s.sex ?? ''} onChange={(e) => set({ sex: (e.target.value || null) as Sex | null })}>
            <option value="">Non indicato</option><option value="M">Uomo</option><option value="F">Donna</option>
          </select>
        </label>
        <p className="muted small">La formula usa coefficienti diversi per uomini e donne.</p>
      </section>
      <section className="card" aria-label="Fonti dei dati">
        <h2>Fonti dei dati</h2>
        <p className="muted small">Alimenti di base: USDA FoodData Central, dominio pubblico, con i carboidrati al netto delle fibre come sulle etichette italiane.</p>
        <p className="muted small">Prodotti confezionati: <a href="https://world.openfoodfacts.org" target="_blank" rel="noreferrer">Open Food Facts</a>,
          licenza ODbL. Sono inseriti da volontari e possono contenere errori. A loro arrivano solo le parole cercate o il codice a barre.</p>
      </section>
    </main>
  );
}
