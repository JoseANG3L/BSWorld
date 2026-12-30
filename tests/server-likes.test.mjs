import assert from 'node:assert/strict';
import test from 'node:test';
import { compareServersByLikes, createServerLikes } from '../src/services/serverLikes.js';

const id = '192.0.2.10:43210';
const tick = () => new Promise(resolve => setImmediate(resolve));
const noop = () => {};
const row = (server_id, likes_count = 0, liked_by_me = false) => ({ server_id, likes_count, liked_by_me });

test('Más likes incluye servidores fuera de la primera página y comparte los lotes con las tarjetas', async () => {
  const servers = Array.from({ length: 205 }, (_, i) => ({
    id: `192.0.2.1:${i + 1}`, players: i === 0 ? 12 : 0, name: `Servidor ${i}`
  }));
  const last = servers.at(-1);
  const batches = [];
  let finish;
  const likes = createServerLikes({ async rpc(name, { p_server_ids: ids }) {
    batches.push(ids.length);
    if (ids.includes(last.id)) await new Promise(resolve => { finish = resolve; });
    return { data: ids.map(key => row(key, key === last.id ? 10 : 2)).reverse() };
  } });
  const updates = [];
  const stop = likes.subscribeCounts(servers, null, counts => updates.push(counts));
  await tick();
  assert.deepEqual(batches, [100, 100, 5]);
  assert.equal(updates.length, 0);
  finish();
  await tick();
  assert.equal(updates.length, 1);
  const sorted = servers.slice().sort((a, b) => compareServersByLikes(a, b, updates[0]));
  assert.deepEqual(sorted.slice(0, 2), [last, servers[0]]);
  const leave = likes.subscribe(last.id, null, noop);
  await tick();
  assert.equal(likes.get(last.id, null).count, 10);
  assert.equal(batches.length, 3);
  leave();
  stop();
  await tick();
  assert.equal(likes.get(last.id, null), null);
});

test('Más likes reordena al dar y quitar un voto, y deja al final los totales desconocidos', async () => {
  const servers = [
    { id: 'a', name: 'Beta', players: 1 },
    { id: 'b', name: 'Alfa', players: 1 },
    { id: 'c', name: 'Gamma', players: 8 }
  ];
  const likes = createServerLikes({ async rpc(name, args) {
    if (name === 'get_server_likes') return { data: [row('a'), row('b')] };
    return { data: [row('a', Number(args.p_liked), args.p_liked)] };
  } });
  let order;
  const stop = likes.subscribeCounts(servers, 'viewer', counts => {
    order = servers.slice().sort((a, b) => compareServersByLikes(a, b, counts)).map(s => s.id);
  });
  await tick();
  assert.deepEqual(order, ['b', 'a', 'c']);
  await likes.toggle('a', 'viewer');
  await tick();
  assert.deepEqual(order, ['a', 'b', 'c']);
  await likes.toggle('a', 'viewer');
  await tick();
  assert.deepEqual(order, ['b', 'a', 'c']);
  stop();
});

test('agrupa las tarjetas visibles, omite las desmontadas y limita los lotes a 100', async () => {
  const batches = [];
  const likes = createServerLikes({ async rpc(name, { p_server_ids: ids }) {
    assert.equal(name, 'get_server_likes');
    batches.push(ids);
    return { data: ids.map(key => row(key)).reverse() };
  } });
  likes.subscribe(id, null, noop)();
  for (let i = 1; i <= 102; i++) likes.subscribe(`192.0.2.1:${i}`, null, noop);
  likes.subscribe('192.0.2.1:1', null, () => {});
  await tick();
  assert.deepEqual(batches.map(batch => batch.length), [100, 2]);
  assert.equal(likes.get(id, null), null);
  await likes.toggle('192.0.2.1:1', null);
  assert.deepEqual(likes.get('192.0.2.1:1', null), { count: 0, liked: false, saving: false });
  assert.equal(batches.length, 2);
});

test('conserva una escritura en curso al navegar y bloquea el doble clic', async () => {
  const writes = [];
  let finish;
  const likes = createServerLikes({ async rpc(name, args) {
    if (name === 'get_server_likes') return { data: [row(id, 3)] };
    writes.push(args);
    if (args.p_liked) await new Promise(resolve => { finish = resolve; });
    return { data: [row(id, args.p_liked ? 4 : 3, args.p_liked)] };
  } });
  const leave = likes.subscribe(id, 'a', noop);
  await tick();
  const first = likes.toggle(id, 'a');
  await likes.toggle(id, 'a');
  leave();
  await tick();
  likes.subscribe(id, 'a', noop);
  assert.equal(likes.get(id, 'a').saving, true);
  finish();
  await first;
  assert.deepEqual(likes.get(id, 'a'), { count: 4, liked: true, saving: false });
  await likes.toggle(id, 'a');
  assert.deepEqual(likes.get(id, 'a'), { count: 3, liked: false, saving: false });
  assert.deepEqual(writes, [{ p_server_id: id, p_liked: true }, { p_server_id: id, p_liked: false }]);
});

test('una lectura tardía no sobrescribe el nuevo voto ni se comparte entre cuentas', async () => {
  let finish;
  let reads = 0;
  const likes = createServerLikes({ async rpc(name) {
    if (name === 'set_server_like') return { data: [row(id, 1, true)] };
    if (++reads === 2) await new Promise(resolve => { finish = resolve; });
    return { data: [row(id, reads === 3 ? 1 : 0)] };
  } });
  const leave = likes.subscribe(id, 'a', noop);
  await tick();
  leave();
  const leaveDetail = likes.subscribe(id, 'a', noop);
  await tick();
  await likes.toggle(id, 'a');
  finish();
  await tick();
  assert.equal(likes.get(id, 'a').liked, true);
  leaveDetail();
  likes.subscribe(id, 'b', noop);
  assert.equal(likes.get(id, 'b'), null);
  await tick();
  assert.deepEqual(likes.get(id, 'b'), { count: 1, liked: false, saving: false });
});

test('reintenta una lectura fallida y recupera el estado tras un fallo al guardar', async () => {
  let offline = true;
  const likes = createServerLikes({ async rpc(name) {
    if (offline || name === 'set_server_like') return { error: new Error('Sin conexión') };
    return { data: [row(id, 7)] };
  } });
  likes.subscribe(id, 'a', noop);
  await tick();
  assert.equal(likes.get(id, 'a').failed, true);
  offline = false;
  await likes.toggle(id, 'a');
  await tick();
  await assert.rejects(likes.toggle(id, 'a'), /Sin conexión/);
  await tick();
  assert.deepEqual(likes.get(id, 'a'), { count: 7, liked: false, saving: false });
});
