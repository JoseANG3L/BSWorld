import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Globe2, Heart, MessageCircle } from 'lucide-react';
import { getGlobalStats } from '../services/api';
import { getRelatedTopics } from '../services/forum';
import AvatarRenderer from './AvatarRenderer';
import { ForumDate } from './ForumPost';
import { ForumImage } from './ForumTopicContent';
import { Placeholder, PlaceholderGroup } from './Placeholder';

const format = new Intl.NumberFormat('es-MX');

function CommunitySummary() {
  const [stats, setStats] = useState(null);
  useEffect(() => {
    let active = true;
    getGlobalStats().then(data => { if (active) setStats(data); }).catch(() => {});
    return () => { active = false; };
  }, []);

  return (
    <section className="space-y-3 rounded-2xl bg-gray-50 p-5 text-sm dark:bg-dark-surface">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-bold" translate="no">
          <img src="/icon.png" width="32" height="32" alt="" className="rounded-full" />BSWorld
        </h2>
        <Link to="/foro" className="shrink-0 rounded-full border border-gray-300 px-3 py-2 text-xs font-semibold hover:bg-gray-100 dark:border-transparent dark:bg-white/10 dark:hover:bg-white/15">Ver foro</Link>
      </div>
      <p className="leading-relaxed text-gray-600 dark:text-gray-300">
        Comparte tus mods de BombSquad, presenta tus proyectos y resuelve dudas con la comunidad.
      </p>
      <div className="flex items-center gap-1.5 text-xs text-gray-600 dark:text-gray-400">
        <Globe2 size={15} aria-hidden="true" /> Foro público
      </div>
      <div className="grid grid-cols-2 gap-3 pt-1">
        {['users', 'mods'].map(key => (
          <Link key={key} to={key === 'users' ? '/foro?tab=usuarios' : '/mods'}
            className="group flex flex-col gap-0.5 text-xs text-gray-600 dark:text-gray-400">
            {stats?.[key] != null && <span className="text-lg font-bold text-gray-900 dark:text-white">{format.format(stats[key])}</span>}
            <span className="group-hover:underline">{key === 'users' ? 'Miembros' : 'Mods publicados'}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

function RelatedTopic({ post }) {
  const { username, avatar } = post.users || {};
  return (
    <li>
      <Link to={'/foro/' + post.id} state={{ fromForum: true }} className="group flex min-w-0 items-center gap-3 py-4">
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex items-center gap-1.5 text-xs">
            <span className="h-6 w-6 shrink-0"><AvatarRenderer avatar={avatar} name={username} /></span>
            <span className="truncate font-semibold" translate="no">{username || 'Usuario'}</span>
            <span aria-hidden="true" className="text-gray-400">·</span>
            <ForumDate post={post} relative />
          </div>
          <h3 className="line-clamp-3 text-sm font-semibold leading-snug text-gray-800 transition-colors [overflow-wrap:anywhere] group-hover:text-primary-600 dark:text-gray-200 dark:group-hover:text-primary-300">
            {post.title || post.content.slice(0, 90)}
          </h3>
          <div className="flex items-center gap-3 text-xs tabular-nums text-gray-500 dark:text-gray-400">
            <span className="flex items-center gap-1"><Heart size={14} aria-hidden="true" />{format.format(post.likes_count)}<span className="sr-only">Me gusta</span></span>
            <span className="flex items-center gap-1"><MessageCircle size={14} aria-hidden="true" />{format.format(post.replies_count)}<span className="sr-only">comentarios</span></span>
          </div>
        </div>
        <ForumImage thumbnail src={post.image_url} />
      </Link>
    </li>
  );
}

function RelatedTopics({ id, category }) {
  const [result, setResult] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    getRelatedTopics({ id, category, signal })
      .then(data => { if (!signal.aborted) setResult(data); })
      .catch(() => { if (!signal.aborted) setResult({ posts: [] }); });
    return () => controller.abort();
  }, [id, category]);

  if (!result) return <PlaceholderGroup label="Cargando publicaciones relacionadas" className="space-y-4">
    <Placeholder className="h-4 w-3/4 rounded" />
    <Placeholder className="h-20 w-full rounded-xl" />
  </PlaceholderGroup>;
  if (!result.posts.length) return null;
  return (
    <section>
      <h2 className="text-base font-bold">{result.related ? 'Publicaciones relacionadas' : 'Más temas del foro'}</h2>
      <ul className="divide-y divide-gray-200 dark:divide-white/10">
        {result.posts.map(post => <RelatedTopic key={post.id} post={post} />)}
      </ul>
    </section>
  );
}

export default function ForumSidebar({ post, desktop }) {
  return (
    <aside className="min-w-0 space-y-7 lg:sticky lg:top-[calc(var(--sticky-header-height,0px)+1.5rem)]">
      {desktop && <CommunitySummary />}
      <RelatedTopics key={post.category} id={post.parent_id || post.id} category={post.category} />
    </aside>
  );
}
