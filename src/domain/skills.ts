import { countingSets } from './history';
import type { Exercise, Skill, SkillProgress, Workout } from './types';

export interface SkillStatus {
  level: number;
  target: { sets: number; amount: number };
  bestAmount: number;
  /** Il traguardo è raggiunto in una sola sessione: l'avanzamento resta una scelta dell'utente. */
  canAdvance: boolean;
  completed: boolean;
}

export function skillStatus(
  skill: Skill, progress: SkillProgress | undefined, workouts: Workout[], exercises: Exercise[],
): SkillStatus {
  const last = skill.levels.length - 1;
  const level = Math.min(progress?.level ?? 0, last);
  const { exerciseId, sets, amount } = skill.levels[level]!;
  const target = progress?.targets[level] ?? { sets, amount };
  const holds = exercises.find((e) => e.id === exerciseId)?.measure === 'hold_seconds';
  const sessions = workouts.map((w) => countingSets(w, exerciseId).map((s) => (holds ? s.seconds : s.reps) ?? 0));
  const reached = sessions.some((s) => s.filter((x) => x >= target.amount).length >= target.sets);
  return {
    level, target, bestAmount: Math.max(0, ...sessions.flat()),
    canAdvance: reached && level < last, completed: reached && level === last,
  };
}
