import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../services/supabaseClient';
import { applyServerVote, profileServerEntries, readProfileServerLikes } from '../services/profileServerLikes';
import { usePublicServers } from './usePublicServers';
import { useServerLikeChange } from './useServerLikes';
import { useVisitState } from './useVisitState';

const EMPTY = [];

export function useProfileLikedServers({ profileId, active }) {
  const change = useServerLikeChange();
  const [snapshot, setSnapshot] = useVisitState('profile-liked-servers', null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const current = snapshot?.profileId === profileId ? snapshot : null;
  const needsCount = !active && (!current || current.change !== change);

  useEffect(() => {
    if (!profileId || (!active && !needsCount)) return;
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      if (active) {
        const rows = await readProfileServerLikes(supabase, profileId, signal);
        if (!signal.aborted) setSnapshot({ profileId, change, rows, count: rows.length });
      } else {
        const { data, error } = await supabase.rpc('get_user_liked_server_count', { p_user_id: profileId }).abortSignal(signal);
        if (error) throw error;
        if (!signal.aborted) setSnapshot({ profileId, change, count: Number(data) });
      }
      if (!signal.aborted) setFailed(false);
    }
    load().catch(() => {
      if (!signal.aborted) setFailed(true);
    });
    return () => controller.abort();
  }, [active, attempt, change, needsCount, profileId, setSnapshot]);

  const rows = current?.rows ?? EMPTY;
  const pendingChange = current && current.change !== change ? change : null;
  const favorites = useMemo(() => applyServerVote(rows, profileId, pendingChange), [pendingChange, profileId, rows]);

  const enabled = active && favorites.length > 0;
  const live = usePublicServers({ enabled });
  const items = useMemo(() => profileServerEntries(favorites, live.snapshot?.servers ?? EMPTY),
    [favorites, live.snapshot]);
  const loading = Boolean(profileId && active && ((!current?.rows && !failed) || (enabled && !live.snapshot && !live.error)));
  const count = !profileId ? 0 : current?.rows ? items.length : current ? current.count : failed ? undefined : null;

  return {
    items, count, loading, error: failed, liveError: enabled && live.error,
    retry: () => {
      if (failed) {
        setFailed(false);
        setAttempt(value => value + 1);
      }
      if (enabled && live.error) live.refresh();
    }
  };
}
