import { afterEach, expect, test, vi } from 'vitest';
import { keepAwake } from './wakeLock';

class FakeDocument extends EventTarget { visibilityState = 'visible'; }
const stub = (request?: () => Promise<unknown>) => {
  const doc = new FakeDocument();
  vi.stubGlobal('document', doc);
  vi.stubGlobal('navigator', request ? { wakeLock: { request } } : {});
  return doc;
};
const settle = () => new Promise((r) => setTimeout(r));
afterEach(() => vi.unstubAllGlobals());

test('tiene acceso lo schermo e lo riprende al ritorno in primo piano', async () => {
  const release = vi.fn(async () => {});
  const request = vi.fn(async () => ({ release }));
  const doc = stub(request);
  const stop = keepAwake();
  await settle();
  expect(request).toHaveBeenCalledTimes(1);
  doc.visibilityState = 'hidden';
  doc.dispatchEvent(new Event('visibilitychange'));
  expect(request).toHaveBeenCalledTimes(1);
  doc.visibilityState = 'visible';
  doc.dispatchEvent(new Event('visibilitychange'));
  await settle();
  expect(request).toHaveBeenCalledTimes(2);
  stop();
  await settle();
  expect(release).toHaveBeenCalled();
  doc.dispatchEvent(new Event('visibilitychange'));
  expect(request).toHaveBeenCalledTimes(2);
});

test('se viene fermato mentre la richiesta è in corso, rilascia comunque', async () => {
  const release = vi.fn(async () => {});
  stub(async () => ({ release }));
  keepAwake()();
  await settle();
  expect(release).toHaveBeenCalledTimes(1);
});

test('non dà errori dove non è supportato o viene negato', async () => {
  stub();
  expect(() => keepAwake()()).not.toThrow();
  stub(async () => { throw new Error('negato'); });
  keepAwake();
  await settle();
});
