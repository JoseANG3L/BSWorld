export function createForumViewRecorder(client) {
  const visits = new Map();

  return async function registerForumTopicView(topic) {
    if (!topic?.id || topic.parent_id || topic.vistas == null) return;
    const id = topic.id;
    const key = `viewed_forum_topic_${id}`;
    if (visits.has(id)) return visits.get(id);
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, '1');
    } catch { /* Si el navegador bloquea el almacenamiento, se usa el registro en memoria. */ }

    const request = (async () => {
      const { data, error } = await client.rpc('register_forum_topic_view', { p_topic_id: id });
      if (error) throw error;
      return Number(data);
    })();
    visits.set(id, request);
    try {
      return await request;
    } catch (error) {
      visits.delete(id);
      try { sessionStorage.removeItem(key); } catch { /* El registro en memoria ya se eliminó. */ }
      throw error;
    }
  };
}
