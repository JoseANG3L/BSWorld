import { supabase } from './supabaseClient';
import { readForumRows, selectForumTopics } from './forumPages';
import { createForumViewRecorder } from './forumViews';

export const FORUM_CATEGORIES = ['General', 'Ayuda', 'Discusión', 'Anuncios', 'Proyectos', 'Off-topic'];
export const registerForumTopicView = createForumViewRecorder(supabase);

async function withCounts(posts, userId, signal) {
  const liked = new Set();
  if (userId && posts.length) {
    const { data, error } = await supabase.from('forum_likes').select('post_id')
      .eq('user_id', userId).in('post_id', posts.map(post => post.id)).abortSignal(signal);
    if (error) throw error;
    for (const row of data) liked.add(row.post_id);
  }
  return posts.map(({ reply_totals, like_totals, forum_topic_views, ...post }) => ({
    ...post,
    vistas: forum_topic_views === undefined ? null : Number(forum_topic_views?.vistas ?? 0),
    replies_count: reply_totals[0]?.count ?? 0,
    likes_count: like_totals[0]?.count ?? 0,
    liked: liked.has(post.id),
  }));
}

export async function getForumPage(filters) {
  const { rows, hasMore, next } = await readForumRows(supabase, filters);
  const posts = await withCounts(rows, filters.userId, filters.signal);
  return { posts, hasMore, next };
}

export async function getForumTopic(id, userId, signal) {
  const { data, error } = await selectForumTopics(fields => supabase.from('forum_posts').select(fields)
    .eq('id', id).abortSignal(signal).maybeSingle());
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
