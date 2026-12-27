import { useEffect, useRef } from 'react';
import { adjustRest, restState, skipRest } from '../../domain/rest';
import { playRestDone } from '../../platform/sound';
import { useNow } from '../../ui/useNow';
import { useActiveWorkout } from './ActiveWorkout';

/** Oltre questo ritardo l'app era sospesa: suonare non servirebbe più. */
const LATE_MS = 2_000;
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export function RestBar() {
  const { workout, update } = useActiveWorkout();
  const now = useNow(250);
  const rest = workout?.rest ?? null;
  // Il tick può essere più vecchio della conferma appena data.
  const at = Math.max(now, rest?.startedAt ?? 0);
  const { status, remainingSeconds } = restState(rest, at);
  const wasRunning = useRef(false);

  useEffect(() => {
    if (status === 'done' && wasRunning.current && rest && document.visibilityState === 'visible' && Date.now() - rest.endsAt < LATE_MS)
      playRestDone();
    wasRunning.current = status === 'running';
  }, [status, rest]);

  if (!rest) return null;
  const total = Math.max(1, rest.endsAt - rest.startedAt);
  const share = Math.min(1, Math.max(0, (rest.endsAt - at) / total));

  return (
    <aside className="restbar" data-done={status === 'done' || undefined} aria-label="Recupero">
      <div className="restbar-fill" style={{ transform: `scaleX(${share})` }} />
      {status === 'running'
        ? <strong className="restbar-time" role="timer">{clock(remainingSeconds)}</strong>
        : <strong className="restbar-done" role="status">Recupero finito</strong>}
      <div className="restbar-actions">
        {status === 'running' && (
          <button type="button" aria-label="−15 s" onClick={() => update((w) => adjustRest(w, -15, Date.now()))}>−15</button>
        )}
        <button type="button" aria-label="+15 s" onClick={() => update((w) => adjustRest(w, 15, Date.now()))}>+15</button>
        <button type="button" onClick={() => update((w) => skipRest(w, Date.now()))}>{status === 'running' ? 'Salta' : 'Chiudi'}</button>
      </div>
    </aside>
  );
}
