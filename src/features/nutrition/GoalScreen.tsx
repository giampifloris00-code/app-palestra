import { useState } from 'react';
import { saveBodyweight, saveProfile, saveSettings } from '../../db/repositories';
import { dayKey } from '../../domain/dates';
import { energyOn, MAX_LOSS_RATE, type Expenditure } from '../../domain/energy';
import { formatEstimate, formatKg, formatWhole } from '../../domain/numbers';
import type { Activity, NutritionProfile, Sex } from '../../domain/types';
import { NumberField } from '../../ui/NumberField';
import { go } from '../../ui/route';
import { trySave } from '../../ui/saveError';
import { useNow } from '../../ui/useNow';
import { useEnergyData } from './useEnergy';

const ACTIVITIES: [Activity, string][] = [
  [1.2, 'Seduto quasi tutto il giorno, 0-1 allenamenti'], [1.375, 'Seduto, 2-3 allenamenti a settimana'],
  [1.55, 'In movimento, oppure 4-5 allenamenti'], [1.725, 'Lavoro fisico e allenamenti frequenti'],
];
const GOALS = [['perdere', 'Perdere peso'], ['mantenere', 'Mantenere'], ['aumentare', 'Aumentare']] as const;
const RATES = { perdere: [0.0025, 0.005, 0.0075, MAX_LOSS_RATE], aumentare: [0.001, 0.0025, 0.005], mantenere: [] };
const percent = (r: number) => `${(r * 100).toLocaleString('it-IT', { maximumFractionDigits: 2 })}%`;
/** Le stime di consumo non meritano più precisione di così. */
export const tens = (kcal: number) => formatWhole(Math.round(kcal / 10) * 10);

type Draft = Omit<NutritionProfile, 'birthYear' | 'heightCm'> & { birthYear: number | null; heightCm: number | null };
const START: Draft = {
  id: 'profilo', birthYear: null, heightCm: null, activity: 1.375, goal: 'mantenere', weeklyRate: 0.005, proteinPerKg: 2, fatPerKg: 0.9,
};

const longDate = (key: string) => new Date(`${key}T12:00:00`).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' });
const from = (key: string) => (/-(08|11)$/.test(key) ? `Dall’${longDate(key)}` : `Dal ${longDate(key)}`);
const to = (key: string) => (/-(08|11)$/.test(key) ? `all’${longDate(key)}` : `al ${longDate(key)}`);
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function Basis({ e }: { e: Expenditure }) {
  const missing = e.missing.join(' e ');
  if (e.basis === 'dati')
    return (
      <>
        <p>{from(e.from)} {to(e.to)}: {plural(e.completeDays, 'giorno completo', 'giorni completi')}, {plural(e.weighIns, 'pesata', 'pesate')}.</p>
        <p className="muted small">Calcolato da quanto hai mangiato e da come è cambiato il peso. Si aggiorna ogni lunedì, al massimo di 150 kcal.
          {missing && ` Per il prossimo aggiornamento servono ancora ${missing}.`}</p>
      </>
    );
  return (
    <>
      <p>Per ora viene da una formula, uguale per tutti.</p>
      <p className="muted small">
        {missing ? `Per calcolarlo sui tuoi dati servono ancora ${missing}, nell’arco di tre settimane.` : 'I dati bastano: da lunedì si calcola su di te.'}
      </p>
    </>
  );
}

