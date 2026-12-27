import { addDays, daysBetween, isMonday } from './dates';
import type { BodyweightEntry, NutritionProfile, Sex } from './types';

const KCAL_PER_KG = 7700;
const WINDOW_DAYS = 21;
const MIN_SPAN = 14;
const MIN_COMPLETE = 10;
const MIN_WEIGH_INS = 6;
const MAX_WEEKLY_CHANGE = 150;
/** Pesi con squat e stacchi nel Compendium of Physical Activities. */
const TRAINING_MET = 5;

const sorted = (weights: BodyweightEntry[]) => [...weights].sort((a, b) => a.date.localeCompare(b.date));
const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;

/** Metabolismo basale secondo Mifflin-St Jeor. */
export function bmr(sex: Sex, kg: number, heightCm: number, age: number): number {
  return 10 * kg + 6.25 * heightCm - 5 * age + (sex === 'M' ? 5 : -161);
}

/** Media mobile esponenziale: smorza le oscillazioni di acqua. Solo per mostrare l'andamento. */
export function trend(weights: BodyweightEntry[]): BodyweightEntry[] {
  const out: BodyweightEntry[] = [];
  for (const w of sorted(weights)) {
    const last = out.at(-1);
    const share = last ? 1 - 0.9 ** daysBetween(last.date, w.date) : 1;
    out.push({ date: w.date, kg: last ? last.kg + share * (w.kg - last.kg) : w.kg });
  }
  return out;
}

/** Chili al giorno, con la retta che meglio segue le pesate. */
function slope(weights: BodyweightEntry[]): number {
  const x = weights.map((w) => daysBetween(weights[0]!.date, w.date));
  const mx = mean(x);
  const my = mean(weights.map((w) => w.kg));
  const spread = x.reduce((t, v) => t + (v - mx) ** 2, 0);
  return spread === 0 ? 0 : weights.reduce((t, w, i) => t + (x[i]! - mx) * (w.kg - my), 0) / spread;
}

export interface CompleteDay {
  date: string;
  kcal: number;
}

export interface Expenditure {
  kcal: number;
  basis: 'formula' | 'dati';
  /** Periodo e quantità di dati dell'ultima correzione, o di quelli raccolti finora. */
  from: string;
  to: string;
  completeDays: number;
  weighIns: number;
  /** Cosa manca per la prossima correzione. */
  missing: string[];
}

