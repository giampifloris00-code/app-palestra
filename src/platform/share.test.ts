import { afterEach, expect, test, vi } from 'vitest';
import { shareFile } from './share';

afterEach(() => vi.unstubAllGlobals());
const withShare = (share: () => Promise<void>, types = ['application/json']) =>
  vi.stubGlobal('navigator', { share, canShare: ({ files }: { files: File[] }) => types.includes(files[0]!.type) });

test('usa il menu Condividi quando accetta il file', async () => {
  const share = vi.fn(async (_: { files: File[] }) => {});
  withShare(share as never);
  expect(await shareFile('b.json', '{}')).toBe('shared');
  expect(share.mock.calls[0]![0].files[0]!.name).toBe('b.json');
});
test('se il JSON non è accettato prova come testo', async () => {
  const share = vi.fn(async (_: { files: File[] }) => {});
  withShare(share as never, ['text/plain']);
  expect(await shareFile('b.json', '{}')).toBe('shared');
});
test('se la condivisione fallisce non risulta fatta', async () => {
  withShare(async () => { throw new DOMException('no', 'NotAllowedError'); });
  await expect(shareFile('b.json', '{}')).rejects.toThrow();
});
test('annullare non è un errore', async () => {
  withShare(async () => { throw new DOMException('no', 'AbortError'); });
  expect(await shareFile('b.json', '{}')).toBe('cancelled');
});
