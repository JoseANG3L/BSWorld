import React, { useState, useEffect } from 'react';
import { UserPlus, UserMinus } from 'lucide-react';
import { clsx } from 'clsx';
import { useAuth } from '../context/AuthContext';
import { useOpenLogin } from '../context/LoginDialogContext';
import { followUser, unfollowUser, isFollowing } from '../services/api';
import { InlinePlaceholder } from './Placeholder';

const FollowButton = ({ targetUserId, targetName, size = 'md', showText = true, onChange }) => {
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
      onChange={onChange}
    />
  );
};

const FollowControl = ({ userId, targetUserId, targetName, size, showText, onChange }) => {
  const openLogin = useOpenLogin();
  const canFollow = Boolean(userId && targetUserId);
  const [following, setFollowing] = useState(canFollow ? null : false);
  const [updating, setUpdating] = useState(false);
  const loading = following === null || updating;

  useEffect(() => {
    if (!canFollow) return;
    let active = true;
    isFollowing(userId, targetUserId).then(value => {
      if (active) setFollowing(value);
    });
    return () => { active = false; };
  }, [canFollow, userId, targetUserId]);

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
      setFollowing(!following);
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
        'inline-flex shrink-0 items-center whitespace-nowrap font-medium rounded-lg transition-all',
        'border',
        sizeClasses[size],
        following
          ? 'bg-primary-50 dark:bg-primary-900/20 border-primary-300 dark:border-primary-700 text-primary-600 dark:text-primary-400'
          : 'bg-white dark:bg-[#1D1F23] border-gray-300 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700',
        !targetUserId && 'opacity-50 cursor-not-allowed',
        loading && 'opacity-70 cursor-wait'
      )}
      title={userId ? (following ? 'Dejar de seguir' : 'Seguir') : 'Inicia sesión para seguir'}
    >
      {loading ? <InlinePlaceholder size={iconSizes[size]} /> : following ? (
        <UserMinus size={iconSizes[size]} />
      ) : (
        <UserPlus size={iconSizes[size]} />
      )}
      {showText && (
        <span>{following ? 'Siguiendo' : 'Seguir'}</span>
      )}
    </button>
  );
};

export default FollowButton;
