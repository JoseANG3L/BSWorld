export async function readProfileServerLikes(client, profileId, signal) {
  const rows = [];
  const pageSize = 250;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await client.rpc('get_user_liked_servers', { p_user_id: profileId })
      .order('server_id').range(offset, offset + pageSize - 1).abortSignal(signal);
    if (error?.code === 'PGRST103' && offset) break;
    if (error) throw error;
    rows.push(...data);
    if (data.length < pageSize) break;
  }
  return rows;
}

export function applyServerVote(rows, profileId, change) {
  if (!change) return rows;
  // Un visitante cambia el total, pero solo el dueño puede quitar su favorito.
  if (change.viewer === profileId && !change.liked) {
    return rows.filter(row => row.server_id !== change.id);
  }
  return rows.map(row => row.server_id === change.id ? { ...row, likes_count: change.count } : row);
}

export function profileServerEntries(rows, servers) {
  if (!rows.length) return [];
  const online = new Map(servers.map(server => [server.id, server]));
  return rows.map(({ server_id: id, liked_on, likes_count }) => {
    const server = online.get(id) ?? { id, address: id, name: id, unavailable: true };
    return {
      id, server, tipo: 'servidor', titulo: server.name,
      tags: [id, server.language, server.version, server.build?.toString()].filter(Boolean),
      creado: liked_on,
      likes_count: Number(likes_count)
    };
  });
}

// Un voto anterior a la migración no tiene fecha. Se deja al final en ambos órdenes.
export function compareProfileDates(a, b, newestFirst) {
  if (!a.creado || !b.creado) return Number(Boolean(b.creado)) - Number(Boolean(a.creado));
  return (newestFirst ? -1 : 1) * (Date.parse(a.creado) - Date.parse(b.creado));
}
