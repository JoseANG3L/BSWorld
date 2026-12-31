import { useCallback, useEffect, useRef, useState } from 'react';
import { getCachedServers, getPublicServers, SERVER_REFRESH_INTERVAL, subscribeToServerVersions } from '../services/publicServers';
import { retryServerRead } from '../services/serverRetry';

export function usePublicServers({ restoreSnapshot = null, enabled = true, autoRetry = false } = {}) {
  const [restored] = useState(restoreSnapshot);
  const [snapshot, setSnapshot] = useState(() => restored ?? getCachedServers());
  const [loading, setLoading] = useState(!snapshot);
  const [error, setError] = useState(false);
  const request = useRef({ controller: null });

  const refresh = useCallback(async (force = false) => {
    // La actualización periódica no debe iniciar una segunda serie de reintentos.
    const pending = request.current;
    if (autoRetry && pending.controller) return;
    const controller = new AbortController();
    pending.controller = controller;
    const read = () => getPublicServers({ force });
    setLoading(true);
    setError(false);
    try {
      const result = autoRetry
        ? await retryServerRead(read, controller.signal, () => setError(true))
        : await read();
      if (pending.controller === controller) {
        setSnapshot(getCachedServers() ?? result);
        setError(false);
      }
    } catch {
      if (pending.controller === controller) setError(true);
    } finally {
      if (pending.controller === controller) {
        pending.controller = null;
        setLoading(false);
      }
    }
  }, [autoRetry]);

  useEffect(() => {
    if (!enabled) return;
    const activeRequest = request.current;
    const resumedAt = Date.now();
    const unsubscribe = subscribeToServerVersions(next => {
      setSnapshot(previous => !previous || previous.fetchedAt === next.fetchedAt ? next : previous);
    });
    // A history visit retains its listing until the next regular refresh.
    if (!restored) refresh();
    const refreshIfVisible = () => {
      if (document.visibilityState === 'visible' && (!restored || Date.now() - resumedAt >= SERVER_REFRESH_INTERVAL)) refresh();
    };
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') refresh(true);
    }, SERVER_REFRESH_INTERVAL);
    document.addEventListener('visibilitychange', refreshIfVisible);
    return () => {
      activeRequest.controller?.abort();
      activeRequest.controller = null;
      unsubscribe();
      clearInterval(interval);
      document.removeEventListener('visibilitychange', refreshIfVisible);
    };
  }, [enabled, refresh, restored]);

  return { snapshot, loading, error, refresh: () => refresh(true) };
}
