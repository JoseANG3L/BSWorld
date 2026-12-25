import assert from 'node:assert/strict';
import { test } from 'node:test';
import { watchPointUpdates } from '../src/services/watchPointUpdates.js';

function setup(t) {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const page = Object.assign(new EventTarget(), { hidden: false });
  const browser = new EventTarget();
  const network = { onLine: true };
  for (const [name, value] of Object.entries({ window: browser, document: page, navigator: network })) {
    const original = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() => {
      if (original) Object.defineProperty(globalThis, name, original);
      else delete globalThis[name];
    });
  }
  return { page, browser, network };
}

test('actualiza puntos al volver a la tienda y suspende las consultas en segundo plano', async t => {
  const { page, browser, network } = setup(t);
  let reads = 0;
  const stop = watchPointUpdates(async () => { reads++; });
  assert.equal(reads, 1);
  await Promise.resolve();
  t.mock.timers.tick(15_000);
  assert.equal(reads, 2);
  await Promise.resolve();
  page.hidden = true;
  page.dispatchEvent(new Event('visibilitychange'));
  t.mock.timers.tick(60_000);
  browser.dispatchEvent(new Event('focus'));
  assert.equal(reads, 2);
  page.hidden = false;
  page.dispatchEvent(new Event('visibilitychange'));
  browser.dispatchEvent(new Event('focus'));
  assert.equal(reads, 3);
  await Promise.resolve();
  network.onLine = false;
  t.mock.timers.tick(15_000);
  assert.equal(reads, 3);
  network.onLine = true;
  browser.dispatchEvent(new Event('online'));
  assert.equal(reads, 4);
  stop();
});

test('evita consultas simultáneas y cancela la pendiente al salir de la cuenta', async t => {
  const { browser } = setup(t);
  const signals = [];
  const stop = watchPointUpdates(signal => {
    signals.push(signal);
    return new Promise(resolve => signal.addEventListener('abort', resolve));
  }, { immediate: false });
  assert.equal(signals.length, 0);
  t.mock.timers.tick(15_000);
  browser.dispatchEvent(new Event('focus'));
  t.mock.timers.tick(30_000);
  assert.equal(signals.length, 1);
  stop();
  assert.equal(signals[0].aborted, true);
  await Promise.resolve();
  browser.dispatchEvent(new Event('online'));
  t.mock.timers.tick(30_000);
  assert.equal(signals.length, 1);
});
