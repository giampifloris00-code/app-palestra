import { closeRest } from './session';
import type { Exercise, Rest, Settings, Target, Workout } from './types';

export function restDuration(target: Target | null, exercise: Exercise, settings: Settings): number {
  const main = exercise.disciplines.some((d) => d === 'sbd' || d === 'streetlifting');
  return target?.restSeconds ?? exercise.restSeconds ?? (main ? settings.restMainSeconds : settings.restOtherSeconds);
}

/** Si basa sull'orario di fine, quindi resta corretto anche se l'app è stata sospesa. */
export function restState(rest: Rest | null, now: number): { status: 'none' | 'running' | 'done'; remainingSeconds: number } {
  if (!rest) return { status: 'none', remainingSeconds: 0 };
  const remainingSeconds = Math.max(0, Math.ceil((rest.endsAt - now) / 1000));
  return { status: remainingSeconds > 0 ? 'running' : 'done', remainingSeconds };
}

export function adjustRest(w: Workout, deltaSeconds: number, now: number): Workout {
  if (!w.rest) return w;
  const endsAt = Math.max(now, Math.max(now, w.rest.endsAt) + deltaSeconds * 1000);
  return { ...w, rest: { ...w.rest, endsAt } };
}

export function skipRest(w: Workout, now: number): Workout {
  return closeRest(w, now);
}