export function GoalScreen() {
  const today = dayKey(useNow(60_000));
  const data = useEnergyData();
  const [edited, setEdited] = useState<Draft | null>(null);
  const [sex, setSex] = useState<Sex | null>(null);
  const [kg, setKg] = useState<number | null>(null);
  const [invalid, setInvalid] = useState<Record<string, boolean>>({});
  if (!data) return <main className="screen" />;

  const p = edited ?? data.profile ?? START;
  const set = (patch: Partial<Draft>) => setEdited({ ...p, ...patch });
  const mark = (key: string) => (x: boolean) => setInvalid((v) => (v[key] === x ? v : { ...v, [key]: x }));
  const wrong = Object.values(invalid).some(Boolean);
  const profile = p.birthYear !== null && p.heightCm !== null && !wrong ? { ...p, birthYear: p.birthYear, heightCm: p.heightCm } : null;
  const weights = data.weights.length > 0 || kg === null ? data.weights : [{ date: today, kg }];
  const energy = energyOn({ ...data, profile, sex: data.sex ?? sex, weights }, today);
  const rates = RATES[p.goal];

  const save = async () => {
    if (!profile || !energy) return;
    const ok = await trySave('profilo', async () => {
      if (!data.sex && sex) await saveSettings({ sex });
      if (data.weights.length === 0 && kg !== null) await saveBodyweight({ date: today, kg });
      await saveProfile(profile);
    });
    if (ok) go('/nutrizione');
  };

  return (
    <main className="screen">
      <header className="screen-head"><a className="back" href="#/nutrizione">Diario</a></header>
      <h1>Obiettivo</h1>
      {energy && (
        <>
          <section className="card" aria-label="Obiettivo di oggi">
            <h2>Obiettivo di oggi</h2>
            <p className="macros">
              <strong>{formatWhole(energy.target.kcal)} kcal</strong>
              <span>Proteine {formatWhole(energy.target.protein)} g</span><span>Carb. {formatWhole(energy.target.carbs)} g</span>
              <span>Grassi {formatWhole(energy.target.fat)} g</span><span>Fibre {formatWhole(energy.target.fiber)} g</span>
            </p>
            {energy.target.limited && (
              <p className="notice">Il ritmo scelto chiederebbe meno calorie del tuo metabolismo basale stimato: l’obiettivo si ferma lì, e il peso scenderà più piano.</p>
            )}
            {energy.target.carbs === 0 && <p className="notice">Proteine e grassi da soli riempiono l’obiettivo: abbassane uno.</p>}
          </section>
          <section className="card" aria-label="Consumo">
            <h2>Consumo stimato</h2>
            <p><strong className="big">{tens(energy.expenditure.kcal)} kcal</strong> al giorno</p>
            <Basis e={energy.expenditure} />
            <p className="muted small">Allenamenti compresi: le loro calorie non si aggiungono.</p>
          </section>
        </>
      )}
      <section className="card" aria-label="I tuoi dati">
        <h2>I tuoi dati</h2>
        {!data.sex && (
          <label className="field">Sesso
            <select value={sex ?? ''} onChange={(e) => setSex((e.target.value || null) as Sex | null)}>
              <option value="">Scegli</option><option value="M">Uomo</option><option value="F">Donna</option>
            </select>
          </label>
        )}
        {data.weights.length === 0 && <NumberField label="Peso di oggi" unit="kg" min={20} max={400} value={kg} onChange={setKg} onInvalid={mark('kg')} />}
        <div className="grid2">
          <NumberField label="Anno di nascita" integer min={1920} max={Number(today.slice(0, 4)) - 14} value={p.birthYear} placeholder="1995"
            onChange={(birthYear) => set({ birthYear })} onInvalid={mark('anno')} />
          <NumberField label="Altezza" unit="cm" integer min={120} max={230} value={p.heightCm} onChange={(heightCm) => set({ heightCm })} onInvalid={mark('altezza')} />
        </div>
        <label className="field">Attività
          <select value={p.activity} onChange={(e) => set({ activity: Number(e.target.value) as Activity })}>
            {ACTIVITIES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <p className="muted small">Serve solo all’inizio: poi il consumo si calcola sui tuoi dati.</p>
      </section>
      <section className="card" aria-label="Cosa vuoi ottenere">
        <h2>Cosa vuoi ottenere</h2>
        <div className="chips" role="radiogroup" aria-label="Obiettivo">
          {GOALS.map(([id, label]) => (
            <label key={id} className="chip">
              <input type="radio" name="obiettivo" checked={p.goal === id}
                onChange={() => set({ goal: id, weeklyRate: id === 'aumentare' ? 0.0025 : 0.005 })} />{label}
            </label>
          ))}
        </div>
        {rates.length > 0 && (
          <fieldset>
            <legend>Ritmo</legend>
            <div className="chips">
              {rates.map((r) => (
                <label key={r} className="chip">
                  <input type="radio" name="ritmo" checked={p.weeklyRate === r} onChange={() => set({ weeklyRate: r })} />{percent(r)}
                </label>
              ))}
            </div>
            <p className="muted small">
              {percent(p.weeklyRate)} del peso{energy && `, circa ${formatEstimate(p.weeklyRate * energy.kg)} kg a settimana`}.
              {p.goal === 'perdere' ? ' Più è lento, meno forza si perde.' : ' Più è lento, meno grasso si accumula.'}
            </p>
          </fieldset>
        )}
        <div className="grid2">
          <NumberField label="Proteine" unit="g/kg" required min={1} max={3} value={p.proteinPerKg} onChange={(v) => v !== null && set({ proteinPerKg: v })} onInvalid={mark('proteine')} />
          <NumberField label="Grassi" unit="g/kg" required min={0.5} max={1.5} value={p.fatPerKg} onChange={(v) => v !== null && set({ fatPerKg: v })} onInvalid={mark('grassi')} />
        </div>
        <p className="muted small">Consigliati: {formatKg(2)} g/kg di proteine e {formatKg(0.9)} di grassi. I carboidrati riempiono il resto.</p>
      </section>
      <button type="button" className="btn primary" disabled={!energy || (!edited && !sex && kg === null)} onClick={() => void save()}>Salva obiettivo</button>
      <p className="muted small">Sono stime per persone sane, non un parere medico.</p>
    </main>
  );
}
