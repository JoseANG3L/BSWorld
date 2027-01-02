import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Edit3, Eye, Forward, Heart, Link2, MessageCircle, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useOpenLogin } from '../context/LoginDialogContext';
import { useToast } from '../hooks/useToast';
import { changeForumLike } from '../services/forum';
import ForumEditor from './ForumEditor';
import AvatarRenderer from './AvatarRenderer';
import CardActionsMenu from './CardActionsMenu';
import ForumTopicContent from './ForumTopicContent';
import { useShareForumPost } from '../hooks/useShareForumPost';
import { getRelativeTime } from '../utils/relativeTime';

const discussionClass = 'inline-flex min-h-9 items-center gap-1.5 rounded-full px-2.5 transition-colors hover:bg-primary-50 hover:text-primary-700 dark:hover:bg-primary-500/15 dark:hover:text-primary-300';
const counterClass = 'inline-flex min-h-8 items-center justify-center gap-1 whitespace-nowrap rounded-full bg-gray-100 px-2 min-[420px]:gap-1.5 min-[420px]:px-3 dark:bg-[#292f34]';
const pillClass = counterClass + ' transition-colors hover:bg-gray-200 dark:hover:bg-[#383f45]';
const dateFormat = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', year: 'numeric' });
const viewFormat = new Intl.NumberFormat('es-MX', { notation: 'compact', maximumFractionDigits: 1 });

export function ForumDate({ post, relative = false }) {
  const edited = post.updated_at && Date.parse(post.updated_at) > Date.parse(post.created_at) + 1000;
  const date = dateFormat.format(new Date(post.created_at));
  return (
    <span className="block truncate text-xs font-normal text-gray-500 dark:text-gray-400">
      <time dateTime={post.created_at} title={date}>{relative ? getRelativeTime(post.created_at) : date}</time>
      {edited && <span className={relative ? 'max-sm:sr-only' : undefined}> · Editado</span>}
    </span>
  );
}

export function ForumActions({ post, onChange, onDelete, onCopyLink }) {
  const { user } = useAuth();
  const [action, setAction] = useState(null);
  const isOwner = Boolean(user?.id && post.user_id === user.id);
  const title = post.title || post.content.slice(0, 90);

  const actions = [{ label: 'Copiar enlace', icon: Link2, onSelect: onCopyLink }];
  if (isOwner) actions.push({ label: 'Editar', icon: Edit3, onSelect: () => setAction('edit') });
  if (isOwner || user?.role === 'admin') {
    actions.push({ label: 'Eliminar', icon: Trash2, destructive: true, onSelect: () => setAction('delete') });
  }
  return (
    <>
      <CardActionsMenu label={`Opciones de ${title}`} actions={actions} variant="catalog" horizontal />
      {action && <ForumEditor post={post} deleting={action === 'delete'} onClose={() => setAction(null)}
        onSaved={changed => { setAction(null); if (changed) onChange(changed); else onDelete(post.id); }} />}
    </>
  );
}

