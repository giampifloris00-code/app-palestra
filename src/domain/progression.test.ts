import { expect, test } from 'vitest';
import { aSet, aTarget } from '../test-utils';
import { suggestNextWeight } from './progression';

const target = aTarget({ sets: 3, min: 5, max: 8, rpe: 8 });
const sets = (reps: number[], rpe: number | null = 8, weightKg = 90) => reps.map((r) => aSet({ weightKg, reps: r, rpe }));

test('propone l’incremento quando tutte le serie arrivano in cima', () => {
  expect(suggestNextWeight(target, sets([8, 8, 8]), 'weight_reps', 2.5)).toBe(92.5);
  expect(suggestNextWeight(target, sets([9, 8, 8]), 'added_weight_reps', 1.25)).toBe(91.25);
});
test.each([
  ['ripetizioni mancanti', sets([8, 8, 7])],
  ['sforzo oltre l’obiettivo', [...sets([8, 8]), ...sets([8], 8.5)]],
  ['RPE non registrato', [...sets([8, 8]), ...sets([8], null)]],
  ['meno serie del previsto', sets([8, 8])],
  ['serie non confermata', [...sets([8, 8]), aSet({ weightKg: 90, reps: 8, rpe: 8, completedAt: null })]],
  ['solo riscaldamento', sets([8, 8, 8]).map((s) => ({ ...s, kind: 'warmup' as const }))],
])('non propone nulla: %s', (_, s) => {
  expect(suggestNextWeight(target, s, 'weight_reps', 2.5)).toBeNull();
});
test('senza RPE obiettivo bastano le ripetizioni', () => {
  expect(suggestNextWeight(aTarget({ max: 8 }), sets([8, 8, 8], null), 'weight_reps', 2.5)).toBe(92.5);
});
test('con pesi diversi non propone nulla: potrebbe essere un calo', () => {
  expect(suggestNextWeight(target, [...sets([8, 8]), ...sets([8], 8, 85)], 'weight_reps', 2.5)).toBeNull();
});
test('i back-off non abbassano la proposta e non contano tra le serie', () => {
  const backoff = sets([8, 8, 8], 7, 72.5).map((s) => ({ ...s, kind: 'backoff' as const }));
  expect(suggestNextWeight(target, [...sets([8, 8, 8]), ...backoff], 'weight_reps', 2.5)).toBe(92.5);
  expect(suggestNextWeight(target, [...sets([8]), ...backoff], 'weight_reps', 2.5)).toBeNull();
});
test('non riguarda gli esercizi senza peso', () => {
  expect(suggestNextWeight(target, sets([8, 8, 8]), 'bodyweight_reps', 2.5)).toBeNull();
  expect(suggestNextWeight(target, sets([8, 8, 8]), 'hold_seconds', 2.5)).toBeNull();
});
