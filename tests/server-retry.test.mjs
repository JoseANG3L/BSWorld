import assert from 'node:assert/strict';
import { getEventListeners } from 'node:events';
import test from 'node:test';
import { retryServerRead } from '../src/services/serverRetry.js';
import { readProfileServerLikes } from '../src/services/profileServerLikes.js';

const settle = () => new Promise(resolve => setImmediate(resolve));

function browser(t) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const original = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { onLine: true } });
  globalThis.window = new EventTarget();
  globalThis.document = Object.assign(new EventTarget(), { hidden: false });
  t.after(() => {
    delete globalThis.window;
    delete globalThis.document;
    if (original) Object.defineProperty(globalThis, 'navigator', original);
    else delete globalThis.navigator;
  });
  return new AbortController();
}

test('Recupera los favoritos de Supabase sin clics y deja de consultar al tener éxito', async t => {
  const { signal } = browser(t);
  const row = { server_id: '192.0.2.1:43210', likes_count: 1 };
  let calls = 0;
  const client = {
    rpc() { return this; },
    order() { return this; },
    range() { return this; },
    abortSignal() { return ++calls < 3 ? { error: new Error('sin conexión') } : { data: [row] }; }
  };
  const failed = t.mock.fn();
  const result = retryServerRead(() => readProfileServerLikes(client, 'autor', signal), signal, failed);
  await settle();
  for (const [attempt, delay] of [[1, 1000], [2, 2000]]) {
    t.mock.timers.tick(delay - 1);
    await settle();
    assert.equal(calls, attempt);
    t.mock.timers.tick(1);
    await settle();
  }
  assert.deepEqual(await result, [row]);
  assert.equal(failed.mock.callCount(), 2);
  t.mock.timers.tick(120_000);
  window.dispatchEvent(new Event('online'));
  await settle();
  assert.equal(calls, 3);
  assert.equal(getEventListeners(signal, 'abort').length, 0);
});

test('Pausa la espera sin conexión o en segundo plano y reanuda una sola vez', async t => {
  const { signal } = browser(t);
  let calls = 0;
  const read = async () => {
    if (++calls < 3) throw new Error('fallo temporal');
    return 'en vivo';
  };
  const result = retryServerRead(read, signal, () => {});
  await settle();
  navigator.onLine = false;
  t.mock.timers.tick(1000);
  await settle();
  assert.equal(calls, 1);
  document.hidden = true;
  navigator.onLine = true;
  window.dispatchEvent(new Event('online'));
  await settle();
  assert.equal(calls, 1);
  document.hidden = false;
  document.dispatchEvent(new Event('visibilitychange'));
  await settle();
  assert.equal(calls, 2);
  window.dispatchEvent(new Event('online'));
  document.dispatchEvent(new Event('visibilitychange'));
  assert.equal(await result, 'en vivo');
  assert.equal(calls, 3);
});

test('Limita la frecuencia a un minuto y cancela los reintentos al salir del perfil', async t => {
  const controller = browser(t);
  const read = t.mock.fn(async () => { throw new Error('error'); });
  const result = retryServerRead(read, controller.signal, () => {});
  await settle();
  for (const seconds of [1, 2, 4, 8, 16, 32, 60, 60]) {
    const before = read.mock.callCount();
    t.mock.timers.tick(seconds * 1000 - 1);
    await settle();
    assert.equal(read.mock.callCount(), before);
    t.mock.timers.tick(1);
    await settle();
    assert.equal(read.mock.callCount(), before + 1);
  }
  controller.abort();
  await result;
  assert.equal(getEventListeners(window, 'online').length, 0);
  assert.equal(getEventListeners(document, 'visibilitychange').length, 0);
  t.mock.timers.tick(120_000);
  await settle();
  assert.equal(read.mock.callCount(), 9);
});
