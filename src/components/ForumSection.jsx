import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useGridPlaceholderCount } from '../hooks/useCatalogPageSize';
import { leaveOverlayEntry } from '../hooks/useOverlayBack';
import { useSearchParams } from 'react-router-dom';
import { MessagesSquare, Search } from 'lucide-react';
import { getTypeFilterProps } from '../config/filterIcons';
import { FORUM_SORT_OPTIONS } from '../config/forumFilters';
import { PUBLICATION_DATE_OPTIONS, publicationDateStart } from '../config/publicationDates';
import { FORUM_CATEGORIES, getForumPage } from '../services/forum';
import FilterDropdown from './FilterDropdown';
import FilterOptionButton from './FilterOptionButton';
import MobileFilterButton from './MobileFilterButton';
import MobileFilterSheet from './MobileFilterSheet';
import ForumCard, { ForumCardSkeleton } from './ForumCard';
import ForumPost from './ForumPost';
import { PostSkeleton } from './CardSkeleton';
import { PlaceholderGroup } from './Placeholder';
import InfiniteScrollTrigger from './InfiniteScrollTrigger';

const topicFeed = 'mx-auto w-full max-w-[700px] divide-y divide-gray-200 dark:divide-white/10';
const categoryOptions = ['', ...FORUM_CATEGORIES].map(id => ({
  id, label: id || 'Todas las categorías', mobileLabel: id || 'Todas', ...getTypeFilterProps(id),
}));
const filterGroups = [
  { key: 'category', param: 'categoria', label: 'Categoría', options: categoryOptions },
  { key: 'date', param: 'fecha', label: 'Fecha de publicación', options: PUBLICATION_DATE_OPTIONS },
  { key: 'sort', param: 'orden', label: 'Ordenar por', options: FORUM_SORT_OPTIONS },
];
const defaultFilters = Object.fromEntries(filterGroups.map(({ key, options }) => [key, options[0].id]));
const hasFilters = filters => filterGroups.some(({ key }) => filters[key] !== defaultFilters[key]);

export function ForumList({ parentId, search, category, createdAfter, sort, userId, onDelete }) {
  const placeholderCount = useGridPlaceholderCount('list');
  const Item = parentId ? ForumPost : ForumCard;
  const [items, setItems] = useState([]);
  const [page, setPage] = useState({ offset: 0 });
  const { offset } = page;
  const [busy, setBusy] = useState(true);
  const [more, setMore] = useState(false);
  const [failed, setFailed] = useState(false);
  const next = useRef({ offset: 0 });

  useEffect(() => {
    const controller = new AbortController();
    getForumPage({ ...page, parentId, search, category, createdAfter, sort, userId, signal: controller.signal })
      .then(({ posts, hasMore, next: nextPage }) => {
        if (controller.signal.aborted) return;
        next.current = nextPage;
        setItems(previous => {
          const seen = new Set(previous.map(item => item.id));
          return [...previous, ...posts.filter(post => !seen.has(post.id))];
        });
        setMore(hasMore);
      })
      .catch(error => {
        if (!controller.signal.aborted) {
          setFailed(error.cause?.code === 'PGRST200' ? error.message : 'No se pudieron cargar las publicaciones.');
        }
      })
      .finally(() => { if (!controller.signal.aborted) setBusy(false); });
    return () => controller.abort();
  }, [parentId, search, category, createdAfter, sort, userId, page]);

  const remove = id => {
    setItems(list => list.filter(item => item.id !== id));
    if (!next.current.rankedIds) next.current = { offset: Math.max(0, next.current.offset - 1) };
    onDelete?.();
  };

  return (
    <div className="space-y-3">
      <div className={parentId ? 'grid grid-cols-1 gap-3' : topicFeed}>
        {items.map(post => <Item key={post.id} post={post} onDelete={remove}
          onChange={updated => setItems(list => list.map(item => item.id === post.id ? updated : item))} />)}
        {busy && <PlaceholderGroup label={parentId ? 'Cargando respuestas' : 'Cargando temas'} className="contents">
          {Array.from({ length: placeholderCount }, (_, index) => parentId
            ? <PostSkeleton key={index} reply />
            : <ForumCardSkeleton key={index} />)}
        </PlaceholderGroup>}
      </div>
      {failed && <div role="alert" className="flex flex-wrap items-center justify-center gap-2 p-4 text-sm">
        {failed}
        <button type="button" className="font-semibold text-primary-600 dark:text-primary-400" onClick={() => {
          setBusy(true);
          setFailed(false);
          setPage({ ...page });
        }}>Reintentar</button>
      </div>}
      {!busy && !failed && !items.length && (
        <div className="flex flex-col items-center gap-2 rounded-2xl bg-gray-50 px-3 py-10 text-center text-sm text-gray-500 dark:bg-white/5 dark:text-gray-400">
          <MessagesSquare size={30} aria-hidden="true" />
          {parentId ? 'Sé la primera persona en responder.' : search || category || createdAfter ? 'No hay temas que coincidan con la búsqueda y los filtros.' : 'Todavía no hay temas. ¡Inicia la conversación!'}
        </div>
      )}
      <InfiniteScrollTrigger enabled={more && !busy && !failed} cursor={offset} onLoadMore={() => {
        setBusy(true);
        setPage(next.current);
      }} />
    </div>
  );
}

