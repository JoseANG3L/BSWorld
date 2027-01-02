import assert from 'node:assert/strict';
import test from 'node:test';
import { createClient } from '@supabase/supabase-js';
import { publicationDateStart } from '../src/config/publicationDates.js';
import { readForumRows, readPopularTopics, readRelatedTopics } from '../src/services/forumPages.js';

function mockForum(rows) {
  const requests = [];
  const client = createClient('https://forum.test', 'test', {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      fetch: async url => {
        const params = new URL(url).searchParams;
        requests.push(params);
        const result = rows(params);
        return result instanceof Response ? result : Response.json(result);
      },
    },
  });
  return { client, requests };
}

test('Los periodos incluyen hoy desde la medianoche local y pueden cruzar de año', () => {
  const now = new Date(2026, 0, 2, 23, 45);
  assert.equal(publicationDateStart('all', now), null);
  assert.equal(publicationDateStart('today', now), new Date(2026, 0, 2).toISOString());
  assert.equal(publicationDateStart('week', now), new Date(2025, 11, 27).toISOString());
  assert.equal(publicationDateStart('month', now), new Date(2025, 11, 4).toISOString());
  assert.equal(publicationDateStart('year', now), new Date(2026, 0, 1).toISOString());
});

test('El foro combina categoría, búsqueda y fecha de creación con orden estable antes de paginar', async () => {
  const { client, requests } = mockForum(() => Array.from({ length: 25 }, (_, id) => ({ id })));
  const createdAfter = '2026-01-01T06:00:00.000Z';
  for (const [sort, order] of Object.entries({
    recientes: 'created_at.desc,id.desc',
    antiguos: 'created_at.asc,id.asc',
    az: 'title.asc,created_at.desc,id.asc',
    za: 'title.desc,created_at.desc,id.desc',
    mas_vistas: 'forum_topic_views(vistas).desc.nullslast,created_at.desc,id.desc',
    desconocido: 'created_at.desc,id.desc',
  })) {
    const page = await readForumRows(client, { category: 'Ayuda', search: 'mapas', createdAfter, sort, offset: 24 });
    const params = requests.at(-1);
    assert.equal(params.get('parent_id'), 'is.null');
    assert.equal(params.get('category'), 'eq.Ayuda');
    assert.equal(params.get('created_at'), 'gte.' + createdAfter);
    assert.equal(params.get('or'), '(title.ilike."%mapas%",content.ilike."%mapas%")');
    assert.equal(params.get('order'), order);
    assert.match(params.get('select'), /forum_topic_views\(vistas\)/);
    assert.equal(params.get('offset'), '24');
    assert.equal(params.get('limit'), '25');
    assert.equal(page.rows.length, 24);
    assert.equal(page.hasMore, true);
    assert.equal(page.next.offset, 48);
  }
});

test('Los contadores incluyen temas de otros lotes y se reutilizan al cargar más', async () => {
  for (const [sort, relation] of [['mas_likes', 'forum_likes'], ['mas_respuestas', 'forum_posts'], ['menos_respuestas', 'forum_posts']]) {
    const counts = Array.from({ length: 501 }, (_, id) => ({
      id, total: [{ count: id === 500 ? (sort === 'menos_respuestas' ? 0 : 8) : 2 }],
    }));
    const { client, requests } = mockForum(params => {
      if (params.has('id')) {
        // Una consulta con IN puede devolver los temas en cualquier orden.
        return params.get('id').slice(4, -1).split(',').reverse().map(id => ({ id: Number(id) }));
      }
      const start = Number(params.get('offset'));
      return counts.slice(start, start + Number(params.get('limit')));
    });
    const filters = { sort, category: 'General', createdAfter: '2026-01-01T00:00:00Z', search: 'mapa' };
    const first = await readForumRows(client, filters);
    const second = await readForumRows(client, { ...filters, ...first.next });
    assert.deepEqual([...first.rows, ...second.rows].map(row => row.id), [500, ...Array.from({ length: 47 }, (_, i) => i)]);
    assert.equal(requests.length, 4);
    for (const request of requests.slice(0, 2)) {
      assert.equal(request.get('select'), `id,total:${relation}(count)`);
      assert.equal(request.get('order'), 'created_at.desc,id.asc');
    }
    for (const request of requests) {
      assert.equal(request.get('category'), 'eq.General');
      assert.equal(request.get('created_at'), 'gte.' + filters.createdAfter);
      assert.match(request.get('or'), /mapa/);
    }
  }
});

