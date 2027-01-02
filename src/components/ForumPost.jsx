import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Edit3, Eye, Forward, Heart, Link2, MessageCircle, MessageSquare, Send, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useOpenLogin } from '../context/LoginDialogContext';
import { useToast } from '../hooks/useToast';
import { changeForumLike, deleteForumPost, FORUM_CATEGORIES, saveForumPost } from '../services/forum';
import { EditSectionDialog } from './SectionEditor';
import AvatarRenderer from './AvatarRenderer';
import CardActionsMenu from './CardActionsMenu';
import RichText from './RichText';
import { getRelativeTime } from '../utils/relativeTime';

const field = 'block w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:ring-2 focus:ring-primary-500 dark:border-transparent dark:bg-[#222529] dark:text-white';
const discussionClass = 'inline-flex min-h-9 items-center gap-1.5 rounded-full px-2.5 transition-colors hover:bg-primary-50 hover:text-primary-700 dark:hover:bg-primary-500/15 dark:hover:text-primary-300';
const counterClass = 'inline-flex min-h-8 items-center justify-center gap-1 whitespace-nowrap rounded-full bg-gray-100 px-2 min-[420px]:gap-1.5 min-[420px]:px-3 dark:bg-[#292f34]';
const pillClass = counterClass + ' transition-colors hover:bg-gray-200 dark:hover:bg-[#383f45]';
const dateFormat = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', year: 'numeric' });
const viewFormat = new Intl.NumberFormat('es-MX', { notation: 'compact', maximumFractionDigits: 1 });

export function ForumEditor({ post, onClose, onSaved, deleting = false }) {
  const { user } = useAuth();
  const [title, setTitle] = useState(post?.title ?? '');
  const [content, setContent] = useState(post?.content ?? '');
  const [imageUrl, setImageUrl] = useState(post?.image_url ?? '');
  const [category, setCategory] = useState(post?.category || 'General');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const reply = Boolean(post?.parent_id);
  const changed = title !== (post?.title ?? '') || content !== (post?.content ?? '') ||
    imageUrl !== (post?.image_url ?? '') || category !== (post?.category || 'General');
  const canSave = content.trim() && (reply || title.trim()) && changed;
  const subject = reply ? 'respuesta' : 'tema';

  const submit = async event => {
    event.preventDefault();
    if (saving || !user || (!deleting && !canSave)) return;
    setSaving(true);
    setError('');
    try {
      if (deleting) {
        await deleteForumPost(post.id);
        onSaved(null);
      } else {
        const id = await saveForumPost({ userId: user.id, post, title, content, imageUrl, category });
        onSaved({ ...post, id, title: title.trim(), content: content.trim(), category, image_url: imageUrl.trim() || null });
      }
    } catch (cause) {
      setError(cause.code ? 'No se pudo guardar el cambio. Comprueba tus permisos e inténtalo de nuevo.' : cause.message);
      setSaving(false);
    }
  };

  return (
    <EditSectionDialog title={deleting ? 'Eliminar ' + subject : post ? 'Editar ' + subject : 'Crear tema'}
      hasChanges={deleting || Boolean(canSave)} hasUnsavedChanges={changed} error={error}
      danger={deleting} saving={saving} onClose={onClose} onSubmit={submit}
      confirmText={deleting ? 'Eliminar' : post ? 'Guardar cambios' : 'Publicar tema'}
      confirmIcon={deleting ? Trash2 : post ? Edit3 : Send} noValidate={false}>
      {deleting ? (
        <p className="text-sm">{reply ? '¿Quieres eliminar esta respuesta?' : '¿Quieres eliminar este tema y sus respuestas?'} Esta acción no se puede deshacer.</p>
      ) : (
        <>
          {!reply && <label className="block space-y-1 text-sm font-semibold">Título
            <input className={field} value={title} onChange={e => setTitle(e.target.value)} maxLength={150}
              placeholder="¿De qué quieres hablar?" required />
          </label>}
          <label className="block space-y-1 text-sm font-semibold">Mensaje
            <textarea className={field + ' resize-y'} value={content} onChange={e => setContent(e.target.value)}
              rows={6} maxLength={5000} required placeholder="Comparte tu pregunta o idea…" />
          </label>
          {!reply && <>
            <label className="block space-y-1 text-sm font-semibold">Categoría
              <select className={field} value={category} onChange={e => setCategory(e.target.value)}>
                {[...new Set([...FORUM_CATEGORIES, category])].map(name => <option key={name}>{name}</option>)}
              </select>
            </label>
            <label className="block space-y-1 text-sm font-semibold">Enlace de imagen (opcional)
              <input type="url" placeholder="https://…" maxLength={2048} className={field}
                value={imageUrl} onChange={e => setImageUrl(e.target.value)} />
            </label>
          </>}
        </>
      )}
    </EditSectionDialog>
  );
}

