// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { NumberField } from './NumberField';

afterEach(cleanup);

function setup(props: Partial<Parameters<typeof NumberField>[0]> = {}) {
  const onChange = vi.fn();
  function Host() {
    const [value, setValue] = useState<number | null>(props.value ?? null);
    return <NumberField label="Peso" {...props} value={value} onChange={(v) => { onChange(v); setValue(v); }} />;
  }
  render(<Host />);
  return { onChange, input: screen.getByLabelText<HTMLInputElement>('Peso') };
}

test('accetta la virgola decimale', async () => {
  const { onChange, input } = setup();
  await userEvent.type(input, '92,5');
  expect(onChange).toHaveBeenLastCalledWith(92.5);
  expect(input.value).toBe('92,5');
  expect(input.inputMode).toBe('decimal');
});

test('mostra il valore all’italiana e svuotandolo diventa nullo', async () => {
  const { onChange, input } = setup({ value: 92.5 });
  expect(input.value).toBe('92,5');
  await userEvent.clear(input);
  expect(onChange).toHaveBeenLastCalledWith(null);
});

test('il testo non valido resta visibile, segnalato e non salvato', async () => {
  const { onChange, input } = setup({ value: 8 });
  await userEvent.type(input, '9,,');
  expect(input.value).toBe('9,,');
  expect(input.getAttribute('aria-invalid')).toBe('true');
  // Torna il valore di prima, non il pezzo "9" ancora valido.
  expect(onChange).toHaveBeenLastCalledWith(8);
});

test('segnala quando il testo sullo schermo non è valido', async () => {
  const onInvalid = vi.fn();
  const { input } = setup({ value: 80, max: 400, onInvalid });
  await userEvent.type(input, '805');
  expect(onInvalid).toHaveBeenLastCalledWith(true);
  await userEvent.type(input, '{Backspace}', { initialSelectionStart: 3, initialSelectionEnd: 3 });
  expect(onInvalid).toHaveBeenLastCalledWith(false);
});

test('toccando il campo si seleziona tutto, anche se il tocco sposta il cursore', async () => {
  const { input } = setup({ value: 90 });
  input.focus();
  input.setSelectionRange(2, 2); // come fa iOS dopo il focus
  fireEvent.click(input);
  expect([input.selectionStart, input.selectionEnd]).toEqual([0, 2]);
});

test('rispetta limiti, numeri interi e campi obbligatori', async () => {
  const { onChange, input } = setup({ value: 3, min: 1, max: 20, integer: true, required: true });
  await userEvent.clear(input);
  await userEvent.type(input, '99');
  expect(input.getAttribute('aria-invalid')).toBe('true');
  await userEvent.clear(input);
  await userEvent.type(input, '2,5');
  expect(input.getAttribute('aria-invalid')).toBe('true');
  expect(onChange.mock.calls.flat()).not.toContain(null);
  expect(onChange.mock.calls.flat()).not.toContain(99);
  expect(onChange.mock.calls.flat()).not.toContain(2.5);
});

test('il tasto ± cambia segno solo dove serve', async () => {
  const { onChange } = setup({ value: 20, allowNegative: true });
  await userEvent.click(screen.getByRole('button', { name: 'Cambia segno: Peso' }));
  expect(onChange).toHaveBeenLastCalledWith(-20);
  cleanup();
  const other = setup({ value: 20 });
  expect(screen.queryByRole('button')).toBeNull();
  await userEvent.clear(other.input);
  await userEvent.type(other.input, '-5');
  expect(other.input.getAttribute('aria-invalid')).toBe('true');
});
