import { aProfile } from '../test-utils';
import { describe, expect, test } from 'vitest';
import { addDays } from './dates';
import { energyOn, bmr, dailyTarget, expenditure, trend, workoutKcal } from './energy';
import type { NutritionProfile } from './types';

const profile: NutritionProfile = {
  id: 'profilo', birthYear: 1996, heightCm: 180, activity: 1.55, goal: 'perdere', weeklyRate: 0.005, proteinPerKg: 2, fatPerKg: 0.9,
};
const START = '2026-01-05'; // lunedì
const range = (n: number) => Array.from({ length: n }, (_, i) => addDays(START, i));

test('metabolismo basale (Mifflin-St Jeor)', () => {
  expect(bmr('M', 80, 180, 30)).toBe(1780);
  expect(bmr('F', 60, 165, 30)).toBe(1320.25);
});

test('la tendenza smorza le oscillazioni e tiene conto dei giorni saltati', () => {
  const t = trend([{ date: '2026-01-02', kg: 81 }, { date: '2026-01-01', kg: 80 }, { date: '2026-01-04', kg: 81 }]);
  expect(t.map((x) => x.date)).toEqual(['2026-01-01', '2026-01-02', '2026-01-04']);
  expect(t[1]!.kg).toBeCloseTo(80.1);
  expect(t[2]!.kg).toBeCloseTo(80.1 + 0.9 * 0.19);
});

describe('obiettivo', () => {
  test('perdere lo 0,5% a settimana', () => {
    const t = dailyTarget(profile, 'M', 80, 2700, 30);
    expect(t).toMatchObject({ kcal: 2260, protein: 160, fat: 72, limited: false });
    expect(t.carbs).toBeCloseTo((2260 - 640 - 648) / 4);
    expect(t.fiber).toBeCloseTo(31.64);
  });
  test('la perdita non supera l’1%, l’aumento lo 0,5%', () => {
    expect(dailyTarget({ ...profile, weeklyRate: 0.03 }, 'M', 80, 2900, 30).kcal).toBeCloseTo(2900 - 880);
    expect(dailyTarget({ ...profile, goal: 'aumentare', weeklyRate: 0.03 }, 'M', 80, 2700, 30).kcal).toBeCloseTo(2700 + 440);
    expect(dailyTarget({ ...profile, goal: 'mantenere' }, 'M', 80, 2700, 30).kcal).toBe(2700);
  });
  test('mai sotto il basale', () => {
    expect(dailyTarget({ ...profile, weeklyRate: 0.01 }, 'M', 80, 2000, 30)).toMatchObject({ kcal: 1780, limited: true });
  });
  test('i carboidrati non diventano negativi', () => {
    expect(dailyTarget({ ...profile, proteinPerKg: 4, fatPerKg: 2 }, 'M', 80, 2300, 30).carbs).toBe(0);
  });
});

