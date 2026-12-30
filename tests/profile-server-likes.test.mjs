import assert from 'node:assert/strict';
import test from 'node:test';
import { applyServerVote, compareProfileDates, profileServerEntries, readProfileServerLikes } from '../src/services/profileServerLikes.js';
import { createServerLikes } from '../src/services/serverLikes.js';

const id = '192.0.2.10:43210';
const vote = { server_id: id, liked_on: '2026-01-15', likes_count: 2 };

test('El perfil usa el puerto exacto, permite buscar y conserva los favoritos desconectados', () => {
  const server = { id, name: 'Arena', language: 'Español', version: '1.7.50', build: 22422 };
  const missing = '[2001:db8::1]:43210';
  const [online, offline] = profileServerEntries([vote, { ...vote, server_id: missing, liked_on: null }],
    [{ id: '192.0.2.10:43211', name: 'Otro' }, server]);
  assert.equal(online.server, server);
  assert.equal(online.tipo, 'servidor');
  assert.equal(online.titulo, server.name);
  assert.deepEqual(online.tags, [id, 'Español', '1.7.50', '22422']);
  assert.equal(offline.server.unavailable, true);
  assert.equal(offline.server.address, missing);
  const mod = { creado: '2026-01-14T23:59:00Z' };
  const entries = [offline, mod, online];
  assert.deepEqual(entries.sort((a, b) => compareProfileDates(a, b, true)), [online, mod, offline]);
  assert.deepEqual(entries.sort((a, b) => compareProfileDates(a, b, false)), [mod, online, offline]);
});

test('Quitar un voto en otro perfil cambia el total y conserva el favorito del dueño', () => {
  const change = { id, viewer: 'visitante', count: 1, liked: false };
  const rows = [vote];
  assert.deepEqual(applyServerVote(rows, 'autor', change), [{ ...vote, likes_count: 1 }]);
  assert.equal(rows[0].likes_count, 2);
  assert.deepEqual(applyServerVote(rows, 'visitante', change), []);
});

test('La consulta de favoritos reúne todas las páginas ordenadas y admite cancelación', async () => {
  const signal = new AbortController().signal;
  const expected = Array.from({ length: 251 }, (_, i) => ({ ...vote, server_id: '192.0.2.1:' + (1000 + i) }));
  const client = {
    rpc(name, params) {
      assert.equal(name, 'get_user_liked_servers');
      assert.deepEqual(params, { p_user_id: 'autor' });
      return this;
    },
    order(field) {
      assert.equal(field, 'server_id');
      return this;
    },
    range(start, end) {
      return { abortSignal(actual) {
        assert.equal(actual, signal);
        return { data: expected.slice(start, end + 1) };
      } };
    }
  };
  assert.deepEqual(await readProfileServerLikes(client, 'autor', signal), expected);
});

test('El perfil solo recibe votos confirmados por Supabase', async () => {
  let fail = true;
  const store = createServerLikes({
    async rpc(name) {
      const write = name === 'set_server_like';
      if (write && fail) return { error: new Error('error de red') };
      return { data: [{ ...vote, liked_by_me: write, likes_count: write ? 3 : 2 }] };
    }
  });
  const changes = [];
  const stop = store.subscribeChanges(() => changes.push(store.getLastChange()));
  const unsubscribe = store.subscribe(id, 'autor', () => {});
  await new Promise(resolve => setImmediate(resolve));
  await assert.rejects(store.toggle(id, 'autor'), /error de red/);
  assert.deepEqual(changes, []);
  fail = false;
  await store.toggle(id, 'autor');
  assert.deepEqual(changes, [{ id, viewer: 'autor', liked: true, count: 3 }]);
  stop();
  unsubscribe();
});
