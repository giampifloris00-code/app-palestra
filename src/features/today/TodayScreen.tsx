import { capitalize } from '../../domain/labels';
import { dayKey } from '../../domain/dates';
import { useNow } from '../../ui/useNow';
import { BackupReminder } from './BackupReminder';
import { CaloriesCard } from './CaloriesCard';
import { StartCard } from './StartCard';
import { BodyweightCard } from './BodyweightCard';

export function TodayScreen() {
  const now = useNow(60_000); // l'app può restare aperta fino al giorno dopo
  const today = dayKey(now);
  const date = new Date(now).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
  return (
    <main className="screen">
      <header className="screen-head">
        <h1>{capitalize(date)}</h1>
        <a className="icon-btn" href="#/impostazioni" aria-label="Impostazioni">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.3 2h3.4l.5 2.6 1.7.7 2.2-1.5 2.4 2.4-1.5 2.2.7 1.7 2.6.5v3.4l-2.6.5-.7 1.7 1.5 2.2-2.4 2.4-2.2-1.5-1.7.7-.5 2.6h-3.4l-.5-2.6-1.7-.7-2.2 1.5-2.4-2.4L5 16.2l-.7-1.7-2.6-.5v-3.4l2.6-.5L5 8.4 3.5 6.2l2.4-2.4 2.2 1.5 1.7-.7zM12 8.5a3.5 3.5 0 100 7 3.5 3.5 0 000-7z" /></svg>
        </a>
      </header>
      <StartCard />
      <CaloriesCard today={today} />
      <BodyweightCard key={today} today={today} />
      <BackupReminder />
    </main>
  );
}
