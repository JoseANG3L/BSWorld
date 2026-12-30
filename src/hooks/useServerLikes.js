import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { useAuth } from '../context/AuthContext';
import { createServerLikes } from '../services/serverLikes';
import { supabase } from '../services/supabaseClient';
import { useVisitState } from './useVisitState';

const likes = createServerLikes(supabase);

export function useServerLikeChange() {
  return useSyncExternalStore(likes.subscribeChanges, likes.getLastChange);
}

export function useServerLike(server) {
  const { user, loading } = useAuth();
  const viewer = user?.id;
  const subscribe = useCallback(notify => loading ? () => {} : likes.subscribe(server.id, viewer, notify),
    [loading, server, viewer]);
  const state = useSyncExternalStore(subscribe, () => likes.get(server.id, viewer));
  return { state, loading, viewer, toggle: () => likes.toggle(server.id, viewer) };
}

export function useServerLikeCounts(servers, enabled) {
  const { user, loading } = useAuth();
  const viewer = user?.id;
  // Al volver del detalle se restaura el orden anterior mientras llegan los totales.
  const [counts, setCounts] = useVisitState('server-like-counts', null);
  useEffect(() => {
    if (!enabled || loading || !servers.length) return;
    return likes.subscribeCounts(servers, viewer, setCounts);
  }, [enabled, loading, servers, viewer, setCounts]);
  return enabled ? counts : null;
}
