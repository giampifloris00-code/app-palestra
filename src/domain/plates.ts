/** Dischi per lato, dal più grande. `missingKg` è riferito al peso totale. */
export function platesPerSide(targetKg: number, barKg: number, platesKg: number[]): { plates: number[]; missingKg: number } {
  const plates: number[] = [];
  let side = Math.max(0, (targetKg - barKg) / 2);
  for (const p of [...platesKg].sort((a, b) => b - a)) {
    while (side >= p - 1e-9) {
      plates.push(p);
      side -= p;
    }
  }
  return { plates, missingKg: Math.round(side * 200) / 100 };
}

const STEPS = [{ share: 0.4, reps: 5 }, { share: 0.6, reps: 3 }, { share: 0.8, reps: 1 }];

/** Bilanciere vuoto, poi 40, 60 e 80% arrotondati a 2,5 kg. */
export function warmupSets(workKg: number, barKg: number): { weightKg: number; reps: number }[] {
  if (workKg <= barKg) return [];
  const sets = [{ weightKg: barKg, reps: 10 }];
  for (const { share, reps } of STEPS) {
    const weightKg = Math.round((workKg * share) / 2.5 + 1e-9) * 2.5;
    if (weightKg > sets.at(-1)!.weightKg && weightKg < workKg) sets.push({ weightKg, reps });
  }
  return sets;
}
