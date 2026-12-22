import { supabase } from './supabaseClient';
import { CARD_COLUMNS, literalPattern } from './catalog';
import { COLLECTION_SORT_OPTIONS } from '../config/collectionFilters';

export const MAX_COLLECTION_MODS = 100;
export const MAX_COLLECTION_TITLE = 120;
export const MAX_COLLECTION_DESCRIPTION = 3000;

const COLLECTION_COLUMNS = 'id,owner_id,title,description,created_at,updated_at,owner_name,owner_avatar,mod_count,preview_images,vistas,likes_count,liked_by_me,viewer_id';
const PICKER_COLUMNS = 'id,titulo,imagen,tipo';
let revision = 0;
const revisionListeners = new Set();
const collectionVersions = new Map();
const statsCache = new Map();
const statsListeners = new Map();
const viewedCollections = new Set();
let statsVersion = 0;
const engagementRevisionListeners = new Set();
let likesRevision = 0;
const likesRevisionListeners = new Set();
export const collectionRevision = () => revision;
export const collectionDetailRevision = id => collectionVersions.get(id) ?? 0;
export const collectionLikesRevision = () => likesRevision;
export const collectionEngagementRevision = () => statsVersion;

export function subscribeCollectionRevision(listener) {
  revisionListeners.add(listener);
  return () => revisionListeners.delete(listener);
}

export function subscribeCollectionLikesRevision(listener) {
  likesRevisionListeners.add(listener);
  return () => likesRevisionListeners.delete(listener);
}

export function subscribeCollectionEngagementRevision(listener) {
  engagementRevisionListeners.add(listener);
  return () => engagementRevisionListeners.delete(listener);
}

function invalidateCollections(id) {
  revision++;
  if (id) collectionVersions.set(id, revision);
  revisionListeners.forEach(listener => listener());
}

export function getCollectionStats(id) {
  return statsCache.get(id) ?? null;
}

export function subscribeCollectionStats(id, listener) {
  const listeners = statsListeners.get(id) ?? new Set();
  listeners.add(listener);
  statsListeners.set(id, listeners);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) statsListeners.delete(id);
  };
}

function publishCollectionStats(id, fields, mutationVersion) {
  const previous = statsCache.get(id);
  statsCache.set(id, { ...previous, ...fields, mutationVersion: mutationVersion ?? previous?.mutationVersion ?? 0 });
  statsListeners.get(id)?.forEach(listener => listener());
}

function rememberCollectionStats(collection, requestVersion) {
  const previous = statsCache.get(collection.id);
  if ((previous?.mutationVersion ?? 0) > requestVersion) return;
  const { vistas, likes_count, liked_by_me, viewer_id } = collection;
  publishCollectionStats(collection.id, { vistas, likes_count, liked_by_me, viewer_id });
}

export async function setCollectionLike(id, liked) {
  const { data, error } = await supabase.rpc('set_mod_collection_like', { p_collection_id: id, p_liked: liked });
  if (error) throw error;
  publishCollectionStats(id, data, ++statsVersion);
  engagementRevisionListeners.forEach(listener => listener());
  likesRevision++;
  likesRevisionListeners.forEach(listener => listener());
  return data;
}

export async function registerCollectionView(id) {
  const key = `viewed_collection_${id}`;
  if (viewedCollections.has(id)) return;
  try {
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, 'true');
  } catch { /* Continue with the in-memory session guard. */ }
  viewedCollections.add(id);
  try {
    const { data, error } = await supabase.rpc('register_mod_collection_view', { p_collection_id: id });
    if (error) throw error;
    publishCollectionStats(id, { vistas: data }, ++statsVersion);
    engagementRevisionListeners.forEach(listener => listener());
  } catch (error) {
    viewedCollections.delete(id);
    try { sessionStorage.removeItem(key); } catch { /* In-memory guard already cleared. */ }
    throw error;
  }
}

function withSignal(query, signal) {
  return signal ? query.abortSignal(signal) : query;
}

export async function getPublishedCollectionStats(ownerId, signal) {
  if (!ownerId) return { count: 0, vistas: 0, likes: 0 };
  const { data, error } = await withSignal(supabase.rpc('get_published_collection_stats', { p_owner_id: ownerId }), signal);
  if (error) throw error;
  return { count: Number(data.count) || 0, vistas: Number(data.vistas) || 0, likes: Number(data.likes) || 0 };
}

export async function getUserLikedCollectionCount(userId, signal) {
  if (!userId) return 0;
  const { data, error } = await withSignal(supabase.rpc('get_user_liked_collection_count', { p_user_id: userId }), signal);
  if (error) throw error;
  return Number(data) || 0;
}

export async function getUserLikedCollections(userId, signal) {
  if (!userId) return [];
  const requestVersion = statsVersion;
  const pageSize = 250;
  const rows = [];
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await withSignal(supabase.rpc('get_user_liked_collections', { p_user_id: userId })
      .select(COLLECTION_COLUMNS).order('id').range(offset, offset + pageSize - 1), signal);
    if (error?.code === 'PGRST103' && offset) break;
    if (error) throw error;
    rows.push(...data);
    if (data.length < pageSize) break;
  }
  rows.forEach(collection => rememberCollectionStats(collection, requestVersion));
  return rows;
}

