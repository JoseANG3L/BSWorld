import { useCallback, useEffect, useRef, useState } from 'react';
import { getCachedServers, getPublicServers, SERVER_REFRESH_INTERVAL, subscribeToServerVersions } from '../services/publicServers';

export function usePublicServers() {
  const [snapshot, setSnapshot] = useState(getCachedServers);
  const [loading, setLoading] = useState(!snapshot);
  const [error, setError] = useState(false);
  const request = useRef({ generation: 0 });

  const refresh = useCallback(async (force = false) => {
    const id = ++request.current.generation;
    setLoading(true);
    setError(false);
    try {
      const result = await getPublicServers({ force });
      if (id === request.current.generation) setSnapshot(getCachedServers() ?? result);
    } catch {
      if (id === request.current.generation) setError(true);
    } finally {
      if (id === request.current.generation) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const activeRequest = request.current;
    const unsubscribe = subscribeToServerVersions(setSnapshot);
    refresh();
    const refreshIfVisible = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') refresh(true);
    }, SERVER_REFRESH_INTERVAL);
    document.addEventListener('visibilitychange', refreshIfVisible);
    return () => {
      activeRequest.generation++;
      unsubscribe();
      clearInterval(interval);
      document.removeEventListener('visibilitychange', refreshIfVisible);
    };
  }, [refresh]);

  return { snapshot, loading, error, refresh: () => refresh(true) };
}
