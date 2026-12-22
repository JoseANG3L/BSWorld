import { useEffect, useLayoutEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth, useNotifications } from '../context/AuthContext';
import { useToast } from '../hooks/useToast';
import { leaveOverlayEntry } from '../hooks/useOverlayBack';
import { claimAchievementToasts } from '../services/achievements';
import { markNotificationAsRead } from '../services/api';
import { getNotificationDestination } from '../utils/notifications';

export default function AchievementToasts() {
  const { user, passwordRecovery } = useAuth();
  const { achievementRevision, refreshNotifications } = useNotifications();
  const { showToast, dismissToast } = useToast();
  const navigate = useNavigate();
  const userId = user?.id;
  const username = user?.username;
  const readyUserId = username && !passwordRecovery ? userId : null;
  const account = useRef({ userId, username, navigate });
  const checkPending = useRef(null);

  useLayoutEffect(() => {
    account.current = { userId, username, navigate };
  }, [userId, username, navigate]);

  useEffect(() => {
    if (!readyUserId) return;

    let active = true;
    let inFlight = false;
    let pending = false;
    let timer;
    const toastIds = new Set();

    const scheduleClaim = () => {
      if (!active || document.hidden) return;
      pending = true;
      if (inFlight || timer) return;

      timer = setTimeout(async () => {
        timer = undefined;
        if (!active || document.hidden) return;
        pending = false;
        inFlight = true;
        try {
          const claimed = await claimAchievementToasts();
          const items = claimed.filter(item => item.userid === readyUserId);
          if (!active || !items.length) return;

          const message = items.length === 1
            ? `¡Logro desbloqueado! ${items[0].achievementtitle}`
            : `¡Has desbloqueado ${items.length} logros!`;

          const toastId = showToast(message, 'achievement', {
            actionLabel: 'Ver logros',
            onClick: () => {
              const current = account.current;
              if (current.userId !== readyUserId) return;
              const destination = getNotificationDestination(items[0], current.username);
              if (!destination) return;

              leaveOverlayEntry(() => {
                if (account.current.userId === readyUserId) account.current.navigate(destination);
              });
              Promise.allSettled(items.map(item => markNotificationAsRead(item.id, readyUserId)))
                .then(() => refreshNotifications());
            }
          });
          toastIds.add(toastId);
        } catch (error) {
          if (active) console.error('Error cargando avisos de logros:', error);
        } finally {
          inFlight = false;
          if (pending) scheduleClaim();
        }
      }, 100);
    };

    checkPending.current = scheduleClaim;
    document.addEventListener('visibilitychange', scheduleClaim);
    scheduleClaim();

    return () => {
      active = false;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', scheduleClaim);
      checkPending.current = null;
      toastIds.forEach(dismissToast);
    };
  }, [readyUserId, showToast, dismissToast, refreshNotifications]);

  useEffect(() => {
    checkPending.current?.();
  }, [achievementRevision]);

  return null;
}