export async function getCollectionsPage({ search = '', ownerId, createdAfter, sort = 'recientes', offset = 0, pageSize = 12, signal } = {}) {
  const requestVersion = statsVersion;
  let query = supabase.from('public_mod_collections').select(COLLECTION_COLUMNS);
  if (ownerId) query = query.eq('owner_id', ownerId);
  if (createdAfter) query = query.gte('created_at', createdAfter);
  if (search.trim()) {
    const pattern = JSON.stringify(literalPattern([search.trim()]));
    query = query.or(`title.imatch.${pattern},description.imatch.${pattern},owner_name.imatch.${pattern}`);
  }
  const ordering = COLLECTION_SORT_OPTIONS.find(option => option.id === sort) || COLLECTION_SORT_OPTIONS[0];
  query = query.order(ordering.column, { ascending: ordering.ascending });
  if (ordering.column !== 'created_at') query = query.order('created_at', { ascending: false });
  const { data, error } = await withSignal(query.order('id').range(offset, offset + pageSize), signal);
  if (error?.code === 'PGRST103' && offset) return { items: [], hasMore: false };
  if (error) throw error;
  const items = data.slice(0, pageSize);
  items.forEach(collection => rememberCollectionStats(collection, requestVersion));
  return { items, hasMore: data.length > pageSize };
}

export async function getCollection(id, signal) {
  const requestVersion = statsVersion;
  const [{ data: collection, error }, { data: rows, error: itemsError }] = await Promise.all([
    withSignal(supabase.from('public_mod_collections').select(COLLECTION_COLUMNS).eq('id', id).maybeSingle(), signal),
    withSignal(supabase.from('mod_collection_items').select(`position,mod:content(${CARD_COLUMNS})`)
      .eq('collection_id', id).order('position'), signal),
  ]);
  if (error) throw error;
  if (!collection) return null;
  if (itemsError) throw itemsError;
  rememberCollectionStats(collection, requestVersion);
  const mods = rows.map(row => row.mod).filter(mod => mod?.estado === 'aceptado' && mod.visibilidad === 'publico' && mod.parent_id == null);
  return { ...collection, mods, mod_count: mods.length, preview_images: mods.map(mod => mod.imagen).filter(Boolean).slice(0, 3) };
}

export async function searchCollectionMods({ search = '', offset = 0, pageSize = 12, signal } = {}) {
  let query = supabase.from('content').select(PICKER_COLUMNS)
    .eq('estado', 'aceptado').eq('visibilidad', 'publico').is('parent_id', null);
  if (search.trim()) query = query.filter('titulo', 'imatch', literalPattern([search.trim()]));
  const { data, error } = await withSignal(query.order('creado', { ascending: false, nullsFirst: false }).order('id')
    .range(offset, offset + pageSize), signal);
  if (error?.code === 'PGRST103' && offset) return { items: [], hasMore: false };
  if (error) throw error;
  return { items: data.slice(0, pageSize), hasMore: data.length > pageSize };
}

export async function saveCollection({ id, title, description, mods, create }) {
  const { data, error } = await supabase.rpc('save_mod_collection', {
    p_id: id,
    p_title: title.trim(),
    p_description: description.trim(),
    p_mod_ids: mods.map(mod => mod.id),
    p_create: create,
  });
  if (error) throw error;
  invalidateCollections(id);
  return data;
}

export async function updateCollectionSection({ id, updatedAt, field, value }) {
  const changes = {
    title: () => ({ p_title: value.trim() }),
    description: () => ({ p_description: value.trim() }),
    mods: () => ({ p_mod_ids: value.map(mod => mod.id) }),
  };
  if (!Object.hasOwn(changes, field)) throw new Error('Apartado de colección desconocido.');
  const { data, error } = await supabase.rpc('update_mod_collection_section', {
    p_id: id,
    p_expected_updated_at: updatedAt,
    ...changes[field](),
  });
  if (error) throw error;
  invalidateCollections(id);
  return data;
}

export async function deleteCollection(id) {
  const { error } = await supabase.rpc('delete_mod_collection', { p_id: id });
  if (error) throw error;
  invalidateCollections(id);
}

export async function getCollectionChoices({ modId, ownerId, search, offset, pageSize, signal }) {
  if (!ownerId || !modId) return { items: [], hasMore: false };
  const page = await getCollectionsPage({ ownerId, search, offset, pageSize, signal });
  if (!page.items.length) return page;

  const { data, error } = await withSignal(supabase.from('mod_collection_items').select('collection_id')
    .eq('mod_id', modId).in('collection_id', page.items.map(collection => collection.id)), signal);
  if (error) throw error;
  const addedTo = new Set(data.map(item => item.collection_id));
  return { ...page, items: page.items.map(collection => ({ ...collection, containsMod: addedTo.has(collection.id) })) };
}

export async function addModToCollection(collectionId, modId) {
  const { data, error } = await supabase.rpc('add_mod_to_collection', {
    p_collection_id: collectionId,
    p_mod_id: modId,
  });
  if (error) throw error;
  if (data) invalidateCollections(collectionId);
  return data;
}
