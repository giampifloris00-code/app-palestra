import { afterEach, beforeEach, expect, test, vi } from 'vitest';

class FakeContext {
  static last: FakeContext;
  state = 'running'; currentTime = 0; destination = {}; tones = 0;
  wake: () => void = () => {};
  constructor() { FakeContext.last = this; }
  resume() { return new Promise<void>((r) => { this.wake = () => { this.state = 'running'; r(); }; }); }
  createOscillator() { this.tones++; const node = { frequency: {}, connect: () => node, start() {}, stop() {} }; return node; }
  createGain() { const g = { setValueAtTime() {}, exponentialRampToValueAtTime() {} }; const node = { gain: g, connect: () => node }; return node; }
}
let sound: typeof import('./sound');
beforeEach(async () => {
  vi.resetModules();
  vi.useFakeTimers();
  vi.stubGlobal('AudioContext', FakeContext);
  vi.stubGlobal('navigator', {});
  sound = await import('./sound');
  sound.primeSound();
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
const flush = async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); };

test('suona se l’audio è attivo', () => {
  sound.playRestDone();
  expect(FakeContext.last.tones).toBe(3);
});
test('se l’audio si riattiva subito suona comunque', async () => {
  FakeContext.last.state = 'suspended';
  sound.playRestDone();
  FakeContext.last.wake();
  await flush();
  expect(FakeContext.last.tones).toBe(3);
});
test('se si riattiva solo al tocco successivo resta in silenzio', async () => {
  FakeContext.last.state = 'suspended';
  sound.playRestDone();
  expect(FakeContext.last.tones).toBe(0);
  vi.advanceTimersByTime(20_000);
  FakeContext.last.wake();
  await flush();
  expect(FakeContext.last.tones).toBe(0);
});
