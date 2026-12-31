import { useCallback, useEffect, useRef, useState } from 'react';
import { getCachedServers, getPublicServers, SERVER_REFRESH_INTERVAL, subscribeToServerVersions } from '../services/publicServers';
import { retryServerRead } from '../services/serverRetry';

export function usePublicServers({ restoreSnapshot = null, enabled = true } = {}) {
  const [restored] = useState(restoreSnapshot);
  const [snapshot, setSnapshot] = useState(() => restored ?? getCachedServers());
  const [loading, setLoading] = useState(!snapshot);
  const [error, setError] = useState(false);
  const request = useRef({ controller: null });

  const refresh = useCallback(async (force = false) => {
    // La actualización periódica no debe iniciar una segunda serie de reintentos.
    const pending = request.current;
    if (pending.controller) return;
    const controller = new AbortController();
    pending.controller = controller;
    setLoading(true);
    setError(false);
    const result = await retryServerRead(
      () => getPublicServers({ force }), controller.signal, () => setError(true)
    );
    if (controller.signal.aborted) return;
    pending.controller = null;
    setSnapshot(getCachedServers() ?? result);
    setError(false);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    const activeRequest = request.current;
    const resumedAt = Date.now();
    const unsubscribe = subscribeToServerVersions(next => {
      setSnapshot(previous => !previous || previous.fetchedAt === next.fetchedAt ? next : previous);
    });
    // Al volver se conserva la lista. Omitir también los montajes ya descartados.
    let disposed = false;
    if (!restored) queueMicrotask(() => {
      if (!disposed) refresh();
    });
    const refreshIfVisible = () => {
      if (document.visibilityState === 'visible' && (!restored || Date.now() - resumedAt >= SERVER_REFRESH_INTERVAL)) refresh();
    };
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') refresh(true);
    }, SERVER_REFRESH_INTERVAL);
    document.addEventListener('visibilitychange', refreshIfVisible);
    return () => {
      disposed = true;
      activeRequest.controller?.abort();
      activeRequest.controller = null;
      unsubscribe();
      clearInterval(interval);
      document.removeEventListener('visibilitychange', refreshIfVisible);
    };
  }, [enabled, refresh, restored]);

  return { snapshot, loading, error, refresh: () => refresh(true) };
}
