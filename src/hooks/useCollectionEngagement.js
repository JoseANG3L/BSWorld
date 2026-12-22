import { useCallback, useRef, useState, useSyncExternalStore } from 'react';
import { useAuth } from '../context/AuthContext';
import { useOpenLogin } from '../context/LoginDialogContext';
import { getCollectionStats, setCollectionLike, subscribeCollectionStats } from '../services/collections';
import { useToast } from './useToast';

export function useCollectionEngagement(collection) {
  const { user } = useAuth();
  const openLogin = useOpenLogin();
  const { showToast } = useToast();
  const id = collection?.id;
  const subscribe = useCallback(listener => subscribeCollectionStats(id, listener), [id]);
  const getSnapshot = useCallback(() => getCollectionStats(id), [id]);
  const current = useSyncExternalStore(subscribe, getSnapshot);
  const [saving, setSaving] = useState(false);
  const pending = useRef(false);
  const stats = { ...collection, ...current };
  const viewerStats = current?.viewer_id === user?.id ? current : collection;
  const liked = Boolean(user?.id && viewerStats?.viewer_id === user.id && viewerStats.liked_by_me);

  const toggle = async () => {
    if (!user) { openLogin(); return; }
    if (!id || pending.current) return;
    pending.current = true;
    setSaving(true);
    try {
      await setCollectionLike(id, !liked);
    } catch (error) {
      console.error('Error actualizando Me gusta de colección:', error);
      showToast('No se pudo actualizar Me gusta.', 'error');
    } finally {
      pending.current = false;
      setSaving(false);
    }
  };

  return { views: stats.vistas ?? 0, likes: stats.likes_count ?? 0, liked, saving, toggle, signedIn: Boolean(user) };
}