describe('consumo dai dati', () => {
  const run = (days: { date: string; kcal: number }[], weights: { date: string; kg: number }[], today: string) =>
    expenditure({ profile, sex: 'M', weights, days, today })!;

  test('senza peso non si può stimare', () => {
    expect(expenditure({ profile, sex: 'M', weights: [], days: [], today: START })).toBeNull();
  });
  test('all’inizio usa la formula e dice cosa manca', () => {
    const e = run([], [{ date: START, kg: 80 }], START);
    expect(e).toMatchObject({ kcal: 1780 * 1.55, basis: 'formula' });
    expect(e.missing).toEqual(['10 giorni completi', '5 pesate']);
  });
  test('a peso costante arriva alle calorie mangiate, al massimo 150 a settimana', () => {
    const at = (n: number) => run(range(n).map((date) => ({ date, kcal: 2500 })), range(n).map((date) => ({ date, kg: 80 })), addDays(START, n));
    const weekly = [13, 14, 21, 28, 35, 42].map((n) => at(n).kcal);
    expect(weekly[0]).toBe(2759);
    expect(weekly[1]).toBe(2609);
    expect(weekly[2]).toBeCloseTo(2500);
    expect(weekly[5]).toBeCloseTo(2500);
    expect(at(21)).toMatchObject({ basis: 'dati', from: START, to: addDays(START, 20), completeDays: 21, weighIns: 21, missing: [] });
  });
  test('servono 10 giorni completi e 6 pesate', () => {
    const all = range(21);
    const weights = all.map((date) => ({ date, kg: 80 }));
    const nine = run(all.slice(0, 9).map((date) => ({ date, kcal: 2000 })), weights, addDays(START, 21));
    expect(nine).toMatchObject({ basis: 'formula', missing: ['1 giorno completo'] });
    const five = run(all.map((date) => ({ date, kcal: 2000 })), weights.filter((_, i) => i % 5 === 0), addDays(START, 21));
    expect(five).toMatchObject({ basis: 'formula', missing: ['1 pesata'] });
  });
  test('due settimane devono essere passate davvero', () => {
    const e = run(range(12).map((date) => ({ date, kcal: 2000 })), range(12).map((date) => ({ date, kg: 80 })), addDays(START, 12));
    expect(e).toMatchObject({ basis: 'formula', missing: ['2 giorni di attesa'] });
  });
  test('pesate tutte in pochi giorni non bastano: la bilancia oscilla più di quanto si dimagrisce', () => {
    const days = range(21).map((date) => ({ date, kcal: 2700 }));
    const weights = range(21).slice(15).map((date, i) => ({ date, kg: 80 + i * 0.2 }));
    expect(run(days, weights, addDays(START, 21))).toMatchObject({ kcal: 2774.5, basis: 'formula', missing: ['8 giorni di attesa'] });
  });
  test('nemmeno i giorni completi possono stare tutti in pochi giorni', () => {
    const days = range(21).slice(10).map((date) => ({ date, kcal: 2000 }));
    expect(run(days, range(21).map((date) => ({ date, kg: 80 })), addDays(START, 21))).toMatchObject({ basis: 'formula', missing: ['3 giorni di attesa'] });
  });
  test('finché vale la formula conta il peso di adesso, non quello del primo giorno registrato', () => {
    const e = run([{ date: START, kcal: 2500 }], [{ date: START, kg: 100 }, { date: addDays(START, 180), kg: 80 }], addDays(START, 181));
    expect(e).toMatchObject({ kcal: 2759, basis: 'formula' });
  });
  test('se poi i dati si fermano resta l’ultima stima, con il suo periodo', () => {
    const days = range(28).map((date) => ({ date, kcal: 2500 }));
    const e = run(days, range(28).map((date) => ({ date, kg: 80 })), addDays(START, 80));
    expect(e.basis).toBe('dati');
    expect(e.kcal).toBeCloseTo(2500);
    expect(e.missing.length).toBeGreaterThan(0);
  });
  test('converge al consumo vero di chi è in dieta', () => {
    const random = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const errors = Array.from({ length: 50 }, (_, i) => {
      const r = random(i + 1);
      const gauss = (sd: number) => sd * Math.sqrt(-2 * Math.log(r())) * Math.cos(2 * Math.PI * r());
      let kg = 80;
      const days = range(56).map((date) => ({ date, kcal: 2200 + gauss(250) }));
      const weights = days.map(({ date, kcal }) => { kg += (kcal - 2700) / 7700; return { date, kg: kg + gauss(0.6) }; });
      return run(days, weights, addDays(START, 56)).kcal - 2700;
    });
    expect(Math.abs(errors.reduce((a, b) => a + b) / 50)).toBeLessThan(40);
  });
});

test('calorie dell’allenamento, solo informative', () => {
  expect(workoutKcal(80, 60)).toBe(400);
});

test('l’obiettivo di un giorno passato usa solo ciò che si sapeva allora', () => {
  const profile = aProfile({ goal: 'mantenere' });
  const weights = [{ date: '2026-01-05', kg: 80 }, { date: '2026-02-20', kg: 70 }];
  const data = { profile, sex: 'M' as const, weights, days: [] };
  expect(energyOn(data, '2026-01-10')!.target.protein).toBeCloseTo(160);
  expect(energyOn(data, '2026-03-01')!.target.protein).toBeLessThan(160);
  expect(energyOn(data, '2026-01-01')!.target.protein).toBeCloseTo(160);
  expect(energyOn({ ...data, weights: [] }, '2026-01-10')).toBeNull();
  expect(energyOn({ ...data, sex: null }, '2026-01-10')).toBeNull();
  expect(energyOn({ ...data, profile: null }, '2026-01-10')).toBeNull();
});