export function ForumMetrics({ post, onChange, onReply, onShare }) {
  const compact = Boolean(onShare);
  const { user } = useAuth();
  const openLogin = useOpenLogin();
  const { showToast } = useToast();
  const [pending, setPending] = useState(false);
  const views = post.vistas === 1 ? '1 vista' : `${post.vistas} vistas`;
  const replies = post.replies_count === 1 ? '1 respuesta' : `${post.replies_count} respuestas`;
  const likeLabel = post.liked ? 'Quitar Me gusta' : 'Me gusta';

  const toggleLike = async () => {
    if (!user) return openLogin();
    if (pending) return;
    setPending(true);
    try {
      await changeForumLike(post.id, user.id, !post.liked);
      onChange({ liked: !post.liked, likes_count: Math.max(0, post.likes_count + (post.liked ? -1 : 1)) });
    } catch {
      showToast('No se pudo actualizar tu Me gusta. Inténtalo de nuevo.', 'error');
    } finally {
      setPending(false);
    }
  };

  return (
    <>
      {!post.parent_id && post.vistas != null && (
        <span className={compact ? counterClass + ' order-1' : 'inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap px-1'} title={views}>
          <Eye size={16} aria-hidden="true" />
          <span aria-hidden="true">{viewFormat.format(post.vistas)}</span>
          <span className="sr-only">{views}</span>
        </span>
      )}
      <button type="button" disabled={pending} aria-pressed={post.liked} title={likeLabel}
        aria-label={`${likeLabel}, ${post.likes_count} en total`} onClick={toggleLike}
        className={compact
          ? pillClass + ' aria-pressed:!bg-rose-600 aria-pressed:!text-white disabled:opacity-60'
          : 'inline-flex min-h-9 items-center gap-1.5 rounded-full px-2.5 transition-colors hover:bg-red-50 hover:text-red-600 aria-pressed:bg-red-50 aria-pressed:text-red-600 disabled:opacity-60 dark:hover:bg-red-500/10 dark:hover:text-red-400 dark:aria-pressed:bg-red-500/10 dark:aria-pressed:text-red-400'}>
        <Heart size={16} aria-hidden="true" fill={post.liked ? 'currentColor' : 'none'} />
        {compact ? viewFormat.format(post.likes_count) : post.likes_count}
      </button>
      {onReply ? (
        <button type="button" onClick={onReply} className={compact ? pillClass : discussionClass}
          title="Responder" aria-label={compact ? `Responder, ${replies}` : 'Responder'}>
          <MessageCircle size={16} aria-hidden="true" />{compact ? viewFormat.format(post.replies_count) : 'Responder'}
        </button>
      ) : (
        <Link to={'/foro/' + post.id} state={{ fromForum: true }} title={replies} aria-label={replies} className={pillClass}>
          <MessageCircle size={16} aria-hidden="true" />{viewFormat.format(post.replies_count)}
        </Link>
      )}
      {onShare && (
        <button type="button" aria-label="Compartir" onClick={onShare} className={pillClass + ' order-2'}>
          <Forward size={16} aria-hidden="true" />
          <span className="max-[379px]:sr-only">Compartir</span>
        </button>
      )}
    </>
  );
}

export function ForumByline({ post, onChange, onDelete, onCopyLink, authorId, main = false }) {
  const { username, avatar } = post.users || {};
  const path = username ? '/u/' + encodeURIComponent(username) : '/foro/' + post.id;
  return (
    <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2">
      <Link to={path} className="flex min-w-0 items-center gap-2 font-bold hover:underline sm:gap-2.5">
        <span className={main ? 'h-9 w-9 shrink-0 sm:h-10 sm:w-10' : 'h-8 w-8 shrink-0'}>
          <AvatarRenderer avatar={avatar} name={username} />
        </span>
        <span className="truncate" translate="no">{username || 'Usuario'}</span>
      </Link>
      {authorId && authorId === post.user_id && <span className="text-xs font-semibold text-primary-600 dark:text-primary-400">Autor</span>}
      <span aria-hidden="true" className="text-gray-400">·</span>
      <span className="shrink-0"><ForumDate post={post} relative /></span>
      <div className="ml-auto shrink-0">
        <ForumActions post={post} onChange={onChange} onDelete={onDelete} onCopyLink={onCopyLink} />
      </div>
    </div>
  );
}

export default function ForumPost({ post, onChange, onDelete, onReply }) {
  const share = useShareForumPost(post);
  const navigate = useNavigate();
  const { state } = useLocation();
  const back = post.parent_id ? '/foro/' + post.parent_id : '/foro';
  return (
    <article className="relative flex min-w-0 flex-col gap-3">
      <header className="flex min-w-0 items-center gap-2 text-sm">
        <button type="button" aria-label={post.parent_id ? 'Volver a la publicación anterior' : 'Volver'}
          onClick={() => state?.fromForum ? navigate(-1) : navigate(back)}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gray-100 transition-colors hover:bg-gray-200 dark:bg-[#292f34] dark:hover:bg-[#383f45] sm:h-10 sm:w-10 lg:absolute lg:-left-[3.25rem]">
          <ArrowLeft size={19} aria-hidden="true" />
        </button>
        <ForumByline main post={post} onChange={onChange} onDelete={onDelete} onCopyLink={() => share(true)} />
      </header>
      <ForumTopicContent post={post} />
      <footer className="mt-1 flex flex-wrap items-center gap-1.5 text-xs font-semibold tabular-nums text-gray-800 dark:text-gray-100 sm:gap-2 sm:text-sm sm:[&>*]:min-h-9">
        <ForumMetrics post={post} onChange={onChange} onReply={onReply} onShare={() => share()} />
      </footer>
    </article>
  );
}
