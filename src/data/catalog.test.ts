import { expect, test } from 'vitest';
import { EXERCISES } from './exercises';
import { SKILLS } from './skills';

const byId = new Map(EXERCISES.map((e) => [e.id, e]));

test('almeno 150 esercizi, con id e nomi unici', () => {
  expect(EXERCISES.length).toBeGreaterThanOrEqual(150);
  expect(byId.size).toBe(EXERCISES.length);
  expect(new Set(EXERCISES.map((e) => e.name.toLowerCase())).size).toBe(EXERCISES.length);
});

test('ogni esercizio ha muscoli principali, distinti dai secondari', () => {
  for (const e of EXERCISES) {
    expect(e.primary.length, e.name).toBeGreaterThan(0);
    expect(e.primary.filter((m) => e.secondary.includes(m)), e.name).toEqual([]);
    expect(e.id, e.name).toMatch(/^[a-z0-9-]+$/);
  }
});

test.each(['squat', 'panca-piana', 'stacco'])('%s è una alzata SBD e usa il recupero delle impostazioni', (id) => {
  expect(byId.get(id)).toMatchObject({ measure: 'weight_reps', restSeconds: null });
  expect(byId.get(id)!.disciplines).toContain('sbd');
});

test.each(['muscle-up-zavorrato', 'trazioni-zavorrate', 'dip-zavorrati'])('%s è streetlifting', (id) => {
  expect(byId.get(id)).toMatchObject({ measure: 'added_weight_reps', restSeconds: null });
  expect(byId.get(id)!.disciplines).toContain('streetlifting');
});

test('lo squat vale anche per lo streetlifting', () => {
  expect(byId.get('squat')!.disciplines).toContain('streetlifting');
});

test('skill previste, ognuna con livelli su esercizi esistenti', () => {
  expect(SKILLS.map((s) => s.id)).toEqual(['planche', 'front-lever', 'back-lever', 'verticale',
    'piegamenti-in-verticale', 'muscle-up', 'l-sit-v-sit', 'human-flag', 'trazione-un-braccio', 'pistol-squat']);
  expect(SKILLS[0]!.levels.map((l) => l.name)).toEqual(
    ['Planche lean', 'Tuck planche', 'Advanced tuck planche', 'Straddle planche', 'Full planche']);
  for (const s of SKILLS) {
    expect(s.levels.length, s.name).toBeGreaterThanOrEqual(4);
    for (const l of s.levels) {
      const e = byId.get(l.exerciseId);
      expect(e, l.name).toBeDefined();
      expect(e!.disciplines, l.name).toContain('calisthenics');
      expect([l.sets, l.amount], l.name).toEqual([3, e!.measure === 'hold_seconds' ? 10 : 5]);
    }
  }
});