function windowOf(days: CompleteDay[], weights: BodyweightEntry[], from: string, to: string) {
  const inside = (x: { date: string }) => x.date >= from && x.date <= to;
  const d = days.filter(inside);
  const w = weights.filter(inside);
  // Ognuno per conto suo: con sei pesate in sei giorni la retta misura solo le oscillazioni di acqua.
  const spanOf = (list: { date: string }[]) => (list.length === 0 ? 0 : daysBetween(list[0]!.date, list.at(-1)!.date) + 1);
  return { from, to, days: d, weights: w, span: Math.min(spanOf(d), spanOf(w)) };
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function missingFrom({ days, weights, span }: ReturnType<typeof windowOf>): string[] {
  const missing: string[] = [];
  if (days.length < MIN_COMPLETE) missing.push(count(MIN_COMPLETE - days.length, 'giorno completo', 'giorni completi'));
  if (weights.length < MIN_WEIGH_INS) missing.push(count(MIN_WEIGH_INS - weights.length, 'pesata', 'pesate'));
  if (missing.length === 0 && span < MIN_SPAN) missing.push(count(MIN_SPAN - span, 'giorno di attesa', 'giorni di attesa'));
  return missing;
}

/**
 * Consumo giornaliero stimato. Parte dalla formula e ogni lunedì si sposta, di poco, verso ciò che
 * dicono i dati: calorie mangiate meno quelle finite nel (o prese dal) peso.
 * Usa la retta sulle pesate e non la media esponenziale, che reagisce in ritardo e nelle prime
 * settimane di dieta farebbe sottostimare il consumo di circa 150 kcal.
 */
export function expenditure(a: {
  profile: NutritionProfile; sex: Sex; weights: BodyweightEntry[]; days: CompleteDay[]; today: string;
}): Expenditure | null {
  const weights = sorted(a.weights);
  if (weights.length === 0) return null;
  const days = [...a.days].sort((x, y) => x.date.localeCompare(y.date));
  const age = Number(a.today.slice(0, 4)) - a.profile.birthYear;

  const first = days[0]?.date;
  const formula = (date: string) =>
    bmr(a.sex, (weights.findLast((w) => w.date <= date) ?? weights[0]!).kg, a.profile.heightCm, age) * a.profile.activity;
  /** `null` finché i dati non bastano: fino ad allora la formula segue il peso di oggi. */
  let corrected: number | null = null;

  let used: ReturnType<typeof windowOf> | null = null;
  for (let date = first; date !== undefined && date <= a.today; date = addDays(date, 1)) {
    if (!isMonday(date)) continue;
    const w = windowOf(days, weights, addDays(date, -WINDOW_DAYS), addDays(date, -1));
    if (missingFrom(w).length > 0) continue;
    const measured = mean(w.days.map((d) => d.kcal)) - slope(w.weights) * KCAL_PER_KG;
    const before: number = corrected ?? formula(date);
    corrected = before + Math.max(-MAX_WEEKLY_CHANGE, Math.min(MAX_WEEKLY_CHANGE, measured - before));
    used = w;
  }

  const current = windowOf(days, weights, addDays(a.today, -WINDOW_DAYS), a.today);
  const shown = used ?? current;
  return {
    kcal: corrected ?? formula(a.today), basis: used ? 'dati' : 'formula', from: shown.from, to: shown.to,
    completeDays: shown.days.length, weighIns: shown.weights.length, missing: missingFrom(current),
  };
}

export const MAX_LOSS_RATE = 0.01;
export const MAX_GAIN_RATE = 0.005;

export interface DailyTarget {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  /** Alzato al metabolismo basale: il ritmo scelto chiederebbe di mangiare meno. */
  limited: boolean;
}

export function dailyTarget(p: NutritionProfile, sex: Sex, kg: number, expenditureKcal: number, age: number): DailyTarget {
  const rate = { perdere: -Math.min(p.weeklyRate, MAX_LOSS_RATE), mantenere: 0, aumentare: Math.min(p.weeklyRate, MAX_GAIN_RATE) }[p.goal];
  const wanted = expenditureKcal + (rate * kg * KCAL_PER_KG) / 7;
  const floor = bmr(sex, kg, p.heightCm, age);
  const kcal = Math.max(wanted, floor);
  const protein = p.proteinPerKg * kg;
  const fat = p.fatPerKg * kg;
  return {
    kcal, protein, fat, carbs: Math.max(0, (kcal - protein * 4 - fat * 9) / 4), fiber: (kcal * 14) / 1000, limited: wanted < floor,
  };
}

export function workoutKcal(kg: number, minutes: number): number {
  return (TRAINING_MET * kg * minutes) / 60;
}

export interface EnergyData {
  profile: NutritionProfile | null;
  sex: Sex | null;
  weights: BodyweightEntry[];
  days: CompleteDay[];
}

export interface Energy {
  /** Peso di tendenza a quella data. */
  kg: number;
  expenditure: Expenditure;
  target: DailyTarget;
}

/** Consumo e obiettivo per un giorno, con i soli dati fino a quel giorno e il profilo attuale: il passato non cambia a ogni pesata. */
export function energyOn({ profile, sex, weights, days }: EnergyData, date: string): Energy | null {
  if (!profile || !sex || weights.length === 0) return null;
  const known = weights.filter((w) => w.date <= date);
  const used = known.length > 0 ? known : sorted(weights).slice(0, 1);
  const spent = expenditure({ profile, sex, weights: used, days: days.filter((d) => d.date <= date), today: date })!;
  const kg = trend(used).at(-1)!.kg;
  return { kg, expenditure: spent, target: dailyTarget(profile, sex, kg, spent.kcal, Number(date.slice(0, 4)) - profile.birthYear) };
}
