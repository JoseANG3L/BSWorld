import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { VisitContext } from './useVisitState';

const EMPTY = { items: [], offset: 0, hasMore: false, loading: true, error: null };
const CACHE_DURATION = 120_000;

export function useCollectionPages(fetchPage, { search = '', ownerId, createdAfter, sort = 'recientes', pageSize = 12, slot, revision = 0, keepVisitData = false } = {}) {
  const visit = useContext(VisitContext);
  const signature = JSON.stringify([search.trim(), ownerId, createdAfter, sort, pageSize, revision]);
  const readSaved = () => {
    const saved = visit?.get(slot);
    return saved?.signature === signature && (keepVisitData || saved.expires > Date.now()) ? saved : null;
  };
  const [result, setResult] = useState(() => readSaved() ?? { signature, state: EMPTY });
  const active = useRef(null);

  const request = useCallback(async session => {
    if (!session || session.busy) return;
    session.busy = true;
    setResult({ signature: session.signature, state: { ...session.state, loading: true, error: null } });
    try {
      const page = await fetchPage({
        ...session.options,
        offset: session.state.offset,
        signal: session.controller.signal,
      });
      if (active.current !== session) return;
      const seen = new Set(session.state.items.map(item => item.id));
      session.state = {
        items: [...session.state.items, ...page.items.filter(item => !seen.has(item.id))],
        offset: session.state.offset + page.items.length,
        hasMore: page.hasMore,
        loading: false,
        error: null,
      };
      const saved = { signature: session.signature, state: session.state, expires: Date.now() + CACHE_DURATION };
      if (slot) visit?.set(slot, saved);
      setResult(saved);
    } catch (error) {
      if (active.current === session) {
        session.state = { ...session.state, loading: false, error };
        setResult({ signature: session.signature, state: session.state });
      }
    } finally {
      session.busy = false;
    }
  }, [fetchPage, slot, visit]);

  useEffect(() => {
    const saved = slot && visit?.get(slot);
    const restored = saved?.signature === signature && (keepVisitData || saved.expires > Date.now()) ? saved : null;
    const session = {
      signature,
      options: { search: search.trim(), ownerId, createdAfter, sort, pageSize },
      controller: new AbortController(),
      state: restored?.state ?? EMPTY,
      busy: false,
    };
    active.current = session;
    if (restored) setResult(restored);
    const timer = restored ? null : setTimeout(() => request(session), search.trim() ? 250 : 0);
    return () => {
      if (timer !== null) clearTimeout(timer);
      session.controller.abort();
      if (active.current === session) active.current = null;
    };
  }, [request, search, ownerId, createdAfter, sort, pageSize, signature, slot, visit, keepVisitData]);

  return {
    ...(result.signature === signature ? result.state : EMPTY),
    loadMore: () => request(active.current),
  };
}
