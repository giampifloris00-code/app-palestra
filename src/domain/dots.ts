import type { Sex } from './types';

// Coefficienti: OpenPowerlifting, crates/coefficients/src/dots.rs
const TABLE = {
  M: { c: [-0.000001093, 0.0007391293, -0.1918759221, 24.0900756, -307.75076], min: 40, max: 210 },
  F: { c: [-0.0000010706, 0.0005158568, -0.1126655495, 13.6175032, -57.96288], min: 40, max: 150 },
} as const;

export function dots(sex: Sex, bodyweightKg: number, totalKg: number): number {
  const { c, min, max } = TABLE[sex];
  const x = Math.min(max, Math.max(min, bodyweightKg));
  return (totalKg * 500) / c.reduce((acc, k) => acc * x + k, 0);
}