export function ForumImage({ src, preview = false, fallback = null }) {
  const [failedImage, setFailedImage] = useState(null);
  if (src === failedImage || !/^https:\/\//i.test(src)) return fallback;

  return (
    <img src={src} onError={() => setFailedImage(src)} alt="Imagen de la publicación"
      loading="lazy" decoding="async" referrerPolicy="no-referrer" className={preview
        ? 'aspect-[auto_16/9] max-h-[min(72dvh,34rem)] min-h-24 w-full rounded-2xl bg-gray-100 object-contain dark:bg-white/10'
        : 'max-h-[65vh] w-full rounded-xl object-contain'} />
  );
}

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

  const actions = [];
  if (onCopyLink) actions.push({ label: 'Copiar enlace', icon: Link2, onSelect: onCopyLink });
  if (isOwner) actions.push({ label: 'Editar', icon: Edit3, onSelect: () => setAction('edit') });
  if (isOwner || user?.role === 'admin') {
    actions.push({ label: 'Eliminar', icon: Trash2, destructive: true, onSelect: () => setAction('delete') });
  }
  if (!actions.length) return null;

  return (
    <>
      {onCopyLink ? <CardActionsMenu label={`Opciones de ${title}`} actions={actions} variant="catalog" horizontal /> : (
        <div className="ml-auto flex shrink-0 gap-1">
          {actions.map(item => (
            <button key={item.label} type="button" aria-label={item.label} title={item.label} onClick={item.onSelect}
              className={item.destructive ? 'rounded-lg p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10'
                : 'rounded-lg p-2 text-gray-500 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-white/10'}>
              <item.icon size={16} aria-hidden="true" />
            </button>
          ))}
        </div>
      )}
      {action && <ForumEditor post={post} deleting={action === 'delete'} onClose={() => setAction(null)}
        onSaved={changed => { setAction(null); if (changed) onChange(changed); else onDelete(post.id); }} />}
    </>
  );
}

export function ForumMetrics({ post, onChange, detail, onReply, onShare }) {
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
      onChange({ ...post, liked: !post.liked, likes_count: Math.max(0, post.likes_count + (post.liked ? -1 : 1)) });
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
      {detail ? (
        <button type="button" onClick={onReply} className={discussionClass}>
          <MessageSquare size={16} />Responder
        </button>
      ) : (!post.parent_id || post.replies_count > 0) && (
        <Link to={'/foro/' + post.id} title={replies} aria-label={replies}
          className={compact ? pillClass : discussionClass}>
          {compact ? <MessageCircle size={16} aria-hidden="true" /> : <MessageSquare size={16} aria-hidden="true" />}
          {compact ? viewFormat.format(post.replies_count) : replies}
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

export default function ForumPost({ post, detail = false, onChange, onDelete, onReply }) {
  const { username, avatar } = post.users || {};
  const path = '/foro/' + post.id;
  const title = post.title || post.content.slice(0, 90);

  return (
    <article className="flex min-w-0 flex-col gap-3 rounded-2xl border border-gray-300 bg-transparent p-3 dark:border-transparent dark:bg-dark-surface md:p-4">
      <header className="flex min-w-0 items-center justify-between gap-3">
        <Link to={username ? '/u/' + encodeURIComponent(username) : path} className="flex min-w-0 items-center gap-2.5 hover:text-primary-600 dark:hover:text-primary-400">
          <span className="h-9 w-9 shrink-0"><AvatarRenderer avatar={avatar} name={username} /></span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold">{username || 'Usuario'}</span>
            <ForumDate post={post} />
          </span>
        </Link>
        {!post.parent_id && post.category && (
          <span className="max-w-[45%] shrink-0 truncate rounded-full bg-primary-50 px-2.5 py-1 text-xs font-semibold text-primary-700 dark:bg-primary-500/15 dark:text-primary-300">
            {post.category}
          </span>
        )}
      </header>
      {!post.parent_id && <h1 className="text-xl font-bold [overflow-wrap:anywhere] md:text-2xl">{title}</h1>}
      <div className="whitespace-pre-wrap text-sm leading-relaxed text-gray-700 [overflow-wrap:anywhere] dark:text-gray-200">
        <RichText text={post.content} />
      </div>
      <ForumImage src={post.image_url} />
      <footer className="flex flex-wrap items-center gap-1 border-t border-gray-100 pt-2 text-xs font-semibold tabular-nums text-gray-600 dark:border-white/10 dark:text-gray-300">
        <ForumMetrics post={post} onChange={onChange} detail={detail} onReply={onReply} />
        <ForumActions post={post} onChange={onChange} onDelete={onDelete} />
      </footer>
    </article>
  );
}
