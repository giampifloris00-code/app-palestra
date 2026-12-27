import { expect, test } from 'vitest';
import { addDays, daysBetween } from './dates';

test('somma di giorni, anche a cavallo del cambio d’ora', () => {
  expect(addDays('2026-03-28', 2)).toBe('2026-03-30');
  expect(addDays('2026-01-01', -1)).toBe('2025-12-31');
  expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2);
});
