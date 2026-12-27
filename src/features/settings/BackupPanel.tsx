import { useLiveQuery } from 'dexie-react-hooks';
import { useState, type ChangeEvent } from 'react';
import { getSettings, restoreBackup } from '../../db/repositories';
import { parseBackup, type ParseResult } from '../../domain/backup';
import { ConfirmSheet } from '../../ui/Sheet';
import { doBackup } from './doBackup';

const RESTORED = 'app-palestra:ripristinato';
const DAY = 86_400_000;

function ago(at: number | null): string {
  if (at === null) return 'mai fatto';
  const days = Math.floor((Date.now() - at) / DAY);
  return days <= 0 ? 'oggi' : days === 1 ? 'ieri' : `${days} giorni fa`;
}
const date = (at: number) => new Date(at).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function describe(p: Extract<ParseResult, { ok: true }>): string {
  const { workouts, templates, firstAt, lastAt, diaryDays } = p.summary;
  const period = firstAt === null ? '' : firstAt === lastAt ? ` del ${date(firstAt)}` : ` dal ${date(firstAt)} al ${date(lastAt!)}`;
  return `Il file contiene ${count(workouts, 'allenamento', 'allenamenti')}${period}, ${count(templates, 'scheda', 'schede')} e ${count(diaryDays, 'giorno', 'giorni')} di diario alimentare. ` +
    'I dati che hai ora vengono sostituiti, compreso un eventuale allenamento in corso.';
}

export function BackupPanel() {
  const settings = useLiveQuery(getSettings);
  const [error, setError] = useState('');
  const [parsed, setParsed] = useState<Extract<ParseResult, { ok: true }> | null>(null);
  const [restored] = useState(() => {
    const flag = sessionStorage.getItem(RESTORED) !== null;
    sessionStorage.removeItem(RESTORED);
    return flag;
  });

  const choose = async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    setError('');
    const result = parseBackup(await file.text());
    input.value = ''; // permette di riscegliere lo stesso file
    if (result.ok) setParsed(result);
    else setError(result.reason);
  };

  const restore = async () => {
    try {
      await restoreBackup(parsed!.backup);
      sessionStorage.setItem(RESTORED, '1');
      window.location.reload();
    } catch {
      setParsed(null);
      setError('Il ripristino non è riuscito. I dati che avevi sono rimasti com’erano.');
    }
  };

  return (
    <section className="card" aria-label="Backup">
      <h2>Backup</h2>
      {restored && <p className="record" role="status">Dati ripristinati.</p>}
      <p className="muted">
        I dati stanno solo su questo telefono. Salva il file in File o iCloud Drive: se l’app viene cancellata, è l’unico modo per ritrovarli.
      </p>
      <p>Ultimo backup: {ago(settings?.lastBackupAt ?? null)}</p>
      <button type="button" className="btn primary"
        onClick={() => void doBackup().catch(() => setError('Il backup non è riuscito. Riprova.'))}>Fai il backup</button>
      <label className="btn file-btn">
        Ripristina da un file
        <input type="file" accept=".json,application/json,text/plain" aria-label="Scegli un file di backup" onChange={(e) => void choose(e)} />
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      {parsed && (
        <ConfirmSheet title="Ripristinare questi dati?" confirm="Ripristina" danger text={describe(parsed)}
          onClose={() => setParsed(null)} onConfirm={() => void restore()} />
      )}
    </section>
  );
}
