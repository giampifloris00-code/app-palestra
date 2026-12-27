import type { Program } from '../data/programs';
import type { Template } from './types';

const nameOf = (p: Program, i: number) => `${p.name} · ${i + 1} ${p.days[i]!.name}`;

/** Una scheda per giorno. Sono copie: da qui in poi appartengono all'utente, che le modifica come vuole. */
export function templatesOf(p: Program, now: number): Template[] {
  return p.days.map((day, i) => ({
    id: crypto.randomUUID(), name: nameOf(p, i), updatedAt: now,
    exercises: day.rows.map((row) => ({ id: crypto.randomUUID(), superset: null, ...row })),
  }));
}

export function alreadyAdded(p: Program, templates: Template[]): boolean {
  const names = new Set(p.days.map((_, i) => nameOf(p, i)));
  return templates.some((t) => names.has(t.name));
}
