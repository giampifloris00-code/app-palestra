import { expect, test } from 'vitest';
import { EXERCISES } from '../data/exercises';
import { SKILLS } from '../data/skills';
import { aSet, aWorkout, aWorkoutExercise } from '../test-utils';
import { skillStatus } from './skills';

const planche = SKILLS.find((s) => s.id === 'planche')!;
const pistol = SKILLS.find((s) => s.id === 'pistol-squat')!;
const holds = (exerciseId: string, seconds: number[]) =>
  aWorkout({ exercises: [aWorkoutExercise(exerciseId, seconds.map((s) => aSet({ seconds: s })))] });
const at = (level: number, targets = {}) => ({ skillId: 'planche', level, targets });

test('si parte dal primo livello', () => {
  expect(skillStatus(planche, undefined, [], EXERCISES)).toEqual(
    { level: 0, target: { sets: 3, amount: 10 }, bestAmount: 0, canAdvance: false, completed: false });
});
test('con il traguardo raggiunto in una sessione si può avanzare', () => {
  expect(skillStatus(planche, at(1), [holds('tuck-planche', [10, 10, 12])], EXERCISES))
    .toMatchObject({ level: 1, bestAmount: 12, canAdvance: true, completed: false });
});
test('non basta avvicinarsi né sommare sessioni diverse', () => {
  expect(skillStatus(planche, at(1), [holds('tuck-planche', [10, 10, 9])], EXERCISES).canAdvance).toBe(false);
  expect(skillStatus(planche, at(1), [holds('tuck-planche', [10, 10]), holds('tuck-planche', [10])], EXERCISES).canAdvance).toBe(false);
});
test('riscaldamento e altri livelli non contano', () => {
  const warm = aWorkout({ exercises: [aWorkoutExercise('tuck-planche', [1, 2, 3].map(() => aSet({ kind: 'warmup', seconds: 20 })))] });
  expect(skillStatus(planche, at(1), [warm, holds('planche-lean', [30, 30, 30])], EXERCISES)).toMatchObject({ bestAmount: 0, canAdvance: false });
});
test('un traguardo personalizzato prevale', () => {
  const done = [holds('tuck-planche', [10, 10, 10])];
  expect(skillStatus(planche, at(1, { 1: { sets: 4, amount: 8 } }), done, EXERCISES)).toMatchObject({ target: { sets: 4, amount: 8 }, canAdvance: false });
  expect(skillStatus(planche, at(1, { 1: { sets: 2, amount: 8 } }), done, EXERCISES).canAdvance).toBe(true);
});
test('all’ultimo livello la skill è completata', () => {
  const w = aWorkout({ exercises: [aWorkoutExercise('pistol-squat', [5, 5, 5].map((reps) => aSet({ reps })))] });
  expect(skillStatus(pistol, { skillId: 'pistol-squat', level: 3, targets: {} }, [w], EXERCISES))
    .toMatchObject({ bestAmount: 5, canAdvance: false, completed: true });
});
