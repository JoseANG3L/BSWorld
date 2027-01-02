import React from 'react';
import { Mail, MailOpen, Trash2 } from 'lucide-react';
import { clsx } from 'clsx';
import AvatarRenderer from './AvatarRenderer';
import CardActionsMenu from './CardActionsMenu';
import PlaceholderImage from './PlaceholderImage';
import { getNotificationDestination, getNotificationView, getTimeAgo } from '../utils/notifications';
import { fallbackToOriginalImage, thumbUrl } from '../utils/image';

/**
 * Tarjeta única de notificación.
 * La usan tanto la campana (compact) como la página de notificaciones.
 */
const NotificationCard = ({
  notification,
  actor = null,
  userRole = null,
  profileUsername,
  onOpen,
  onToggleRead,
  onDelete,
  compact = false,
  className,
  style
}) => {
  const view = getNotificationView(notification, actor, userRole);
  const Icon = view.Icon;
  const isUnread = !notification.leida;
  const destination = getNotificationDestination(notification, profileUsername);
  const canOpen = Boolean(destination && onOpen);

  return (
    <article
      style={style}
      className={clsx(
        'group relative flex items-start rounded-xl transition-colors duration-200',
        !compact && isUnread && 'border border-gray-300 dark:border-0 dark:bg-dark-surface',
        compact
          ? 'gap-1.5 px-2.5 py-2.5 sm:gap-2 sm:px-3.5 sm:py-3'
          : 'gap-1.5 p-3 sm:gap-2 sm:p-3.5',
        className
      )}
    >
      {/* CONTENIDO ABRIBLE */}
      <button
        type="button"
        onClick={canOpen ? () => onOpen(notification, destination) : undefined}
        disabled={!canOpen}
        className={clsx(
          'flex min-w-0 flex-1 items-start text-left disabled:cursor-default',
          compact ? 'gap-2.5 sm:gap-3' : 'gap-2.5 sm:gap-3'
        )}
      >
        {/* ICONO / AVATAR */}
        <div className="relative shrink-0">
          {view.hasActor && notification.actorid ? (
            <>
              <div
                className={clsx(
                  'overflow-hidden rounded-full ring-1 ring-white/80 dark:ring-[#1c1d20] sm:ring-2',
                  compact ? 'h-8 w-8 sm:h-9 sm:w-9' : 'h-9 w-9'
                )}
              >
                <AvatarRenderer avatar={actor?.imagen} name={actor?.nombre} />
              </div>
              <span
                className={clsx(
                  'absolute -bottom-1 -right-1 flex items-center justify-center rounded-full ring-1 ring-white dark:ring-[#1c1d20] sm:ring-2',
                  compact ? 'h-3.5 w-3.5 sm:h-[18px] sm:w-[18px]' : 'h-4 w-4',
                  view.badge
                )}
              >
                <Icon size={9} strokeWidth={2.5} />
              </span>
            </>
          ) : (
            <div
              className={clsx(
                'flex items-center justify-center ring-1 ring-black/5 dark:ring-white/5',
                compact ? 'h-8 w-8 rounded-lg sm:h-9 sm:w-9 sm:rounded-xl' : 'h-9 w-9 rounded-xl',
                view.tile
              )}
            >
              <Icon size={compact ? 15 : 17} />
            </div>
          )}
        </div>

        {/* TEXTO */}
        <div className={clsx('min-w-0 flex-1 dark:text-gray-400', isUnread ? 'text-gray-500' : 'text-gray-600')}>
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
            <span
              className={clsx(
                'inline-flex items-center rounded px-1 py-0.5 text-[9px] font-bold uppercase tracking-wide sm:px-1.5',
                view.pill
              )}
            >
              {view.label}
            </span>
            <span className="text-[11px] font-medium sm:text-[10px]">
              {getTimeAgo(notification.creado)}
            </span>
            {isUnread ? (
              <span className="sr-only">Sin leer</span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-gray-700 dark:text-gray-300">
                <MailOpen size={13} aria-hidden="true" />
                Leída
              </span>
            )}
          </div>

          <p
            className={clsx(
              'mt-0.5 line-clamp-2 text-sm leading-snug sm:mt-1 sm:text-xs',
              isUnread && 'font-semibold text-gray-900 dark:text-white'
            )}
          >
            {view.title}
          </p>

          {view.quote && (
            <p className="mt-1 line-clamp-2 text-xs italic sm:line-clamp-1 sm:text-[10px]">
              “{view.quote}”
            </p>
          )}

          {notification.modtitle && notification.type !== 'achievement' ? (
            <div className="mt-0.5 flex items-center gap-1.5 sm:mt-1.5">
              {notification.modimage ? (
                <span className="relative hidden h-5 w-5 shrink-0 overflow-hidden rounded sm:block">
                  <PlaceholderImage
                    src={thumbUrl(notification.modimage, 80)}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover"
                    onError={(event) => fallbackToOriginalImage(event, notification.modimage, 80)}
                  />
                </span>
              ) : (
                <span className={clsx('hidden h-5 w-5 shrink-0 items-center justify-center rounded sm:flex', view.tile)}>
                  <Icon size={10} />
                </span>
              )}
              <span className="truncate text-xs font-medium sm:text-[10px]">
                {notification.modtitle}
              </span>
            </div>
          ) : (
            view.body && (
              <p className="mt-1 line-clamp-1 text-xs">
                {view.body}
              </p>
            )
          )}
        </div>
      </button>

      {/* ACCIONES */}
      {(onToggleRead || onDelete) && (
        <CardActionsMenu label="Opciones de la notificación" actions={[
          onToggleRead && {
            label: isUnread ? 'Marcar como leída' : 'Marcar como no leída',
            icon: isUnread ? MailOpen : Mail,
            onSelect: () => onToggleRead(notification)
          },
          onDelete && { label: 'Eliminar', icon: Trash2, onSelect: () => onDelete(notification), destructive: true }
        ].filter(Boolean)} />
      )}
    </article>
  );
};

export default NotificationCard;
