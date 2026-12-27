import { expect, test } from 'vitest';
import { PROGRAMS } from '../data/programs';
import { alreadyAdded, templatesOf } from './programs';

const p = PROGRAMS.find((x) => x.id === 'sbd-intermedio')!;

test('una scheda pronta diventa una scheda per giorno, in ordine anche alfabetico', () => {
  const list = templatesOf(p, 5);
  expect(list).toHaveLength(p.days.length);
  expect(list.map((t) => t.name)).toEqual([...list.map((t) => t.name)].sort((a, b) => a.localeCompare(b, 'it')));
  expect(list[0]!.name).toBe(`${p.name} · 1 ${p.days[0]!.name}`);
  expect(list[0]!.updatedAt).toBe(5);
  expect(list[0]!.exercises[0]).toMatchObject({ exerciseId: 'squat', sets: 4, min: 3, max: 5, rpe: 8, restSeconds: 180, superset: null });
  const ids = [...list.map((t) => t.id), ...list.flatMap((t) => t.exercises.map((e) => e.id))];
  expect(new Set(ids).size).toBe(ids.length);
});

test('riconosce se le schede ci sono già', () => {
  const list = templatesOf(p, 5);
  expect(alreadyAdded(p, [])).toBe(false);
  expect(alreadyAdded(p, list.slice(2))).toBe(true);
  expect(alreadyAdded(PROGRAMS[0]!, list)).toBe(false);
});
