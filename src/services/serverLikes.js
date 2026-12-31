import { retryServerRead } from './serverRetry.js';

const BATCH_SIZE = 100;

export function compareServersByLikes(a, b, counts) {
  return (counts.get(b.id) ?? -1) - (counts.get(a.id) ?? -1)
    || b.players - a.players
    || a.name.localeCompare(b.name, 'es')
    || a.id.localeCompare(b.id);
}

function stats(row) {
  return { count: Number(row.likes_count), liked: row.liked_by_me, saving: false };
}

// Las tarjetas que se montan juntas comparten una consulta. Una escritura
// pendiente sigue disponible al pasar del listado al detalle y viceversa.
export function createServerLikes(client) {
  const entries = new Map();
  const queued = new Set();
  const changeListeners = new Set();
  let lastChange = null;

  function subscribeChanges(notify) {
    changeListeners.add(notify);
    return () => changeListeners.delete(notify);
  }

  function publish(entry, value) {
    entry.value = value;
    entry.listeners.forEach(notify => notify());
  }

  // Un voto o un cambio de pantalla puede invalidar una sola lectura del lote.
  function cancelRead(entry) {
    const batch = entry.batch;
    if (!batch) return;
    entry.batch = null;
    batch.pending.delete(entry);
    if (!batch.pending.size) batch.controller.abort();
  }

  function release(entry) {
    if (!entry.listeners.size && !entry.value?.saving && entries.get(entry.id) === entry) {
      cancelRead(entry);
      entries.delete(entry.id);
    }
  }

  function readBatch(items) {
    const pending = new Set(items);
    const controller = new AbortController();
    const batch = { pending, controller };
    for (const entry of pending) entry.batch = batch;
    return retryServerRead(async () => {
      const { data, error } = await client.rpc('get_server_likes', { p_server_ids: Array.from(pending, entry => entry.id) });
      if (error) throw error;
      const rows = new Map(data.map(row => [row.server_id, row]));
      for (const entry of pending) {
        const row = rows.get(entry.id);
        if (!row) continue;
        pending.delete(entry);
        entry.batch = null;
        publish(entry, stats(row));
      }
      if (pending.size) throw new Error('Faltan contadores de Me gusta.');
    }, controller.signal, () => {
      // Mantener los valores conocidos mientras se recuperan los pendientes.
      for (const entry of pending) {
        if (!entry.value) publish(entry, { failed: true });
      }
    });
  }

  function flush() {
    const batch = [...queued].filter(entry => entry.listeners.size && !entry.batch && !entry.value?.saving && entries.get(entry.id) === entry);
    queued.clear();
    for (let i = 0; i < batch.length; i += BATCH_SIZE) readBatch(batch.slice(i, i + BATCH_SIZE));
  }

  function schedule(entry) {
    if (!queued.size) queueMicrotask(flush);
    queued.add(entry);
  }

  function subscribe(id, viewer, notify) {
    let entry = entries.get(id);
    if (!entry || entry.viewer !== viewer) {
      if (entry) cancelRead(entry);
      entry = { id, viewer, listeners: new Set(), value: null };
      entries.set(id, entry);
    }
    // Las tarjetas que aparecen al desplazarse reutilizan los datos del orden por likes.
    if (!entry.listeners.size) schedule(entry);
    entry.listeners.add(notify);
    return () => {
      entry.listeners.delete(notify);
      queueMicrotask(() => release(entry));
    };
  }

  function get(id, viewer) {
    const entry = entries.get(id);
    return entry && entry.viewer === viewer ? entry.value : null;
  }

  function subscribeCounts(servers, viewer, onCounts) {
    let active = true;
    let scheduled = false;
    // Esperar al último lote evita reordenar la cuadrícula con cada respuesta.
    function update() {
      if (scheduled) return;
      scheduled = true;
      queueMicrotask(() => {
        scheduled = false;
        if (!active) return;
        const counts = new Map();
        for (const { id } of servers) {
          const value = get(id, viewer);
          if (!value) return;
          if (!value.failed) counts.set(id, value.count);
        }
        onCounts(counts);
      });
    }
    const unsubscribe = servers.map(({ id }) => subscribe(id, viewer, update));
    update();
    return () => {
      active = false;
      unsubscribe.forEach(stop => stop());
    };
  }

  async function toggle(id, viewer) {
    const entry = entries.get(id);
    const current = get(id, viewer);
    if (!viewer || !current || current.saving) return;
    cancelRead(entry);
    if (current.failed) {
      publish(entry, null);
      schedule(entry);
      return;
    }
    publish(entry, { ...current, saving: true });
    try {
      const { data, error } = await client.rpc('set_server_like', { p_server_id: id, p_liked: !current.liked });
      if (error) throw error;
      const saved = stats(data[0]);
      publish(entry, saved);
      lastChange = { id, viewer, liked: saved.liked, count: saved.count };
      changeListeners.forEach(notify => notify());
    } catch (error) {
      publish(entry, current);
      schedule(entry);
      throw error;
    } finally {
      release(entry);
    }
  }

  return { subscribe, subscribeCounts, get, toggle, subscribeChanges, getLastChange: () => lastChange };
}
