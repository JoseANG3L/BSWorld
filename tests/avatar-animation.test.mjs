import assert from 'node:assert/strict';
import { getEventListeners } from 'node:events';
import test from 'node:test';
import { FRAME_FADE_MS, watchAvatarAnimation } from '../src/utils/avatarAnimationVisibility.js';

function browser(t) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  globalThis.document = Object.assign(new EventTarget(), { hidden: false });
  globalThis.window = { matchMedia: () => ({ matches: true }) };
  let notify;
  globalThis.IntersectionObserver = class {
    constructor(callback) { notify = callback; }
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  t.after(() => {
    delete globalThis.document;
    delete globalThis.window;
    delete globalThis.IntersectionObserver;
  });
  return (targets, isIntersecting) => notify([targets].flat().map(target => ({
    target, isIntersecting,
  })));
}

test('El retrato y el borde comparten el ciclo incluso con movimiento reducido', t => {
  const intersect = browser(t);
  const avatar = { dataset: { frameAnimated: '' } };
  const portrait = [];
  const border = [];
  const stopPortrait = watchAvatarAnimation(avatar, phase => portrait.push(phase));
  intersect(avatar, true);
  t.mock.timers.tick(1299);
  assert.equal(avatar.dataset.framePhase, undefined);
  t.mock.timers.tick(1);
  assert.equal(avatar.dataset.framePhase, 'playing');
  const stopBorder = watchAvatarAnimation(avatar, phase => border.push(phase));
  t.mock.timers.tick(5000 - FRAME_FADE_MS);
  assert.equal(avatar.dataset.framePhase, 'fading');
  t.mock.timers.tick(FRAME_FADE_MS);
  assert.equal(avatar.dataset.framePhase, undefined);
  t.mock.timers.tick(1299);
  assert.equal(avatar.dataset.framePhase, undefined);
  t.mock.timers.tick(1);
  assert.deepEqual(portrait, ['off', 'idle', 'playing', 'fading', 'idle', 'playing']);
  assert.deepEqual(border, portrait.slice(2));
  stopBorder();
  stopPortrait();
});

test('Detiene el ciclo al salir de pantalla, ocultar la pestaña o desmontar el avatar', t => {
  const intersect = browser(t);
  const avatar = { dataset: { frameAnimated: '' } };
  const phases = [];
  const stop = watchAvatarAnimation(avatar, phase => phases.push(phase));
  intersect(avatar, true);
  t.mock.timers.tick(1300);
  intersect(avatar, false);
  t.mock.timers.tick(60000);
  assert.deepEqual(phases, ['off', 'idle', 'playing', 'off']);
  intersect(avatar, true);
  document.hidden = true;
  document.dispatchEvent(new Event('visibilitychange'));
  t.mock.timers.tick(60000);
  assert.deepEqual(phases.slice(4), ['idle', 'off']);
  document.hidden = false;
  document.dispatchEvent(new Event('visibilitychange'));
  t.mock.timers.tick(1299);
  assert.equal(avatar.dataset.framePhase, undefined);
  t.mock.timers.tick(1);
  assert.equal(avatar.dataset.framePhase, 'playing');
  stop();
  t.mock.timers.tick(60000);
  assert.deepEqual(phases.slice(6), ['idle', 'playing']);
  assert.equal(avatar.dataset.framePhase, undefined);
  assert.equal(getEventListeners(document, 'visibilitychange').length, 0);
});

test('Solo se anima el avatar del perfil aunque haya más marcos en pantalla', t => {
  const intersect = browser(t);
  const profile = { dataset: { frameAnimated: '' } };
  const cards = Array.from({ length: 24 }, () => ({ dataset: {} }));
  const onCardPhase = t.mock.fn();
  const stopCards = cards.map(card => watchAvatarAnimation(card, onCardPhase));
  assert.equal(getEventListeners(document, 'visibilitychange').length, 0);

  const stopProfile = watchAvatarAnimation(profile, () => {});
  intersect([profile, ...cards], true);
  t.mock.timers.tick(1300);
  assert.equal(profile.dataset.framePhase, 'playing');
  assert.ok(cards.every(card => card.dataset.framePhase === undefined));
  assert.equal(onCardPhase.mock.callCount(), 0);

  stopProfile();
  assert.equal(getEventListeners(document, 'visibilitychange').length, 0);
  for (const stop of stopCards) stop();
});
