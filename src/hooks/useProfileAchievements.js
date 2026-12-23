import { useEffect, useState } from 'react';
import { getProfileAchievements } from '../services/achievements';
import { useVisitState } from './useVisitState';

export function useProfileAchievements(profileId, revision) {
  const [snapshot, setSnapshot] = useVisitState('profile-achievements', null);
  const [attempt, setAttempt] = useState(0);
  const [failedRequest, setFailedRequest] = useState(null);
  const request = JSON.stringify([profileId, revision, attempt]);
  const data = snapshot && snapshot.profileId === profileId ? snapshot.items : null;
  const error = Boolean(profileId && failedRequest === request);

  useEffect(() => {
    if (!profileId) return;
    const controller = new AbortController();
    getProfileAchievements(profileId, controller.signal).then(items => {
      if (controller.signal.aborted) return;
      setSnapshot({ profileId, items });
      setFailedRequest(null);
    }).catch(error => {
      if (!controller.signal.aborted) {
        console.error('No se pudieron cargar los logros:', error);
        setFailedRequest(request);
      }
    });
    return () => controller.abort();
  }, [profileId, request, setSnapshot]);

  return {
    items: data ?? [],
    count: !profileId ? 0 : data ? data.filter(item => item.earned_at).length : error ? undefined : null,
    loading: Boolean(profileId && data === null && !error),
    error,
    markClaimed: (id, claimedAt) => setSnapshot(previous => {
      if (previous?.profileId !== profileId) return previous;
      return { ...previous, items: previous.items.map(item => item.id === id ? { ...item, claimed_at: claimedAt } : item) };
    }),
    retry: () => setAttempt(previous => previous + 1)
  };
}
