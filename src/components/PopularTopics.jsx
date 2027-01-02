import { createElement, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, Heart, MessageCircle, TrendingUp } from 'lucide-react';
import { getPopularTopics } from '../services/forum';
import { POPULAR_TOPIC_LIMIT } from '../services/forumPages';
import AvatarRenderer from './AvatarRenderer';
import { Placeholder, PlaceholderGroup } from './Placeholder';

const number = new Intl.NumberFormat('es-MX', { notation: 'compact', maximumFractionDigits: 1 });

function Metric({ icon, count, label }) {
  return (
    <span title={label} className="inline-flex items-center gap-1">
      {createElement(icon, { size: 14, 'aria-hidden': true })}
      <span aria-hidden="true">{number.format(count)}</span>
      <span className="sr-only">{label}</span>
    </span>
  );
}

function PopularTopic({ post, rank, likes }) {
  const { username, avatar } = post.users || {};
  const { vistas, replies_count: comments } = post;

  return (
    <li>
      <Link to={'/foro/' + post.id} state={{ fromForum: true }} className="group flex min-w-0 items-start gap-3 rounded-lg py-3 focus-visible:outline-primary-500">
        <span aria-hidden="true" className="text-sm font-bold tabular-nums text-primary-600 dark:text-primary-400">
          {String(rank).padStart(2, '0')}
        </span>
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 text-sm font-semibold leading-5 text-gray-900 transition-colors [overflow-wrap:anywhere] group-hover:text-primary-600 dark:text-gray-100 dark:group-hover:text-primary-300">
            {post.title || post.content.slice(0, 90)}
          </span>
          <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-gray-500 dark:text-gray-400">
            <span className="flex min-w-0 flex-1 basis-20 items-center gap-1.5">
              <span className="h-5 w-5 shrink-0" aria-hidden="true"><AvatarRenderer avatar={avatar} name={username} /></span>
              <span className="truncate" translate="no">{username || 'Usuario'}</span>
            </span>
            <span className="inline-flex flex-wrap items-center gap-3 tabular-nums">
              <Metric icon={Heart} count={likes} label={`${likes} Me gusta`} />
              <Metric icon={MessageCircle} count={comments} label={comments === 1 ? '1 comentario' : `${comments} comentarios`} />
              {vistas != null && <Metric icon={Eye} count={vistas} label={vistas === 1 ? '1 vista' : `${vistas} vistas`} />}
            </span>
          </span>
        </span>
      </Link>
    </li>
  );
}

export default function PopularTopics({ search, category, createdAfter, likes }) {
  const [posts, setPosts] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (posts || failed) return;
    const controller = new AbortController();
    const { signal } = controller;
    getPopularTopics({ search, category, createdAfter, signal })
      .then(items => { if (!signal.aborted) setPosts(items); })
      .catch(() => { if (!signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [posts, failed, search, category, createdAfter]);

  return (
    <aside aria-labelledby="forum-popular" className="min-w-0 border-gray-200 dark:border-white/10 lg:border-l lg:pl-6 xl:pl-8 lg:top-[calc(var(--sticky-header-height,0px)+1.5rem)] lg:[@media(min-height:640px)]:sticky">
      <h2 id="forum-popular" className="flex items-center gap-2 text-base font-bold">
        <TrendingUp size={19} aria-hidden="true" className="shrink-0 text-orange-600 dark:text-orange-400" />
        Publicaciones populares
      </h2>
      <div className="mt-1">
        {failed ? (
          <p role="alert" className="py-3 text-sm text-gray-600 dark:text-gray-400">
            No se pudieron cargar los temas populares.{' '}
            <button type="button" className="font-semibold text-primary-600 dark:text-primary-400" onClick={() => setFailed(false)}>Reintentar</button>
          </p>
        ) : !posts ? (
          <PlaceholderGroup label="Cargando publicaciones populares">
            {Array.from({ length: POPULAR_TOPIC_LIMIT }, (_, i) => (
              <div key={i} className="flex flex-col gap-3 py-4">
                <Placeholder className="h-3.5 w-5/6 rounded" />
                <Placeholder className="ml-7 h-3 w-1/3 rounded" />
              </div>
            ))}
          </PlaceholderGroup>
        ) : posts.length ? (
          <ol className="divide-y divide-gray-200 dark:divide-white/10">
            {posts.map((post, i) => <PopularTopic key={post.id} post={post} rank={i + 1} likes={likes[post.id] ?? post.likes_count} />)}
          </ol>
        ) : <p className="py-3 text-sm text-gray-500 dark:text-gray-400">No hay publicaciones populares para mostrar.</p>}
      </div>
    </aside>
  );
}
