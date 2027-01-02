import React, { useState, useEffect } from 'react';
import { UserPlus, UserMinus } from 'lucide-react';
import { clsx } from 'clsx';
import { useAuth } from '../context/AuthContext';
import { useOpenLogin } from '../context/LoginDialogContext';
import { followUser, unfollowUser, isFollowing } from '../services/api';
import { InlinePlaceholder } from './Placeholder';

// Varios temas del mismo autor pueden estar visibles a la vez.
const followChanges = new EventTarget();

const FollowButton = ({ targetUserId, targetName, size = 'md', showText = true, onChange, pill = false }) => {
  const { user } = useAuth();
  const userId = user?.id;
  if (userId && userId === targetUserId) return null;

  return (
    <FollowControl
      key={JSON.stringify([userId, targetUserId])}
      userId={userId}
      targetUserId={targetUserId}
      targetName={targetName}
      size={size}
      showText={showText}
      pill={pill}
      onChange={onChange}
    />
  );
};

const FollowControl = ({ userId, targetUserId, targetName, size, showText, onChange, pill }) => {
  const openLogin = useOpenLogin();
  const canFollow = Boolean(userId && targetUserId);
  const [following, setFollowing] = useState(canFollow ? null : false);
  const [updating, setUpdating] = useState(false);
  const loading = following === null || updating;
  const followKey = `${userId}:${targetUserId}`;

  useEffect(() => {
    if (!canFollow) return;
    let active = true;
    const sync = event => {
      active = false;
      setFollowing(event.detail);
    };
    followChanges.addEventListener(followKey, sync);
    isFollowing(userId, targetUserId).then(value => {
      if (active) setFollowing(value);
    });
    return () => {
      active = false;
      followChanges.removeEventListener(followKey, sync);
    };
  }, [canFollow, userId, targetUserId, followKey]);

  const handleToggleFollow = async () => {
    if (!targetUserId || loading) return;
    if (!userId) {
      openLogin();
      return;
    }

    setUpdating(true);
    try {
      if (following) {
        await unfollowUser(userId, targetUserId);
      } else {
        await followUser(userId, targetUserId);
      }
      followChanges.dispatchEvent(new CustomEvent(followKey, { detail: !following }));
      await onChange?.(!following);
    } catch (error) {
      console.error('Error toggling follow:', error);
    } finally {
      setUpdating(false);
    }
  };

  const sizeClasses = {
    sm: 'px-2 py-1 text-xs gap-1',
    md: 'px-3 py-1.5 text-sm gap-2',
    lg: 'px-4 py-2 text-base gap-2'
  };

  const iconSizes = {
    sm: 14,
    md: 16,
    lg: 20
  };

  return (
    <button
      type="button"
      onClick={handleToggleFollow}
      disabled={!targetUserId || loading}
      aria-busy={loading}
      aria-pressed={Boolean(following)}
      aria-label={targetName ? `${following ? 'Dejar de seguir' : 'Seguir'} a ${targetName}` : undefined}
      className={clsx(
        'inline-flex shrink-0 items-center whitespace-nowrap transition-colors',
        pill ? 'h-7 min-w-16 justify-center rounded-full px-3 text-xs font-bold' : ['border rounded-lg font-medium', sizeClasses[size]],
        pill ? (following
          ? 'bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700'
          : 'bg-gray-900 text-white hover:bg-gray-700 dark:bg-gray-100 dark:text-gray-900 dark:hover:bg-gray-300')
        : following
          ? 'bg-primary-50 dark:bg-primary-900/20 border-primary-300 dark:border-primary-700 text-primary-600 dark:text-primary-400'
          : 'bg-white dark:bg-[#1D1F23] border-gray-300 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700',
        !targetUserId && 'opacity-50 cursor-not-allowed',
        loading && 'opacity-70 cursor-wait'
      )}
      title={userId ? (following ? 'Dejar de seguir' : 'Seguir') : 'Inicia sesión para seguir'}
    >
      {loading ? <InlinePlaceholder size={iconSizes[size]} /> : pill ? null : following ? (
        <UserMinus size={iconSizes[size]} />
      ) : (
        <UserPlus size={iconSizes[size]} />
      )}
      {showText && !(pill && loading) && (
        <span>{following ? 'Siguiendo' : 'Seguir'}</span>
      )}
    </button>
  );
};

export default FollowButton;
