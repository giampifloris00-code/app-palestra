import { exportBackup, saveSettings } from '../../db/repositories';
import { dayKey } from '../../domain/dates';
import { shareFile } from '../../platform/share';

/** `false` se l'utente ha annullato: in quel caso il backup non risulta fatto. */
export async function doBackup(): Promise<boolean> {
  const now = Date.now();
  const text = JSON.stringify(await exportBackup(now));
  if ((await shareFile(`palestra-backup-${dayKey(now)}.json`, text)) === 'cancelled') return false;
  await saveSettings({ lastBackupAt: now });
  return true;
}
