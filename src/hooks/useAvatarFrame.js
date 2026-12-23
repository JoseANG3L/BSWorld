import { useCallback, useSyncExternalStore } from 'react';
import { avatarFrameKey, getAvatarFrame, subscribeAvatarFrame } from '../services/avatarFrames';

export default function useAvatarFrame(userId, lookupName) {
  const key = avatarFrameKey(userId, lookupName);
  const subscribe = useCallback(listener => subscribeAvatarFrame(key, listener), [key]);
  const snapshot = useCallback(() => getAvatarFrame(key), [key]);
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}
