import assert from 'node:assert/strict';
import test from 'node:test';
import { createClient } from '@supabase/supabase-js';
import { publicationDateStart } from '../src/config/publicationDates.js';
import { readForumRows } from '../src/services/forumPages.js';

function mockForum(rows) {
  const requests = [];
  const client = createClient('https://forum.test', 'test', {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      fetch: async url => {
        const params = new URL(url).searchParams;
        requests.push(params);
        return Response.json(rows(params));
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
