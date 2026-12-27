// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { LineChart } from './LineChart';

afterEach(cleanup);
const at = (m: number, d: number) => new Date(2026, m, d, 12).getTime();
const svg = () => document.querySelector('svg')!;

test('senza punti lo dice', () => {
  render(<LineChart label="Massimale stimato" unit="kg" points={[]} />);
  expect(screen.getByText('Ancora nessun dato')).toBeDefined();
});

test('un solo punto è visibile', () => {
  render(<LineChart label="Massimale stimato" unit="kg" points={[{ at: at(0, 5), value: 100 }]} />);
  expect(svg().querySelectorAll('circle').length).toBeGreaterThan(0);
  expect(svg().outerHTML).not.toMatch(/NaN|Infinity/);
  expect(screen.getByRole('status').textContent).toContain('100 kg');
});

test('valori tutti uguali non rompono il grafico', () => {
  render(<LineChart label="Massimale stimato" unit="kg" points={[1, 2, 3].map((d) => ({ at: at(0, d), value: 100 }))} />);
  expect(svg().outerHTML).not.toMatch(/NaN|Infinity/);
});

test('mostra l’ultimo valore e poi quello toccato', () => {
  render(<LineChart label="Massimale stimato" unit="kg" points={[{ at: at(0, 5), value: 100 }, { at: at(1, 5), value: 107.5 }]} />);
  expect(screen.getByRole('status').textContent).toContain('107,5 kg');
  fireEvent.pointerDown(svg(), { clientX: 5, clientY: 50 });
  expect(screen.getByRole('status').textContent).toContain('100 kg');
  expect(screen.getByRole('status').textContent).toContain('5 gen');
});

test('ha una tabella equivalente, dal più recente', () => {
  render(<LineChart label="Massimale stimato" unit="kg" points={[{ at: at(0, 5), value: 100 }, { at: at(1, 5), value: 107.5 }]} />);
  const rows = within(document.querySelector('table')!).getAllByRole('row', { hidden: true });
  expect(rows).toHaveLength(3);
  expect(rows[1]!.textContent).toContain('107,5');
});
