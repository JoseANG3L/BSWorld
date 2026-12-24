import { supabase } from './supabaseClient';

export const FORUM_CATEGORIES = ['General', 'Ayuda', 'Discusión', 'Anuncios', 'Proyectos', 'Off-topic'];

const FIELDS = 'id,user_id,parent_id,title,content,category,image_url,created_at,updated_at,users(username,avatar),reply_totals:forum_posts(count),like_totals:forum_likes(count)';
const TOPICS_PER_PAGE = 24;
const REPLIES_PER_PAGE = 15;

async function withCounts(posts, userId, signal) {
  const liked = new Set();
  if (userId && posts.length) {
    const { data, error } = await supabase.from('forum_likes').select('post_id')
      .eq('user_id', userId).in('post_id', posts.map(post => post.id)).abortSignal(signal);
    if (error) throw error;
    for (const row of data) liked.add(row.post_id);
  }
  return posts.map(({ reply_totals, like_totals, ...post }) => ({
    ...post,
    replies_count: reply_totals[0]?.count ?? 0,
    likes_count: like_totals[0]?.count ?? 0,
    liked: liked.has(post.id),
  }));
}

export async function getForumPage({ parentId, search, category, userId, offset, signal }) {
  const pageSize = parentId ? REPLIES_PER_PAGE : TOPICS_PER_PAGE;
  let query = supabase.from('forum_posts').select(FIELDS);
  if (parentId) {
    query = query.eq('parent_id', parentId);
  } else {
    query = query.is('parent_id', null);
    if (category) query = query.eq('category', category);
    if (search) {
      const pattern = JSON.stringify('%' + search.replace(/[\\_%*]/g, '\\$&') + '%');
      query = query.or(`title.ilike.${pattern},content.ilike.${pattern}`);
    }
  }
  const ascending = Boolean(parentId);
  const { data, error } = await query.order('created_at', { ascending }).order('id', { ascending })
    .range(offset, offset + pageSize).abortSignal(signal);
  if (error) throw error;
  const posts = await withCounts(data.slice(0, pageSize), userId, signal);
  return { posts, hasMore: data.length > pageSize };
}

export async function getForumTopic(id, userId, signal) {
  const { data, error } = await supabase.from('forum_posts').select(FIELDS).eq('id', id)
    .abortSignal(signal).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const [post] = await withCounts([data], userId, signal);
  return post;
}

export async function saveForumPost({ userId, post, parentId, title, content, category, imageUrl }) {
  const fields = { content: content.trim() };
  if (!fields.content || fields.content.length > 5000) throw new Error('Escribe un mensaje de hasta 5000 caracteres.');
  if (!(parentId || post?.parent_id)) {
    fields.title = title.trim();
    if (!fields.title || fields.title.length > 150) throw new Error('El título debe tener entre 1 y 150 caracteres.');
    fields.category = category;
    fields.image_url = imageUrl.trim() || null;
    if (fields.image_url && !/^https:\/\/[^\s]+$/i.test(fields.image_url)) throw new Error('Usa un enlace HTTPS para la imagen.');
  }
  const query = post
    ? supabase.from('forum_posts').update({ ...fields, updated_at: new Date().toISOString() }).eq('id', post.id).eq('user_id', userId)
    : supabase.from('forum_posts').insert({ ...fields, user_id: userId, parent_id: parentId ?? null });
  const { data, error } = await query.select('id').single();
  if (error) throw error;
  return data.id;
}

export async function deleteForumPost(id) {
  const { error } = await supabase.from('forum_posts').delete().eq('id', id).select('id').single();
  if (error) throw error;
}

export async function changeForumLike(postId, userId, liked) {
  const query = supabase.from('forum_likes');
  const { error } = liked
    ? await query.insert({ post_id: postId, user_id: userId })
    : await query.delete().eq('post_id', postId).eq('user_id', userId);
  if (error && !(liked && error.code === '23505')) throw error;
}
