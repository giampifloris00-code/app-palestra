import { expect, test } from 'vitest';
import { normalizeBarcode } from './barcode';

test.each([
  ['8076800195057', '8076800195057'],
  ['8076800195058', null], // cifra di controllo sbagliata
  ['96385074', '96385074'],
  ['036000291452', '0036000291452'],
  [' 8076 8001 95057 ', '8076800195057'],
  ['123', null], ['', null], ['80768001950AB', null],
])('%s → %s', (text, code) => expect(normalizeBarcode(text)).toBe(code));