test('Las respuestas del detalle mantienen su orden cronológico y su paginación independiente', async () => {
  const { client, requests } = mockForum(() => Array.from({ length: 16 }, (_, id) => ({ id })));
  const page = await readForumRows(client, { parentId: 'tema', sort: 'mas_likes', category: 'Ayuda', createdAfter: '2026-01-01' });
  assert.equal(requests.length, 1);
  assert.equal(requests[0].get('parent_id'), 'eq.tema');
  assert.doesNotMatch(requests[0].get('select'), /forum_topic_views/);
  assert.equal(requests[0].get('order'), 'created_at.asc,id.asc');
  assert.equal(requests[0].has('category'), false);
  assert.equal(requests[0].has('created_at'), false);
  assert.equal(page.rows.length, 15);
  assert.equal(page.hasMore, true);
});

test('El buscador de comentarios filtra solo al padre correcto antes de paginar por fecha', async () => {
  const { client, requests } = mockForum(() => []);
  await readForumRows(client, { parentId: 'tema', sort: 'recientes', search: '100%_mod', offset: 15 });
  const [query] = requests;
  assert.equal(query.get('parent_id'), 'eq.tema');
  assert.equal(query.get('content'), 'ilike.%100\\%\\_mod%');
  assert.equal(query.get('order'), 'created_at.desc,id.desc');
  assert.equal(query.get('offset'), '15');
  assert.equal(query.get('limit'), '16');
});

test('Los temas relacionados excluyen el actual y sus respuestas y muestran otros recientes si la categoría está vacía', async () => {
  for (const related of [true, false]) {
    const { client, requests } = mockForum(query => !related && query.has('category') ? [] : [
      { id: 'otro', reply_totals: [{ count: 4 }], like_totals: [{ count: 6 }] },
    ]);
    const result = await readRelatedTopics(client, { id: 'actual', category: 'General' });
    assert.equal(result.related, related);
    assert.equal(result.posts[0].replies_count, 4);
    assert.equal(result.posts[0].likes_count, 6);
    assert.equal(requests.length, related ? 1 : 2);
    assert.equal(requests[0].get('category'), 'eq.General');
    if (!related) assert.equal(requests[1].has('category'), false);
    for (const request of requests) {
      assert.equal(request.get('id'), 'neq.actual');
      assert.equal(request.get('parent_id'), 'is.null');
      assert.equal(request.get('limit'), '5');
      assert.equal(request.get('order'), 'created_at.desc,id.desc');
    }
  }
});

test('Populares pide solo cinco temas por vistas con los mismos filtros y desempata por fecha', async () => {
  const { client, requests } = mockForum(() => [
    { id: 'antiguo', forum_topic_views: { vistas: 940 }, reply_totals: [{ count: 12 }], like_totals: [{ count: 35 }] },
    { id: 'nuevo', forum_topic_views: null, reply_totals: [], like_totals: [] },
  ]);
  const createdAfter = '2026-01-01T00:00:00Z';
  const posts = await readPopularTopics(client, { category: 'Ayuda', createdAfter, search: 'mapas', sort: 'az' });
  assert.equal(requests.length, 1);
  const [query] = requests;
  assert.equal(query.get('parent_id'), 'is.null');
  assert.equal(query.get('category'), 'eq.Ayuda');
  assert.equal(query.get('created_at'), 'gte.' + createdAfter);
  assert.equal(query.get('or'), '(title.ilike."%mapas%",content.ilike."%mapas%")');
  assert.equal(query.get('order'), 'forum_topic_views(vistas).desc.nullslast,created_at.desc,id.desc');
  assert.equal(query.get('limit'), '5');
  assert.match(query.get('select'), /reply_totals:forum_posts\(count\)/);
  assert.match(query.get('select'), /like_totals:forum_likes\(count\)/);
  assert.doesNotMatch(query.get('select'), /image_url/);
  assert.deepEqual(posts, [
    { id: 'antiguo', vistas: 940, replies_count: 12, likes_count: 35 },
    { id: 'nuevo', vistas: 0, replies_count: 0, likes_count: 0 },
  ]);
});

test('Sin estadísticas de vistas, populares ordena por respuestas y conserva el límite', async () => {
  const { client } = mockForum(params => {
    if (params.get('select').includes('forum_topic_views')) {
      return Response.json({ code: 'PGRST200', message: 'Missing forum_topic_views' }, { status: 400 });
    }
    if (!params.has('id')) return Array.from({ length: 8 }, (_, id) => ({ id, total: [{ count: id }] }));
    return params.get('id').slice(4, -1).split(',').reverse().map(id => ({
      id: Number(id), reply_totals: [{ count: Number(id) }], like_totals: [{ count: Number(id) + 1 }],
    }));
  });
  const posts = await readPopularTopics(client, {});
  assert.deepEqual(posts.map(post => post.replies_count), [7, 6, 5, 4, 3]);
  assert.deepEqual(posts.map(post => post.likes_count), [8, 7, 6, 5, 4]);
  assert.ok(posts.every(post => post.vistas === null));
});
