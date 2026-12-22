import { useEffect, useState } from 'react';
import { getProfileAchievements } from '../services/achievements';
import { useToast } from './useToast';
import { useVisitState } from './useVisitState';

export function useProfileAchievements(profileId, own, revision) {
  const { showToast } = useToast();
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
      if (own) {
        const unlocked = items.filter(item => item.newly_unlocked);
        if (unlocked.length === 1) showToast(`¡Logro desbloqueado! ${unlocked[0].title}`, 'success');
        else if (unlocked.length > 1) showToast(`¡Has desbloqueado ${unlocked.length} logros!`, 'success');
      }
    }).catch(error => {
      if (!controller.signal.aborted) {
        console.error('No se pudieron cargar los logros:', error);
        setFailedRequest(request);
      }
    });
    return () => controller.abort();
  }, [profileId, own, request, setSnapshot, showToast]);

  return {
    items: data ?? [],
    count: !profileId ? 0 : data ? data.filter(item => item.earned_at).length : error ? undefined : null,
    loading: Boolean(profileId && data === null && !error),
    error,
    retry: () => setAttempt(previous => previous + 1)
  };
}
