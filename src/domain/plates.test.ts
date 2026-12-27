import { expect, test } from 'vitest';
import { platesPerSide, warmupSets } from './plates';

const P = [25, 20, 15, 10, 5, 2.5, 1.25];

test('dischi per lato, dal più grande', () => {
  expect(platesPerSide(102.5, 20, P)).toEqual({ plates: [25, 15, 1.25], missingKg: 0 });
  expect(platesPerSide(20, 20, P)).toEqual({ plates: [], missingKg: 0 });
  expect(platesPerSide(120, 20, [1.25, 25, 10])).toEqual({ plates: [25, 25], missingKg: 0 });
});
test('dice quanto manca se il peso non si può comporre', () => {
  expect(platesPerSide(101, 20, P)).toEqual({ plates: [25, 15], missingKg: 1 });
});
test('sotto il bilanciere non servono dischi', () => {
  expect(platesPerSide(15, 20, P)).toEqual({ plates: [], missingKg: 0 });
});
test('riscaldamento crescente fino al peso di lavoro', () => {
  expect(warmupSets(100, 20)).toEqual([{ weightKg: 20, reps: 10 }, { weightKg: 40, reps: 5 },
    { weightKg: 60, reps: 3 }, { weightKg: 80, reps: 1 }]);
  expect(warmupSets(40, 20)).toEqual([{ weightKg: 20, reps: 10 }, { weightKg: 25, reps: 3 }, { weightKg: 32.5, reps: 1 }]);
  expect(warmupSets(20, 20)).toEqual([]);
});
