/** Codice valido in 8 o 13 cifre, oppure `null`. Gli UPC americani di 12 cifre sono EAN-13 senza lo zero iniziale. */
export function normalizeBarcode(text: string): string | null {
  let code = text.replace(/\s/g, '');
  if (!/^(\d{8}|\d{12,13})$/.test(code)) return null;
  if (code.length === 12) code = `0${code}`;
  const digits = [...code].map(Number);
  const check = digits.pop()!;
  // I pesi 3 e 1 si alternano partendo da destra.
  const total = digits.reverse().reduce((sum, d, i) => sum + d * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (total % 10)) % 10 === check ? code : null;
}
