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

// A mezzogiorno UTC il cambio d'ora non sposta il giorno.
const noon = (key: string) => Date.parse(`${key}T12:00:00Z`);

export function addDays(key: string, days: number): string {
  return new Date(noon(key) + days * 86_400_000).toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((noon(to) - noon(from)) / 86_400_000);
}

export function isMonday(key: string): boolean {
  return new Date(noon(key)).getUTCDay() === 1;
}
