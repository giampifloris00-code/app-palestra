import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { diaryDayCount, finishedWorkouts, getSettings } from '../../db/repositories';
import { backupDue } from '../../domain/backup';
import { doBackup } from '../settings/doBackup';

export function BackupReminder() {
  const [failed, setFailed] = useState(false);
  const data = useLiveQuery(async () => ({ settings: await getSettings(), count: (await finishedWorkouts()).length + (await diaryDayCount()) }));
  if (!data || !backupDue(data.settings, data.count, Date.now())) return null;
  const days = data.settings.lastBackupAt === null ? null : Math.floor((Date.now() - data.settings.lastBackupAt) / 86_400_000);
  return (
    <section className="card" aria-label="Promemoria backup">
      <p>{days === null ? 'Non hai ancora fatto un backup.' : `L’ultimo backup è di ${days} giorni fa.`} <span className="muted">I dati stanno solo su questo telefono.</span></p>
      <button type="button" className="btn" onClick={() => { setFailed(false); void doBackup().catch(() => setFailed(true)); }}>Fai il backup</button>
      {failed && <p className="error" role="alert">Il backup non è riuscito. Riprova.</p>}
    </section>
  );
}
