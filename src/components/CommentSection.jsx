import { useOverlayBack } from '../hooks/useOverlayBack';
import { useVisitState } from '../hooks/useVisitState';
import { catalogStamp, isCatalogCurrent } from '../services/catalog';
import React, { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react';
import { SendHorizontal, Trash2, Edit3, LogIn, X, Reply, Check, Heart, ChevronDown, ChevronRight, ChevronUp, Link as LinkIcon, User as UserIcon } from 'lucide-react';
import { clsx } from 'clsx';
import { useAuth } from '../context/AuthContext';
import { useOpenLogin } from '../context/LoginDialogContext';
import { lockPageScroll } from '../utils/lockPageScroll';
import {
  getCommentsByContent,
  getRepliesByComment,
  createComment,
  updateComment,
  deleteComment
} from '../services/api';
import AvatarRenderer from './AvatarRenderer';
import CardActionsMenu from './CardActionsMenu';
import RichText from './RichText';
import { createPortal } from 'react-dom';
import { ListSkeleton } from './LoadingSkeletons';
import { InlinePlaceholder } from './Placeholder';

const commentInputStyle = "block h-10 w-full min-w-0 rounded-xl border border-gray-300 bg-white pl-3 text-sm text-gray-700 placeholder:text-gray-400 shadow-sm outline-none dark:border-transparent dark:bg-[#222529] dark:text-gray-200";
const commentActionStyle = "flex h-8 w-8 shrink-0 items-center justify-center rounded-full";
const primaryCommentActionStyle = clsx(commentActionStyle, 'bg-primary-600 text-white shadow-sm');
const submitCommentActionStyle = clsx(primaryCommentActionStyle, 'transition-colors enabled:hover:bg-primary-700 focus-visible:outline-primary-500 disabled:cursor-not-allowed disabled:bg-gray-200 disabled:text-gray-500 disabled:shadow-none dark:disabled:bg-gray-700 dark:disabled:text-gray-400');
const desktopCommentsQuery = '(min-width: 1024px)';

const SendCommentButton = ({ label, disabled, loading = false }) => (
  <button type="submit" aria-label={label} aria-busy={loading} disabled={disabled}
    className={clsx(submitCommentActionStyle, 'absolute right-1 top-1/2 -translate-y-1/2')}>
    {loading ? <InlinePlaceholder size={16} /> : <SendHorizontal size={16} strokeWidth={2} aria-hidden="true" />}
  </button>
);

const openDialog = (dialog) => {
  if (dialog && !dialog.open) dialog.showModal();
};

const getRelativeTime = (dateString) => {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now - date;
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return 'ahora mismo';
  if (diffMins < 60) return `hace ${diffMins} min`;
  if (diffHours < 24) return `hace ${diffHours} h`;
  if (diffDays < 7) return `hace ${diffDays} d`;
  return date.toLocaleDateString('es-ES', { month: 'short', day: 'numeric' });
};


const CommentText = ({ text }) => (
  <p className="break-words whitespace-pre-wrap text-sm leading-relaxed text-gray-700 dark:text-gray-300">
    <RichText text={text} />
  </p>
);


const CommentCard = ({ comment, contentId, onCommentMutated, isReply = false }) => {
  const { user } = useAuth();
  const openLogin = useOpenLogin();
  const [replies, setReplies] = useState([]);
  const [loadingReplies, setLoadingReplies] = useState(false);
  const [showReplies, setShowReplies] = useState(false);
  const [isReplying, setIsReplying] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [editText, setEditText] = useState(comment.text);
  const [liked, setLiked] = useState(false);
  const [likesCount, setLikesCount] = useState(0);
  const repliesRequest = useRef(0);

  const isAuthor = Boolean(user?.id) && user.id === comment.user_id;

  const loadReplies = async () => {
    const request = ++repliesRequest.current;
    setLoadingReplies(true);
    try {
      const data = await getRepliesByComment(comment.id);
      if (request === repliesRequest.current) setReplies(data);
    } catch (err) {
      console.error("Error al cargar respuestas:", err);
    } finally {
      if (request === repliesRequest.current) setLoadingReplies(false);
    }
  };

  const toggleReplies = () => {
    setShowReplies(!showReplies);
    if (!showReplies) loadReplies();
  };

  const handleCreateReply = async (e) => {
    e.preventDefault();
    if (!user) {
      openLogin();
      return;
    }
    if (!replyText.trim()) return;
    try {
      await createComment(user.id, contentId, replyText, comment.id);
      setReplyText('');
      setIsReplying(false);
      setShowReplies(true);
      await loadReplies();
      onCommentMutated();
    } catch (err) {
      console.error("Error al responder:", err);
    }
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    if (!editText.trim()) return;
    try {
      await updateComment(comment.id, editText);
      setIsEditing(false);
      onCommentMutated();
    } catch (err) {
      console.error("Error al actualizar comentario:", err);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm("¿Seguro que deseas eliminar este comentario?")) return;
    try {
      await deleteComment(comment.id);
      onCommentMutated();
    } catch (err) {
      console.error("Error al eliminar comentario:", err);
    }
  };

  const hasReplies = comment.replies_count > 0;

  const username = comment.users?.username || 'Usuario';

  return (
    <article className={clsx(
      "grid min-w-0 grid-cols-[2rem_minmax(0,1fr)] items-start gap-x-2.5 gap-y-2",
      isReply && "ml-4 sm:ml-10"
    )}>
      <div className="h-8 w-8 overflow-hidden rounded-full bg-gray-200 dark:bg-[#1D1F23]">
        <AvatarRenderer avatar={comment.users?.avatar} name={username} userId={comment.user_id} />
      </div>
      <div className="min-w-0">
        <header className="flex min-w-0 items-center gap-2">
          <span title={username} translate={comment.users?.username ? 'no' : undefined} className="min-w-0 truncate text-sm font-semibold text-gray-900 dark:text-white">
            {username}
          </span>
          <time dateTime={comment.created_at} className="shrink-0 whitespace-nowrap text-[11px] text-gray-500 dark:text-gray-400">
            {getRelativeTime(comment.created_at)}
          </time>
          {isAuthor && (
            <span className="mr-auto shrink-0 rounded bg-primary-100 px-1.5 py-0.5 text-[10px] font-bold text-primary-700 dark:bg-primary-900/30 dark:text-primary-300">
              Autor
            </span>
          )}
          {isAuthor && !isEditing && (
            <CardActionsMenu label="Opciones del comentario" actions={[
              { label: 'Editar', icon: Edit3, onSelect: () => { setEditText(comment.text); setIsEditing(true); } },
              { label: 'Eliminar', icon: Trash2, onSelect: handleDelete, destructive: true }
            ]} />
          )}
        </header>

        {isEditing ? (
          <form onSubmit={handleUpdate} className="relative mt-2">
            <input
              type="text"
              aria-label="Editar comentario"
              value={editText}
              onChange={(e) => setEditText(e.target.value)}
              className={clsx(commentInputStyle, "pr-20")}
              required
              autoFocus
            />
            <div className="absolute inset-y-0 right-1 flex items-center gap-1">
              <button type="submit" aria-label="Guardar cambios" title="Guardar cambios" disabled={!editText.trim()}
                className={submitCommentActionStyle}>
                <Check size={16} aria-hidden="true" />
              </button>
              <button type="button" aria-label="Cancelar edición" title="Cancelar edición" onClick={() => { setIsEditing(false); setEditText(comment.text); }}
                className={clsx(commentActionStyle, 'bg-gray-100 text-gray-600 transition-colors hover:bg-gray-200 hover:text-gray-800 focus-visible:outline-primary-500 dark:bg-gray-700 dark:text-gray-300 dark:hover:bg-gray-600 dark:hover:text-white')}>
                <X size={16} aria-hidden="true" />
              </button>
            </div>
          </form>
        ) : (
          <>
            <CommentText text={comment.text} />
            <div className="mt-0 flex flex-wrap items-center gap-x-3">
              <button
                type="button"
                aria-label="Me gusta"
                aria-pressed={liked}
                onClick={() => {
                  if (!user) {
                    openLogin();
                    return;
                  }
                  setLiked(!liked);
                  setLikesCount(prev => liked ? prev - 1 : prev + 1);
                }}
                className={clsx(
                  "flex min-h-8 items-center gap-1.5 text-xs font-medium transition-colors",
                  liked ? "text-red-500" : "text-gray-400 hover:text-red-500"
                )}
              >
                <Heart size={14} className={clsx(liked && "fill-current")} />
                <span>{likesCount}</span>
              </button>
              <button
                type="button"
                aria-expanded={isReplying}
                onClick={() => {
                  if (!user) {
                    openLogin();
                    return;
                  }
                  setIsReplying(!isReplying);
                }}
                className="flex min-h-8 items-center gap-1.5 text-xs font-medium text-gray-400 transition-colors hover:text-primary-500"
              >
                <Reply size={14} className="rotate-180" /> Responder
              </button>
            </div>
          </>
        )}

        {isReplying && (
          <form onSubmit={handleCreateReply} className="relative mt-2">
            <input
              type="text"
              placeholder="Escribe una respuesta..."
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              className={clsx(commentInputStyle, "pr-10")}
              required
              autoFocus
            />
            <SendCommentButton label="Enviar respuesta" disabled={!replyText.trim()} />
          </form>
        )}
      </div>

      {showReplies && loadingReplies && replies.length === 0 && (
        <ListSkeleton label="Cargando respuestas" count={1} className="col-span-full ml-4 sm:ml-10" />
      )}
      {showReplies && replies.length > 0 && (
        <div className="col-span-full mt-1 flex min-w-0 flex-col gap-3">
          {replies.map((reply) => (
            <CommentCard key={reply.id} comment={reply} contentId={contentId} onCommentMutated={loadReplies} isReply />
          ))}
        </div>
      )}

      {hasReplies && !isEditing && (
        <button type="button" aria-expanded={showReplies}
          onClick={toggleReplies}
          className="col-start-2 -mt-1 flex min-h-5 items-center justify-self-start gap-1.5 text-xs font-semibold text-gray-500 transition-colors hover:text-primary-500 dark:text-gray-400 dark:hover:text-primary-400">
          {showReplies ? "Ocultar respuestas" : `Ver ${comment.replies_count} ${comment.replies_count === 1 ? 'respuesta' : 'respuestas'}`}
          {showReplies ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
        </button>
      )}

    </article>
  );
};

const CommentSection = ({ contentId }) => {
  const { user } = useAuth();
  const openLogin = useOpenLogin();
  const [savedComments, setSavedComments] = useVisitState('contentComments', null);
  const comments = savedComments?.data ?? [];
  const [restored] = useState(() => isCatalogCurrent(savedComments?.stamp));
  const [commentText, setCommentText] = useState('');
  const [loading, setLoading] = useState(!savedComments);
  const [submitting, setSubmitting] = useState(false);
  const [view, setView] = useState(() => window.matchMedia(desktopCommentsQuery).matches ? 'inline' : 'preview');
  const isOpen = view === 'dialog';
  useOverlayBack(isOpen, () => setView('preview'));

  useEffect(() => {
    const media = window.matchMedia(desktopCommentsQuery);
    const updateView = () => setView(media.matches ? 'inline' : 'preview');
    media.addEventListener('change', updateView);
    updateView();
    return () => media.removeEventListener('change', updateView);
  }, []);

  const triggerRef = useRef(null);
  const commentsRequest = useRef(0);
  const featuredComment = comments.reduce((best, comment) =>
    !best || comment.replies_count > best.replies_count ? comment : best, null);

  useLayoutEffect(() => {
    if (!isOpen) return;
    const unlockScroll = lockPageScroll();
    const trigger = triggerRef.current;
    return () => {
      unlockScroll();
      trigger?.focus({ preventScroll: true });
    };
  }, [isOpen]);

  const loadComments = useCallback(async () => {
    const request = ++commentsRequest.current;
    try {
      const data = await getCommentsByContent(contentId);
      if (request === commentsRequest.current) setSavedComments({ data, stamp: catalogStamp() });
    } catch (err) {
      console.error(err);
    } finally {
      if (request === commentsRequest.current) setLoading(false);
    }
  }, [contentId, setSavedComments]);

  useEffect(() => {
    if (contentId && !restored) loadComments();
  }, [contentId, restored, loadComments]);

  const handleCreateComment = async (e) => {
    e.preventDefault();
    if (!user) {
      openLogin();
      return;
    }
    if (!commentText.trim()) return;
    setSubmitting(true);
    try {
      await createComment(user.id, contentId, commentText);
      setCommentText('');
      await loadComments();
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  const heading = loading ? 'Comentarios' : `Comentarios (${comments.length})`;
  const thread = view !== 'preview' && (
    <div className="flex min-w-0 flex-col gap-4">
      {/* Caja de Comentarios Principal */}
      {user ? (
        <form onSubmit={handleCreateComment} className="flex gap-2 items-start">
          <div className="w-9 h-9 rounded-full overflow-hidden shrink-0 bg-gray-200 dark:bg-[#1D1F23]">
            <AvatarRenderer avatar={user.avatar} name={user.username} userId={user.id} />
          </div>
          <div className="relative min-w-0 flex-1">
            <input
              type="text"
              placeholder="Comparte tu opinión..."
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              disabled={submitting}
              className={clsx(commentInputStyle, "pr-10 disabled:cursor-not-allowed disabled:opacity-50")}
              required
            />
            <SendCommentButton label="Enviar comentario" disabled={submitting || !commentText.trim()} loading={submitting} />
          </div>
        </form>
      ) : (
        <div className="flex gap-3 items-center">
          <div className="w-9 h-9 rounded-full shrink-0 bg-gray-200 dark:bg-gray-700 flex items-center justify-center text-gray-400">
            <UserIcon size={18} />
          </div>
          <button
            type="button"
            onClick={() => openLogin()}
            aria-label="Iniciar sesión para comentar"
            className={clsx(commentInputStyle, "flex flex-1 items-center justify-between gap-2 pr-1 text-left focus-visible:ring-2 focus-visible:ring-primary-500")}
          >
            <span className="min-w-0 truncate text-gray-400">Inicia sesión para comentar</span>
            <span className={primaryCommentActionStyle}>
              <LogIn size={16} aria-hidden="true" />
            </span>
          </button>
        </div>
      )}

      {loading ? (
        <ListSkeleton label="Cargando comentarios" />
      ) : comments.length > 0 ? (
        <div className="mt-1 flex flex-col gap-3">
          {comments.map((comment) => (
            <CommentCard key={comment.id} comment={comment} contentId={contentId} onCommentMutated={loadComments} />
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-3 gap-3 text-center">
          <div>
            <p className="text-sm font-medium text-gray-600 dark:text-gray-400">
              Aún no hay comentarios
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-500 mt-1">
              ¡Sé el primero en compartir tu opinión!
            </p>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <section aria-labelledby="comments-title">
      <h3 id="comments-title" className="mb-2 text-base font-semibold text-gray-900 dark:text-white">
        {heading}
      </h3>
      {view === 'inline' ? thread : (
        <div className="relative flex min-h-11 flex-row-reverse items-center gap-2 rounded-xl bg-white px-3 py-2 dark:bg-[#1e1e1e] border border-gray-300 dark:border-transparent">
          <button ref={triggerRef} type="button" aria-haspopup="dialog" aria-expanded={isOpen}
            aria-label={loading ? 'Abrir comentarios' : `Abrir comentarios (${comments.length})`}
            onClick={() => setView('dialog')}
            className="group flex shrink-0 items-center gap-1.5 after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-primary-500">
            <ChevronRight size={16} aria-hidden="true" className="ml-auto shrink-0 text-gray-500 group-hover:text-primary-600 motion-safe:transition-transform dark:text-gray-400 dark:group-hover:text-primary-400" />
          </button>
          {loading ? (
            <ListSkeleton label="Cargando comentarios" count={1} className="min-w-0 flex-1" />
          ) : (
            <div className="min-w-0 flex-1 [&_a]:relative [&_a]:z-10">
              {featuredComment ? (
                <div className="flex items-start gap-2.5">
                  <div className="h-8 w-8 shrink-0 overflow-hidden rounded-full bg-gray-200 dark:bg-[#1D1F23]">
                    <AvatarRenderer avatar={featuredComment.users?.avatar} name={featuredComment.users?.username} userId={featuredComment.user_id} />
                  </div>
                  <div className="min-w-0 self-center">
                    <CommentText text={featuredComment.text} />
                  </div>
                </div>
              ) : (
                <p className="text-sm text-gray-500 dark:text-gray-400">Aún no hay comentarios</p>
              )}
            </div>
          )}
        </div>
      )}
      {isOpen && createPortal(
        <dialog ref={openDialog} aria-labelledby="comments-heading" onCancel={() => setView('preview')}
          className="fixed inset-0 m-0 h-dvh w-full max-h-none max-w-none overflow-hidden bg-white p-0 text-gray-900 dark:bg-dark-bg dark:text-white">
          <div className="mx-auto flex h-full w-full max-w-3xl flex-col">
            <header className="flex shrink-0 items-center justify-between gap-2 border-b border-gray-100 bg-gray-50/70 px-3 py-1.5 dark:border-white/[0.06] dark:bg-transparent sm:border-gray-200 sm:bg-transparent sm:px-4 sm:py-3 dark:sm:border-gray-800">
              <h2 id="comments-heading" className="flex min-h-9 items-center text-base font-bold sm:min-h-0 sm:text-lg sm:font-semibold">{heading}</h2>
              <button type="button" aria-label="Cerrar comentarios" onClick={() => setView('preview')}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-gray-500 transition-colors hover:bg-gray-200 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-white/10 dark:hover:text-white sm:h-auto sm:w-auto sm:p-2"><X size={22} /></button>
            </header>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
              {thread}
            </div>
          </div>
        </dialog>,
        document.body
      )}
    </section>
  );
};

export default CommentSection;
