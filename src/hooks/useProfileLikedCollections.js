import { useEffect, useState, useSyncExternalStore } from 'react';
import { useVisitState } from './useVisitState';
import { collectionLikesRevision, getCollectionStats, getUserLikedCollectionCount, getUserLikedCollections, subscribeCollectionLikesRevision } from '../services/collections';

export function useProfileLikedCollections({ profileId, viewerId, active, collectionsVersion }) {
  const likesVersion = useSyncExternalStore(subscribeCollectionLikesRevision, collectionLikesRevision);
  const own = Boolean(profileId && profileId === viewerId);
  const key = JSON.stringify([profileId, viewerId, collectionsVersion, own ? likesVersion : 0]);
  const [snapshot, setSnapshot] = useVisitState('profile-liked-collections', null);
  const [countSnapshot, setCountSnapshot] = useVisitState('profile-liked-collection-count', null);
  const [errorKey, setErrorKey] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const matches = snapshot?.key === key;
  const countMatches = countSnapshot?.key === key;

  useEffect(() => {
    if (!profileId || active || matches || countMatches) return;
    const controller = new AbortController();
    getUserLikedCollectionCount(profileId, controller.signal).then(count => {
      if (!controller.signal.aborted) setCountSnapshot({ key, count });
    }).catch(error => {
      if (!controller.signal.aborted) {
        console.error('Error contando colecciones favoritas:', error);
        setCountSnapshot({ key, count: undefined });
      }
    });
    return () => controller.abort();
  }, [active, countMatches, key, matches, profileId, setCountSnapshot]);

  useEffect(() => {
    if (!profileId || !active || matches) return;
    const controller = new AbortController();
    getUserLikedCollections(profileId, controller.signal).then(items => {
      if (controller.signal.aborted) return;
      setSnapshot({ key, profileId, viewerId, items });
      setCountSnapshot({ key, count: items.length });
      setErrorKey(null);
    }).catch(error => {
      if (!controller.signal.aborted) {
        console.error('Error cargando colecciones favoritas:', error);
        setErrorKey(key);
      }
    });
    return () => controller.abort();
  }, [active, attempt, key, matches, profileId, setCountSnapshot, setSnapshot, viewerId]);

  const cachedItems = snapshot && snapshot.profileId === profileId && snapshot.viewerId === viewerId ? snapshot.items : [];
  const items = own ? cachedItems.filter(collection => {
    const stats = getCollectionStats(collection.id);
    return stats?.viewer_id !== viewerId || stats.liked_by_me !== false;
  }) : cachedItems;
  const error = errorKey === key;
  const loading = Boolean(profileId && active && !matches && !error && !cachedItems.length);
  const count = !profileId ? 0 : matches ? items.length : countMatches ? countSnapshot.count : null;

  return { items, count, loading, error, retry: () => { setErrorKey(null); setAttempt(value => value + 1); } };
}
