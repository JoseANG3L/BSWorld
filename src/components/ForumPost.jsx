import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Edit3, Heart, MessageSquare, Send, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useOpenLogin } from '../context/LoginDialogContext';
import { useToast } from '../hooks/useToast';
import { changeForumLike, deleteForumPost, FORUM_CATEGORIES, saveForumPost } from '../services/forum';
import { EditSectionDialog } from './SectionEditor';
import AvatarRenderer from './AvatarRenderer';
import RichText from './RichText';

const field = 'block w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:ring-2 focus:ring-primary-500 dark:border-transparent dark:bg-[#222529] dark:text-white';
const discussionClass = 'inline-flex min-h-9 items-center gap-1.5 rounded-full px-2.5 transition-colors hover:bg-primary-50 hover:text-primary-700 dark:hover:bg-primary-500/15 dark:hover:text-primary-300';
const dateFormat = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', year: 'numeric' });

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

export function ForumImage({ src, thumbnail = false }) {
  const [failedImage, setFailedImage] = useState(null);
  if (src === failedImage || !/^https:\/\//i.test(src)) return null;

  return (
    <img src={src} onError={() => setFailedImage(src)} alt={thumbnail ? '' : 'Imagen de la publicación'}
      loading="lazy" referrerPolicy="no-referrer" className={thumbnail
        ? 'aspect-square w-1/4 max-w-24 shrink-0 rounded-xl bg-gray-100 object-cover dark:bg-white/5'
        : 'max-h-[65vh] w-full rounded-xl object-contain'} />
  );
}

export default function ForumPost({ post, detail = false, onChange, onDelete, onReply, children }) {
  const { user } = useAuth();
  const openLogin = useOpenLogin();
  const { showToast } = useToast();
  const [action, setAction] = useState(null);
  const [pending, setPending] = useState(false);
  const isOwner = post.user_id === user?.id;
  const { username, avatar } = post.users || {};
  const path = '/foro/' + post.id;
  const title = post.title || post.content.slice(0, 90);
  const edited = post.updated_at && Date.parse(post.updated_at) > Date.parse(post.created_at) + 1000;
  const formatted = dateFormat.format(new Date(post.created_at));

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
      <article className="flex min-w-0 flex-col gap-3 rounded-2xl border border-gray-200 bg-white p-3 dark:border-white/5 dark:bg-dark-surface md:p-4">
        <header className="flex min-w-0 items-center justify-between gap-3">
          <Link to={username ? '/u/' + encodeURIComponent(username) : path} className="flex min-w-0 items-center gap-2.5 hover:text-primary-600 dark:hover:text-primary-400">
            <span className="h-9 w-9 shrink-0"><AvatarRenderer userId={post.user_id} avatar={avatar} name={username} /></span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold">{username || 'Usuario'}</span>
              <span className="block truncate text-xs font-normal text-gray-500 dark:text-gray-400">
                <time dateTime={post.created_at}>{formatted}</time>
                {edited && ' · Editado'}
              </span>
            </span>
          </Link>
          {!post.parent_id && post.category && (
            <span className="max-w-[45%] shrink-0 truncate rounded-full bg-primary-50 px-2.5 py-1 text-xs font-semibold text-primary-700 dark:bg-primary-500/15 dark:text-primary-300">
              {post.category}
            </span>
          )}
        </header>
        {children ?? (
          <>
            {!post.parent_id && <h1 className="text-xl font-bold [overflow-wrap:anywhere] md:text-2xl">{title}</h1>}
            <div className="whitespace-pre-wrap text-sm leading-relaxed text-gray-700 [overflow-wrap:anywhere] dark:text-gray-200">
              <RichText text={post.content} />
            </div>
            <ForumImage src={post.image_url} />
          </>
        )}
        <footer className="flex flex-wrap items-center gap-1 border-t border-gray-100 pt-2 text-xs font-semibold tabular-nums text-gray-600 dark:border-white/10 dark:text-gray-300">
          <button type="button" disabled={pending} aria-pressed={post.liked} aria-label={post.liked ? 'Quitar Me gusta' : 'Me gusta'}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full px-2.5 transition-colors hover:bg-red-50 hover:text-red-600 aria-pressed:bg-red-50 aria-pressed:text-red-600 disabled:opacity-60 dark:hover:bg-red-500/10 dark:hover:text-red-400 dark:aria-pressed:bg-red-500/10 dark:aria-pressed:text-red-400"
            onClick={toggleLike}><Heart size={16} fill={post.liked ? 'currentColor' : 'none'} />{post.likes_count}</button>
          {detail ? (
            <button type="button" onClick={onReply} className={discussionClass}>
              <MessageSquare size={16} />Responder
            </button>
          ) : (!post.parent_id || post.replies_count > 0) && (
            <Link to={path} className={discussionClass}>
              <MessageSquare size={16} />{post.replies_count === 1 ? '1 respuesta' : post.replies_count + ' respuestas'}
            </Link>
          )}
          <div className="ml-auto flex shrink-0 gap-1">
            {isOwner && <button aria-label="Editar" title="Editar" onClick={() => setAction('edit')}
              className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-white/10"><Edit3 size={16} /></button>}
            {(isOwner || user?.role === 'admin') && <button aria-label="Eliminar" title="Eliminar" onClick={() => setAction('delete')}
              className="rounded-lg p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10"><Trash2 size={16} /></button>}
          </div>
        </footer>
      </article>
      {action && <ForumEditor post={post} deleting={action === 'delete'} onClose={() => setAction(null)}
        onSaved={changed => { setAction(null); if (changed) onChange(changed); else onDelete(post.id); }} />}
    </>
  );
}
