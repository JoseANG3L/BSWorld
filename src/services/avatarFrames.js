import { supabase } from './supabaseClient';

const CACHE_TTL = 90_000;
const BATCH_SIZE = 100;
const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const cache = new Map();
const listeners = new Map();
const queued = new Set();
const pending = new Set();
const refreshAfterRead = new Set();
const localChanges = new Map();
const realtimeChanges = new Map();
let flushTimer;
let realtimeChannel;

export function avatarFrameKey(userId, username) {
  if (typeof userId === 'string' && UUID.test(userId)) return `id:${userId.toLowerCase()}`;
  const name = typeof username === 'string' ? username.trim().toLowerCase() : '';
  return name && name.length <= 100 ? `name:${name}` : null;
}

export function getAvatarFrame(key) {
  return cache.get(key)?.frame;
}

function storeFrame(key, userId, frame) {
  const previous = cache.get(key)?.frame;
  cache.set(key, { userId, frame, expires: Date.now() + CACHE_TTL });
  if (previous !== frame) listeners.get(key)?.forEach(listener => listener());
}

function queueFrame(key, force = false) {
  if (pending.has(key)) {
    if (force) refreshAfterRead.add(key);
    return;
  }
  if (queued.has(key) || (!force && cache.get(key)?.expires > Date.now())) return;
  queued.add(key);
  if (flushTimer === undefined) flushTimer = setTimeout(flushFrames, 0);
}

async function readFrameBatch(keys) {
  const startedAt = Date.now();
  const startingEntries = keys.map(key => cache.get(key));
  keys.forEach(key => pending.add(key));
  try {
    const { data, error } = await supabase.rpc('get_public_avatar_frames', {
      p_user_ids: keys.filter(key => key.startsWith('id:')).map(key => key.slice(3)),
      p_usernames: keys.filter(key => key.startsWith('name:')).map(key => key.slice(5))
    });
    if (error) throw error;
    const rows = new Map((data || []).map(row => [row.lookup_key, row]));
    keys.forEach((key, index) => {
      // An equip/unequip response received during the request is already more recent.
      if (refreshAfterRead.has(key) || cache.get(key) !== startingEntries[index]) return;
      const row = rows.get(key);
      const event = realtimeChanges.get(row?.user_id);
      if (event?.at >= startedAt && event.frameId !== (row?.frame?.id ?? null)) {
        refreshAfterRead.add(key);
        return;
      }
      const recentChange = localChanges.get(row?.user_id);
      const frame = recentChange?.at >= startedAt ? recentChange.frame : row?.frame ?? null;
      storeFrame(key, row?.user_id || null, frame);
    });
  } catch (error) {
    console.error('No se pudieron actualizar los marcos de avatar:', error);
  } finally {
    keys.forEach(key => {
      pending.delete(key);
      if (refreshAfterRead.delete(key) && listeners.has(key)) queueFrame(key, true);
    });
  }
}

function flushFrames() {
  flushTimer = undefined;
  const keys = [...queued];
  queued.clear();
  for (let index = 0; index < keys.length; index += BATCH_SIZE) {
    void readFrameBatch(keys.slice(index, index + BATCH_SIZE));
  }
  if (cache.size > 1500) {
    for (const [key, entry] of cache) {
      if (!listeners.has(key) && entry.expires < Date.now()) cache.delete(key);
    }
  }
}

export function subscribeAvatarFrame(key, listener) {
  if (!key) return () => {};
  if (!listeners.has(key)) listeners.set(key, new Set());
  listeners.get(key).add(listener);
  connectRealtime();
  queueFrame(key);
  return () => {
    const subscribers = listeners.get(key);
    subscribers?.delete(listener);
    if (!subscribers?.size) listeners.delete(key);
  };
}

function refreshEquippedFrame({ eventType, new: current, old }) {
  const userId = eventType === 'DELETE' ? old?.user_id : current?.user_id;
  const frameId = eventType === 'DELETE' ? null : current?.frame_id;
  if (!UUID.test(userId || '') || frameId === undefined) return;
  realtimeChanges.set(userId, { frameId, at: Date.now() });
  if (realtimeChanges.size > 1500) realtimeChanges.delete(realtimeChanges.keys().next().value);

  const idKey = avatarFrameKey(userId);
  const keys = new Set([idKey]);
  for (const [key, entry] of cache) {
    if (entry.userId === userId) keys.add(key);
  }
  for (const key of keys) {
    const entry = cache.get(key);
    if (entry && (entry.frame?.id ?? null) === frameId) continue;
    if (listeners.has(key)) queueFrame(key, true);
    else if (entry) cache.delete(key);
  }
}

function connectRealtime() {
  if (realtimeChannel) return;
  realtimeChannel = supabase.channel('bsworld-public-avatar-frames')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'profile_equipped_frames' }, refreshEquippedFrame)
    .subscribe(status => {
      // Reconcile visible avatars on subscription or reconnection in case changes were missed.
      if (status === 'SUBSCRIBED') {
        for (const key of listeners.keys()) queueFrame(key, true);
      }
    });
}

export function rememberAvatarFrame(userId, username, frame, startedAt = Date.now()) {
  const idKey = avatarFrameKey(userId);
  if (!idKey) return;
  if (localChanges.get(userId)?.at > startedAt) return;
  const keys = new Set([idKey, avatarFrameKey(null, username)]);
  // Resolve cached legacy usernames that refer to the same profile.
  for (const [key, entry] of cache) {
    if (entry.userId === userId) keys.add(key);
  }
  for (const key of keys) {
    if (key) storeFrame(key, userId, frame);
  }
}

function applyFrameChange(userId, username, frame) {
  localChanges.set(userId, { at: Date.now(), frame });
  rememberAvatarFrame(userId, username, frame);
}

const channel = typeof window !== 'undefined' && typeof BroadcastChannel !== 'undefined'
  ? new BroadcastChannel('bsworld-avatar-frames') : null;

channel?.addEventListener('message', ({ data }) => {
  if (data?.userId) applyFrameChange(data.userId, data.username, data.frame ?? null);
});

export function publishAvatarFrame(userId, username, frame) {
  applyFrameChange(userId, username, frame);
  channel?.postMessage({ userId, username, frame });
}

if (typeof window !== 'undefined') {
  window.addEventListener('focus', () => {
    for (const key of listeners.keys()) queueFrame(key);
  });
}
