import assert from 'node:assert/strict';
import test from 'node:test';
import { createForumViewRecorder } from '../src/services/forumViews.js';
import { selectForumTopics } from '../src/services/forumPages.js';

const topic = { id: 'tema', vistas: 7, parent_id: null };

test('Un detalle cuenta una vez aunque se vuelva a montar, se recargue o cambie la sesión', async t => {
  const storage = new Map();
  const original = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
  Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, value: {
    getItem: key => storage.get(key),
    setItem: (key, value) => storage.set(key, value),
    removeItem: key => storage.delete(key),
  } });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'sessionStorage', original);
    else delete globalThis.sessionStorage;
  });
  const ids = [];
  const client = {
    async rpc(name, { p_topic_id }) {
      assert.equal(name, 'register_forum_topic_view');
      ids.push(p_topic_id);
      return { data: 8 };
    },
  };
  const record = createForumViewRecorder(client);
  assert.deepEqual(await Promise.all([record(topic), record(topic)]), [8, 8]);
  await createForumViewRecorder(client)(topic);
  await record({ ...topic, id: 'otro' });
  await record({ ...topic, id: 'respuesta', parent_id: 'tema' });
  await record(null);
  await record({ ...topic, id: 'sin-migracion', vistas: null });
  assert.deepEqual(ids, ['tema', 'otro']);
});

test('Un fallo no impide registrar la vista al volver a abrir el tema', async () => {
  let calls = 0;
  const record = createForumViewRecorder({ rpc: async () => ++calls === 1 ? { error: new Error('fallo') } : { data: 8 } });
  await assert.rejects(record(topic), /fallo/);
  assert.equal(await record(topic), 8);
  assert.equal(await record(topic), 8);
  assert.equal(calls, 2);
});

test('Si falta la relación de vistas el foro sigue disponible sin simular el orden', async () => {
  const missing = { code: 'PGRST200', message: 'Missing forum_topic_views' };
  const read = fields => fields.includes('forum_topic_views') ? { error: missing } : { data: [topic] };
  assert.deepEqual(await selectForumTopics(read), { data: [topic] });
  await assert.rejects(selectForumTopics(read, 'mas_vistas'), /orden por vistas/);
});
