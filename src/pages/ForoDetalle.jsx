import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Send } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useOpenLogin } from '../context/LoginDialogContext';
import { useToast } from '../hooks/useToast';
import { getForumTopic, registerForumTopicView, saveForumPost } from '../services/forum';
import ForumPost from '../components/ForumPost';
import { ForumList } from '../components/ForumSection';
import { PostSkeleton } from '../components/CardSkeleton';
import { PlaceholderGroup } from '../components/Placeholder';

function Thread({ id, userId }) {
  const navigate = useNavigate();
  const openLogin = useOpenLogin();
  const { showToast } = useToast();
  const composer = useRef(null);
  const [topic, setTopic] = useState(undefined);
  const [loadingError, setLoadingError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [reply, setReply] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    getForumTopic(id, userId, controller.signal).then(result => {
      if (controller.signal.aborted) return;
      setTopic(result);
      registerForumTopicView(result).then(total => {
        if (!controller.signal.aborted && total != null) {
          setTopic(current => ({ ...current, vistas: Math.max(current.vistas, total) }));
        }
      }).catch(error => console.error('No se pudo registrar la vista del tema:', error));
    }).catch(() => {
      if (!controller.signal.aborted) setLoadingError(true);
    });
    return () => controller.abort();
  }, [id, userId, attempt]);

  const sendReply = async event => {
    event.preventDefault();
    if (!userId) return openLogin();
    if (!reply.trim() || submitting) return;
    setSubmitting(true);
    setError('');
    try {
      await saveForumPost({ userId, content: reply, parentId: id });
      setReply('');
      setRefresh(n => n + 1);
      setTopic(current => ({ ...current, replies_count: current.replies_count + 1 }));
      showToast('Respuesta publicada.');
    } catch {
      setError('No se pudo publicar la respuesta. Conservamos tu texto para que vuelvas a intentarlo.');
    } finally {
      setSubmitting(false);
    }
  };

  const back = topic?.parent_id ? '/foro/' + topic.parent_id : '/foro';
  return (
    <div className="w-full space-y-4 p-3 text-gray-900 dark:text-white md:p-4">
      {topic?.parent_id && <Link to={back} className="inline-flex items-center gap-2 text-sm font-semibold text-primary-600 dark:text-primary-400">
        <ArrowLeft size={16} />Tema original
      </Link>}
      {loadingError ? (
        <p role="alert" className="text-sm">No se pudo cargar el tema. <button className="font-bold text-primary-600"
          onClick={() => { setLoadingError(false); setAttempt(n => n + 1); }}>Reintentar</button></p>
      ) : topic === undefined ? <PlaceholderGroup label="Cargando tema"><PostSkeleton /></PlaceholderGroup>
        : !topic ? <p>Este tema ya no está disponible.</p> : (
          <>
            <ForumPost post={topic} detail onChange={changed => setTopic(current => ({ ...changed, vistas: current.vistas }))}
              onDelete={() => navigate(back, { replace: true })}
              onReply={() => userId ? composer.current?.focus() : openLogin()} />
            <section aria-label="Respuestas del tema" className="space-y-3">
              <h2 className="font-bold">Respuestas ({topic.replies_count})</h2>
              {userId ? (
                <form onSubmit={sendReply} className="flex items-end gap-2">
                  <textarea ref={composer} required maxLength={5000} rows={2} placeholder="Escribe una respuesta…" aria-label="Tu respuesta"
                    value={reply} onChange={event => setReply(event.target.value)} disabled={submitting}
                    className="min-w-0 flex-1 resize-y rounded-xl border border-gray-300 bg-white p-3 text-sm outline-none focus:ring-2 focus:ring-primary-500 dark:border-transparent dark:bg-[#222529]" />
                  <button type="submit" disabled={!reply.trim() || submitting} aria-label="Publicar respuesta"
                    className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-primary-600 text-white hover:bg-primary-700 disabled:opacity-50">
                    <Send size={18} />
                  </button>
                </form>
              ) : <button type="button" onClick={() => openLogin()} className="rounded-xl bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white">Inicia sesión para responder</button>}
              {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
              <ForumList key={refresh} parentId={id} userId={userId}
                onDelete={() => setTopic(current => ({ ...current, replies_count: Math.max(0, current.replies_count - 1) }))} />
            </section>
          </>
        )}
    </div>
  );
}

export default function ForoDetalle() {
  const { id } = useParams();
  const { user } = useAuth();
  return <Thread key={id + ':' + (user?.id || '')} id={id} userId={user?.id} />;
}
