import { FORUM_SORT_OPTIONS } from '../config/forumFilters.js';

const FORUM_FIELDS = 'id,user_id,parent_id,title,content,category,image_url,created_at,updated_at,users(username,avatar),reply_totals:forum_posts(count),like_totals:forum_likes(count)';
const TOPIC_FIELDS = FORUM_FIELDS + ',forum_topic_views(vistas)';
const TOPICS_PER_PAGE = 24;
const REPLIES_PER_PAGE = 15;

// Las instalaciones que aún no tienen la migración deben poder abrir el foro.
export async function selectForumTopics(request, sort) {
  const result = await request(TOPIC_FIELDS);
  if (result.error?.code !== 'PGRST200' || !result.error.message?.includes('forum_topic_views')) return result;
  if (sort === 'mas_vistas') throw new Error('El orden por vistas aún no está disponible.', { cause: result.error });
  return request(FORUM_FIELDS);
}

function topics(client, fields, { category, search, createdAfter }) {
  let query = client.from('forum_posts').select(fields).is('parent_id', null);
  if (category) query = query.eq('category', category);
  if (createdAfter) query = query.gte('created_at', createdAfter);
  if (search) {
    const pattern = JSON.stringify('%' + search.replace(/[\\_%*]/g, '\\$&') + '%');
    query = query.or(`title.ilike.${pattern},content.ilike.${pattern}`);
  }
  return query;
}

// Los contadores son relaciones. Solo necesitamos los identificadores y el
// contador elegido para ordenar todos los resultados antes de paginar.
async function rankTopics(client, filters, ordering) {
  const batchSize = 500;
  const rows = [];
  for (let offset = 0; ; offset += batchSize) {
    const { data, error } = await topics(client, `id,total:${ordering.countRelation}(count)`, filters)
      .order('created_at', { ascending: false }).order('id')
      .range(offset, offset + batchSize - 1).abortSignal(filters.signal);
    if (error?.code === 'PGRST103' && offset) break;
    if (error) throw error;
    for (const row of data) rows.push({ id: row.id, count: row.total[0]?.count ?? 0 });
    if (data.length < batchSize) break;
  }
  // El orden estable mantiene los temas más recientes primero en los empates.
  rows.sort((a, b) => ordering.ascending ? a.count - b.count : b.count - a.count);
  return rows.map(row => row.id);
}

export async function readForumRows(client, filters) {
  const { parentId, sort, offset = 0, signal } = filters;
  const ordering = FORUM_SORT_OPTIONS.find(option => option.id === sort) ?? FORUM_SORT_OPTIONS[0];
  if (!parentId && ordering.countRelation) {
    const rankedIds = filters.rankedIds ?? await rankTopics(client, filters, ordering);
    const ids = rankedIds.slice(offset, offset + TOPICS_PER_PAGE);
    const next = { offset: offset + ids.length, rankedIds };
    if (!ids.length) return { rows: [], hasMore: false, next };
    const { data, error } = await selectForumTopics(fields =>
      topics(client, fields, filters).in('id', ids).abortSignal(signal));
    if (error) throw error;
    const byId = new Map(data.map(row => [row.id, row]));
    return { rows: ids.map(id => byId.get(id)).filter(Boolean), hasMore: next.offset < rankedIds.length, next };
  }

  const pageSize = parentId ? REPLIES_PER_PAGE : TOPICS_PER_PAGE;
  const load = query => query.range(offset, offset + pageSize).abortSignal(signal);
  const { data, error } = parentId
    ? await load(client.from('forum_posts').select(FORUM_FIELDS).eq('parent_id', parentId).order('created_at').order('id'))
    : await selectForumTopics(fields => {
      const { column, ascending, nullsFirst } = ordering;
      let query = topics(client, fields, filters).order(column, { ascending, nullsFirst });
      if (column !== 'created_at') query = query.order('created_at', { ascending: false });
      return load(query.order('id', { ascending }));
    }, sort);
  if (error) throw error;
  const rows = data.slice(0, pageSize);
  return { rows, hasMore: data.length > pageSize, next: { offset: offset + rows.length } };
}
