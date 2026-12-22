import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { LibraryBig, Plus } from 'lucide-react';
import { useVisitState } from '../hooks/useVisitState';
import { useCatalogPageSize } from '../hooks/useCatalogPageSize';
import { useCollectionPages } from '../hooks/useCollectionPages';
import { getCollectionsPage } from '../services/collections';
import { collectionDateStart, DEFAULT_COLLECTION_FILTERS, hasCollectionFilters } from '../config/collectionFilters';
import CollectionFilters from './CollectionFilters';
import CollectionCard, { CollectionCardSkeleton } from './CollectionCard';
import { PlaceholderGroup } from './Placeholder';
import InfiniteScrollTrigger from './InfiniteScrollTrigger';
import { catalogCardGrid } from './cardLayout';

function EmptyCollections({ own, hasCriteria, onClear }) {
  return (
    <div className="flex min-h-52 flex-col items-center justify-center gap-2 rounded-2xl text-center dark:border-gray-700">
      <LibraryBig size={44} className="text-gray-300 dark:text-gray-600" aria-hidden="true" />
      <h2 className="font-bold text-gray-800 dark:text-gray-100">
        {hasCriteria ? 'No se encontraron colecciones' : own ? 'Aún no has publicado colecciones' : 'Este usuario aún no ha publicado colecciones'}
      </h2>
      {hasCriteria && <button type="button" onClick={onClear} className="text-sm font-semibold text-primary-600 hover:underline dark:text-primary-400">Limpiar filtros</button>}
    </div>
  );
}

function CollectionList({ profileId, own, revision, count }) {
  const [search, setSearch] = useVisitState('profile-collection-search', '');
  const [filters, setFilters] = useVisitState('profile-collection-filters', DEFAULT_COLLECTION_FILTERS);
  const createdAfter = useMemo(() => collectionDateStart(filters.date), [filters.date]);
  const pageSize = useCatalogPageSize(10);
  const page = useCollectionPages(getCollectionsPage, {
    ownerId: profileId, search, createdAfter, sort: filters.sort, pageSize, slot: 'profile-collections', revision, keepVisitData: true,
  });

  const hasCriteria = Boolean(search.trim() || hasCollectionFilters(filters));
  const clearFilters = () => { setSearch(''); setFilters(DEFAULT_COLLECTION_FILTERS); };
  const remaining = !search.trim() && !createdAfter && Number.isInteger(count) ? Math.max(0, count - page.items.length) : null;
  const placeholderCount = remaining === null ? Math.min(pageSize, 3) : Math.min(pageSize, remaining);
  const showEmpty = !page.error && !page.items.length && (!page.loading || remaining === 0);

  return (
    <div className="flex min-w-0 flex-col gap-3 pb-4 md:gap-4">
      <CollectionFilters search={search} onSearchChange={setSearch} filters={filters} onChange={setFilters} searchLabel="Buscar colecciones del perfil">
        {own && <Link to="/colecciones/nueva" aria-label="Crear colección" title="Crear colección" className="inline-flex h-10 w-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-primary-600 text-sm font-semibold text-white transition-colors hover:bg-primary-700 md:w-auto md:px-3">
          <Plus size={18} aria-hidden="true" /> <span className="hidden md:inline">Crear colección</span>
        </Link>}
      </CollectionFilters>

      {(page.items.length > 0 || (page.loading && placeholderCount > 0)) && (
        <div className={catalogCardGrid} aria-busy={page.loading}>
          {page.items.map(collection => <CollectionCard key={collection.id} collection={collection} />)}
          {page.loading && placeholderCount > 0 && <PlaceholderGroup className="contents" label="Cargando colecciones">
            {Array.from({ length: placeholderCount }, (_, index) => <CollectionCardSkeleton key={index} />)}
          </PlaceholderGroup>}
        </div>
      )}
      {page.loading && !page.items.length && placeholderCount === 0 && <span className="sr-only" role="status">Cargando colecciones</span>}
      {page.error && <div role="alert" className="flex flex-col items-center gap-3 rounded-xl border border-gray-200 p-6 text-center text-sm text-gray-600 dark:border-gray-800 dark:text-gray-300">
        No se pudieron cargar las colecciones.
        <button type="button" onClick={page.loadMore} className="font-semibold text-primary-600 hover:underline dark:text-primary-400">Reintentar</button>
      </div>}
      {showEmpty && <EmptyCollections own={own} hasCriteria={hasCriteria} onClear={clearFilters} />}
      <InfiniteScrollTrigger enabled={page.hasMore && !page.loading && !page.error}
        onLoadMore={page.loadMore} cursor={`${search}:${filters.date}:${filters.sort}:${page.offset}`} />
    </div>
  );
}

export default function ProfileCollections({ profileId, own, revision, count }) {
  return profileId ? <CollectionList profileId={profileId} own={own} revision={revision} count={count} /> : <EmptyCollections own={false} />;
}
