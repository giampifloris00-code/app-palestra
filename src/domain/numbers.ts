/** Legge un numero scritto con virgola o punto decimale. Senza migliaia. */
export function parseDecimal(text: string): number | null {
  const t = text.trim();
  if (!/^-?\d+([.,]\d*)?$/.test(t)) return null;
  return Number(t.replace(',', '.'));
}

/** Al massimo un decimale, due solo per i quarti di chilo (1,25). */
export function formatKg(n: number): string {
  const quarters = Math.abs(n * 4 - Math.round(n * 4)) < 1e-6;
  return n.toLocaleString('it-IT', { maximumFractionDigits: quarters ? 2 : 1, useGrouping: false });
}

/** Per i valori calcolati, che non meritano più di un decimale. */
export function formatEstimate(n: number): string {
  return n.toLocaleString('it-IT', { maximumFractionDigits: 1, useGrouping: false });
}

/** Calorie e macro: interi, con il punto delle migliaia. */
export function formatWhole(n: number): string {
  // `|| 0` toglie il meno da −0
  return (Math.round(n) || 0).toLocaleString('it-IT', { useGrouping: 'always' });
}
