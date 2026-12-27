import { useActiveWorkout } from '../features/workout/ActiveWorkout';

/** Aggiornare ricarica l'app: mai mentre c'è una sessione aperta o non si sa ancora. */
export function UpdateBanner({ ready, onUpdate }: { ready: boolean; onUpdate(): void }) {
  const { workout } = useActiveWorkout();
  if (!ready || workout !== null) return null;
  return (
    <aside className="update" aria-label="Aggiornamento">
      <p>È pronta una nuova versione.</p>
      <button type="button" className="btn primary small-btn" onClick={onUpdate}>Aggiorna</button>
    </aside>
  );
}
