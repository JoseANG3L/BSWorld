import assert from 'node:assert/strict';
import { getEventListeners } from 'node:events';
import test from 'node:test';
import { retryServerRead } from '../src/services/serverRetry.js';
import { readProfileServerLikes } from '../src/services/profileServerLikes.js';
import { getPublicServers, getCachedServers } from '../src/services/publicServers.js';
import { createServerLikes } from '../src/services/serverLikes.js';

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

test('Limita la frecuencia a un minuto y cancela los reintentos al salir de la página', async t => {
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

test('El listado y los detalles conservan los datos y se recuperan de errores de la API pública', async t => {
  const { signal } = browser(t);
  let attempts = 0;
  const id = '192.0.2.1:43210';
  const snapshot = players => ({ ok: true, json: async () => ({
    parties: [{ a: '192.0.2.1', p: 43210, n: 'Arena', s: players, sm: 8 }]
  }) });
  t.mock.method(globalThis, 'fetch', async () => {
    attempts++;
    if (attempts === 1) return { ok: false, status: 503 };
    if (attempts === 2) return snapshot(2);
    if (attempts === 3) throw new Error('Desconexión');
    return snapshot(5);
  });
  const failed = t.mock.fn();
  const request = () => retryServerRead(() => getPublicServers({ force: true }), signal, failed);
  const initial = request();
  await settle();
  assert.equal(failed.mock.callCount(), 1);
  t.mock.timers.tick(1000);
  const first = await initial;
  assert.equal(first.servers[0].id, id);
  const update = request();
  await settle();
  assert.equal(failed.mock.callCount(), 2);
  assert.equal(getCachedServers(), first);
  assert.equal(getCachedServers().servers[0].players, 2);
  t.mock.timers.tick(1000);
  assert.equal((await update).servers.find(server => server.id === id).players, 5);
  assert.equal(attempts, 4);
});

test('Reintenta solo los contadores pendientes que todavía se muestran, sin enviar votos', async t => {
  browser(t);
  const reads = [];
  const store = createServerLikes({ async rpc(name, { p_server_ids }) {
    reads.push([name, p_server_ids]);
    if (reads.length === 1) return { data: [{ server_id: 'a', likes_count: 3, liked_by_me: false }] };
    if (reads.length === 2) return { error: new Error('Desconexión') };
    return { data: [{ server_id: 'b', likes_count: 4, liked_by_me: true }] };
  } });
  const [stopA, stopB, stopC] = ['a', 'b', 'c'].map(id => store.subscribe(id, 'autor', () => {}));
  await settle();
  assert.equal(store.get('a', 'autor').count, 3);
  assert.equal(store.get('b', 'autor').failed, true);
  stopC();
  await settle();
  t.mock.timers.tick(1000);
  await settle();
  t.mock.timers.tick(2000);
  await settle();
  assert.deepEqual(reads, [
    ['get_server_likes', ['a', 'b', 'c']],
    ['get_server_likes', ['b']],
    ['get_server_likes', ['b']]
  ]);
  assert.deepEqual(store.get('b', 'autor'), { count: 4, liked: true, saving: false });
  assert.equal(store.get('c', 'autor'), null);
  stopA();
  stopB();
});

test('Al desmontar la última tarjeta se cancela el lote pendiente', async t => {
  browser(t);
  const rpc = t.mock.fn(async () => ({ error: new Error('Sin conexión') }));
  const store = createServerLikes({ rpc });
  const stop = store.subscribe('a', null, () => {});
  await settle();
  stop();
  await settle();
  window.dispatchEvent(new Event('online'));
  t.mock.timers.tick(60_000);
  await settle();
  assert.equal(rpc.mock.callCount(), 1);
  assert.equal(getEventListeners(window, 'online').length, 0);
});
