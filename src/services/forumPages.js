import { FORUM_SORT_OPTIONS } from '../config/forumFilters.js';

const COUNT_FIELDS = 'reply_totals:forum_posts(count),like_totals:forum_likes(count)';
const FORUM_FIELDS = 'id,user_id,parent_id,title,content,category,image_url,created_at,updated_at,users(username,avatar),' + COUNT_FIELDS;
const TOPIC_FIELDS = FORUM_FIELDS + ',forum_topic_views(vistas)';
const TOPICS_PER_PAGE = 24;
const REPLIES_PER_PAGE = 15;
export const POPULAR_TOPIC_LIMIT = 5;

const missingViews = error => error?.code === 'PGRST200' && error.message?.includes('forum_topic_views');

// Las instalaciones que aún no tienen la migración deben poder abrir el foro.
export async function selectForumTopics(request, sort) {
  const result = await request(TOPIC_FIELDS);
  if (!missingViews(result.error)) return result;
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

function orderTopics(query, { column, ascending, nullsFirst }) {
  query = query.order(column, { ascending, nullsFirst });
  if (column !== 'created_at') query = query.order('created_at', { ascending: false });
  return query.order('id', { ascending });
}

export function forumPostWithCounts({ reply_totals, like_totals, forum_topic_views, ...post }) {
  return {
    ...post,
    vistas: forum_topic_views === undefined ? null : Number(forum_topic_views?.vistas ?? 0),
    replies_count: reply_totals[0]?.count ?? 0,
    likes_count: like_totals[0]?.count ?? 0,
  };
}

export async function readPopularTopics(client, { search, category, createdAfter, signal }) {
  const filters = { search, category, createdAfter, signal };
  const fields = `id,title,content,users(username,avatar),forum_topic_views(vistas),${COUNT_FIELDS}`;
  const ordering = FORUM_SORT_OPTIONS.find(option => option.id === 'mas_vistas');
  const { data, error } = await orderTopics(topics(client, fields, filters), ordering)
    .limit(POPULAR_TOPIC_LIMIT).abortSignal(signal);
  if (missingViews(error)) {
    const { rows } = await readForumRows(client, { ...filters, sort: 'mas_respuestas' }, POPULAR_TOPIC_LIMIT);
    return rows.map(forumPostWithCounts);
  }
  if (error) throw error;
  return data.map(forumPostWithCounts);
}

export async function readRelatedTopics(client, { id, category, signal }) {
  const fields = `id,title,content,created_at,updated_at,image_url,users(username,avatar),${COUNT_FIELDS}`;
  const latest = async category => {
    const { data, error } = await topics(client, fields, { category }).neq('id', id)
      .order('created_at', { ascending: false }).order('id', { ascending: false }).limit(5).abortSignal(signal);
    if (error) throw error;
    return data.map(forumPostWithCounts);
  };
  if (category) {
    const posts = await latest(category);
    if (posts.length) return { related: true, posts };
  }
  return { related: false, posts: await latest() };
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

export async function readForumRows(client, filters, topicLimit = TOPICS_PER_PAGE) {
  const { parentId, sort, offset = 0, signal } = filters;
  const ordering = FORUM_SORT_OPTIONS.find(option => option.id === sort) ?? FORUM_SORT_OPTIONS[0];
  if (!parentId && ordering.countRelation) {
    const rankedIds = filters.rankedIds ?? await rankTopics(client, filters, ordering);
    const ids = rankedIds.slice(offset, offset + topicLimit);
    const next = { offset: offset + ids.length, rankedIds };
    if (!ids.length) return { rows: [], hasMore: false, next };
    const { data, error } = await selectForumTopics(fields =>
      topics(client, fields, filters).in('id', ids).abortSignal(signal));
    if (error) throw error;
    const byId = new Map(data.map(row => [row.id, row]));
    return { rows: ids.map(id => byId.get(id)).filter(Boolean), hasMore: next.offset < rankedIds.length, next };
  }

  const pageSize = parentId ? REPLIES_PER_PAGE : topicLimit;
  const load = query => query.range(offset, offset + pageSize).abortSignal(signal);
  const loadReplies = () => {
    const ascending = sort !== 'recientes';
    let query = client.from('forum_posts').select(FORUM_FIELDS).eq('parent_id', parentId);
    if (filters.search) query = query.ilike('content', '%' + filters.search.replace(/[\\_%*]/g, '\\$&') + '%');
    return load(query.order('created_at', { ascending }).order('id', { ascending }));
  };
  const { data, error } = parentId ? await loadReplies()
    : await selectForumTopics(fields => load(orderTopics(topics(client, fields, filters), ordering)), sort);
  if (error) throw error;
  const rows = data.slice(0, pageSize);
  return { rows, hasMore: data.length > pageSize, next: { offset: offset + rows.length } };
}