export function ForumSearch({ label, value, onChange, maxLength }) {
  return (
    <label className="relative w-full min-w-0">
      <Search size={18} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
      <input type="search" aria-label={label} placeholder={label} value={value}
        maxLength={maxLength} onChange={event => onChange(event.target.value)}
        className="search-field h-10 w-full min-w-0 bg-white pl-10 pr-3 text-sm text-gray-800 placeholder-gray-400 dark:bg-[#222529] dark:text-gray-100" />
    </label>
  );
}

export default function ForumSection({ userId }) {
  const [params, setParams] = useSearchParams();
  const query = params.get('q') || '';
  const [search, setSearch] = useState(query);
  const filters = useMemo(() => Object.fromEntries(filterGroups.map(({ key, param, options }) => {
    const value = params.get(param);
    return [key, options.some(option => option.id === value) ? value : defaultFilters[key]];
  })), [params]);
  const createdAfter = useMemo(() => publicationDateStart(filters.date), [filters.date]);
  const [draft, setDraft] = useState(null);
  const updateFilters = useCallback(nextFilters => {
    const term = search.trim();
    setParams(current => {
      if (term) current.set('q', term);
      else current.delete('q');
      for (const { key, param } of filterGroups) {
        if (nextFilters[key] === defaultFilters[key]) current.delete(param);
        else current.set(param, nextFilters[key]);
      }
      return current;
    }, { replace: true });
  }, [search, setParams]);

  useEffect(() => {
    if (draft !== null || search.trim() === query) return;
    const timer = setTimeout(() => updateFilters(filters), 300);
    return () => clearTimeout(timer);
  }, [search, query, filters, draft, updateFilters]);

  return (
    <div className="flex min-w-0 flex-col gap-4 text-gray-900 dark:text-white md:gap-5">
      <div className="flex min-w-0 items-center gap-2 md:grid md:grid-cols-3 lg:flex">
        <div className="flex min-w-0 flex-1 items-center gap-2 md:col-span-3">
          <ForumSearch label="Buscar en el foro" value={search} onChange={setSearch} maxLength={120} />
          <MobileFilterButton className="md:hidden" open={draft !== null} active={hasFilters(filters)}
            onClick={() => setDraft(filters)} />
        </div>
        {filterGroups.map(({ key, label, options }) => (
          <div key={key} className="hidden min-w-0 shrink-0 md:block lg:w-56">
            <FilterDropdown label={label} value={filters[key]} options={options} icon={options[0].icon}
              onChange={value => updateFilters({ ...filters, [key]: value })} />
          </div>
        ))}
      </div>

      {draft !== null && <MobileFilterSheet onClose={() => setDraft(null)} onApply={() => {
        setDraft(null);
        leaveOverlayEntry(() => updateFilters(draft));
      }}>
        {filterGroups.map(({ key, label, options }) => (
          <fieldset key={key} className="min-w-0">
            <legend className="mb-2 text-sm font-semibold">{label}</legend>
            <div className="grid grid-cols-2 gap-2 max-[420px]:[&>button]:gap-1 max-[420px]:[&>button]:px-2">
              {options.map(option => (
                <FilterOptionButton key={option.id} icon={option.icon} variant="row"
                  selected={draft[key] === option.id} onClick={() => setDraft(previous => ({ ...previous, [key]: option.id }))}>
                  {option.mobileLabel || option.label}
                </FilterOptionButton>
              ))}
            </div>
          </fieldset>
        ))}
        {hasFilters(draft) && <button type="button" onClick={() => setDraft(defaultFilters)}
          className="text-sm font-semibold text-primary-600 dark:text-primary-400">Restablecer filtros</button>}
      </MobileFilterSheet>}

      <ForumList key={JSON.stringify([userId, query, filters, createdAfter])} userId={userId}
        category={filters.category} createdAfter={createdAfter} sort={filters.sort} search={query} />
    </div>
  );
}
