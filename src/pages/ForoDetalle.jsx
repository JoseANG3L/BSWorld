import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useGridLayout } from '../hooks/useCatalogPageSize';
import { useAuth } from '../context/AuthContext';
import { useOpenLogin } from '../context/LoginDialogContext';
import { getForumTopic, registerForumTopicView } from '../services/forum';
import ForumPost from '../components/ForumPost';
import ForumDiscussion from '../components/ForumDiscussion';
import ForumSidebar from '../components/ForumSidebar';
import { PostSkeleton } from '../components/CardSkeleton';
import { PlaceholderGroup } from '../components/Placeholder';

function Thread({ id, userId }) {
  const navigate = useNavigate();
  const openLogin = useOpenLogin();
  const { desktop } = useGridLayout();
  const composer = useRef(null);
  const [topic, setTopic] = useState(undefined);
  const [loadingError, setLoadingError] = useState(false);
  const [attempt, setAttempt] = useState(0);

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

  const back = topic?.parent_id ? '/foro/' + topic.parent_id : '/foro';
  const changeCount = delta => setTopic(current => ({
    ...current, replies_count: Math.max(0, current.replies_count + delta),
  }));

  return (
    <div className="mx-auto grid w-full min-w-0 max-w-3xl items-start gap-8 px-3 py-4 text-gray-900 dark:text-white md:p-5 lg:max-w-[1360px] lg:grid-cols-[minmax(0,1fr)_31%] lg:py-6 lg:pl-[4.5rem] xl:gap-10">
      {loadingError ? (
        <p role="alert" className="text-sm">No se pudo cargar el tema. <button className="font-bold text-primary-600"
          onClick={() => { setLoadingError(false); setAttempt(n => n + 1); }}>Reintentar</button></p>
      ) : topic === undefined ? <PlaceholderGroup label="Cargando tema"><PostSkeleton /></PlaceholderGroup>
        : !topic ? <p>Este tema ya no está disponible. <Link to="/foro" className="font-semibold text-primary-600 dark:text-primary-400">Volver al foro</Link></p> : (
          <>
            <div className="min-w-0 space-y-5">
              <ForumPost post={topic} onChange={changes => setTopic(current => ({ ...current, ...changes }))}
                onDelete={() => navigate(back, { replace: true })}
                onReply={() => userId ? composer.current?.focus() : openLogin()} />
              <ForumDiscussion post={topic} inputRef={composer} onCountChange={changeCount} />
            </div>
            <ForumSidebar post={topic} desktop={desktop} />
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
