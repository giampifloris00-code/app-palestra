const pad = (n: number) => String(n).padStart(2, '0');

const keyOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Giorno in ora locale, `YYYY-MM-DD`. */
export function dayKey(ms: number): string {
  return keyOf(new Date(ms));
}

/** Lunedì della settimana che contiene l'istante, `YYYY-MM-DD`. */
export function weekStart(ms: number): string {
  const d = new Date(ms);
  return keyOf(new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)));
}
