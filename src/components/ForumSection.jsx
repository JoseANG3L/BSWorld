import { useEffect, useRef, useState } from 'react';
import { useGridPlaceholderCount } from '../hooks/useCatalogPageSize';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { MessagesSquare, Plus, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useOpenLogin } from '../context/LoginDialogContext';
import { FORUM_CATEGORIES, getForumPage } from '../services/forum';
import ForumCard from './ForumCard';
import ForumPost, { ForumEditor } from './ForumPost';
import { PostSkeleton } from './CardSkeleton';
import { PlaceholderGroup } from './Placeholder';
import InfiniteScrollTrigger from './InfiniteScrollTrigger';

const topicGrid = 'grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 3xl:grid-cols-6';

export function ForumList({ parentId, search, category, userId, onDelete }) {
  const placeholderCount = useGridPlaceholderCount(parentId ? 'list' : 'wide');
  const Item = parentId ? ForumPost : ForumCard;
  const [items, setItems] = useState([]);
  const [page, setPage] = useState({ offset: 0 });
  const { offset } = page;
  const [busy, setBusy] = useState(true);
  const [more, setMore] = useState(false);
  const [failed, setFailed] = useState(false);
  const next = useRef(0);

  useEffect(() => {
    const controller = new AbortController();
    getForumPage({ parentId, search, category, userId, offset, signal: controller.signal })
      .then(({ posts, hasMore }) => {
        if (controller.signal.aborted) return;
        next.current = offset + posts.length;
        setItems(previous => {
          const seen = new Set(previous.map(item => item.id));
          return [...previous, ...posts.filter(post => !seen.has(post.id))];
        });
        setMore(hasMore);
      })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); })
      .finally(() => { if (!controller.signal.aborted) setBusy(false); });
    return () => controller.abort();
  }, [parentId, search, category, userId, offset, page]);

  const remove = id => {
    setItems(list => list.filter(item => item.id !== id));
    next.current = Math.max(0, next.current - 1);
    onDelete?.();
  };

  return (
    <div className="space-y-3">
      <div className={parentId ? 'grid grid-cols-1 gap-3' : topicGrid}>
        {items.map(post => <Item key={post.id} post={post} onDelete={remove}
          onChange={updated => setItems(list => list.map(item => item.id === post.id ? updated : item))} />)}
        {busy && <PlaceholderGroup label={parentId ? 'Cargando respuestas' : 'Cargando temas'} className="contents">
          {Array.from({ length: placeholderCount }, (_, index) => <PostSkeleton key={index} reply={Boolean(parentId)} />)}
        </PlaceholderGroup>}
      </div>
      {failed && <div role="alert" className="flex flex-wrap items-center justify-center gap-2 p-4 text-sm">
        No se pudieron cargar las publicaciones.
        <button type="button" className="font-semibold text-primary-600 dark:text-primary-400" onClick={() => {
          setBusy(true);
          setFailed(false);
          setPage({ offset });
        }}>Reintentar</button>
      </div>}
      {!busy && !failed && !items.length && (
        <div className="flex flex-col items-center gap-2 rounded-2xl bg-gray-50 px-3 py-10 text-center text-sm text-gray-500 dark:bg-white/5 dark:text-gray-400">
          <MessagesSquare size={30} aria-hidden="true" />
          {parentId ? 'Sé la primera persona en responder.' : search || category ? 'No hay temas que coincidan con la búsqueda.' : 'Todavía no hay temas. ¡Inicia la conversación!'}
        </div>
      )}
      <InfiniteScrollTrigger enabled={more && !busy && !failed} cursor={offset} onLoadMore={() => {
        setBusy(true);
        setPage({ offset: next.current });
      }} />
    </div>
  );
}

export default function ForumSection() {
  const { user } = useAuth();
  const openLogin = useOpenLogin();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const query = params.get('q') || '';
  const [search, setSearch] = useState(query);
  const category = params.get('categoria') || '';
  const [creating, setCreating] = useState(false);
  useEffect(() => {
    if (search.trim() === query) return;
    const timer = setTimeout(() => {
      setParams(current => {
        if (search.trim()) current.set('q', search.trim());
        else current.delete('q');
        return current;
      }, { replace: true });
    }, 300);
    return () => clearTimeout(timer);
  }, [search, query, setParams]);

  return (
    <div className="space-y-4 text-gray-900 dark:text-white">
      <div className="flex flex-wrap gap-2">
        <label className="relative min-w-0 grow basis-44">
          <Search size={17} aria-hidden="true" className="absolute left-3 top-3 text-gray-400" />
          <input type="search" aria-label="Buscar en el foro" placeholder="Buscar en el foro" value={search}
            maxLength={120} onChange={event => setSearch(event.target.value)}
            className="search-field h-10 w-full rounded-xl border border-gray-300 bg-white pl-9 pr-3 text-sm dark:border-transparent dark:bg-[#222529]" />
        </label>
        <button className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-primary-600 px-3 text-sm font-semibold text-white hover:bg-primary-700"
          type="button" onClick={() => user ? setCreating(true) : openLogin()}><Plus size={17} />Crear tema</button>
      </div>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Categorías del foro">
        {['', ...FORUM_CATEGORIES].map(name => <button key={name} type="button" aria-pressed={category === name}
          onClick={() => setParams(current => {
            if (name) current.set('categoria', name);
            else current.delete('categoria');
            return current;
          }, { replace: true })}
          className="min-h-9 rounded-full bg-gray-100 px-3 text-xs font-semibold text-gray-700 aria-pressed:bg-primary-600 aria-pressed:text-white dark:bg-white/10 dark:text-gray-200 dark:aria-pressed:bg-primary-600">
          {name || 'Todos'}
        </button>)}
      </div>
      <ForumList key={JSON.stringify([user?.id, query, category])} userId={user?.id} category={category} search={query} />
      {creating && user && <ForumEditor onClose={() => setCreating(false)} onSaved={post => navigate('/foro/' + post.id)} />}
    </div>
  );
}
