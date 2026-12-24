import { useMemo, useSyncExternalStore } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Layers, Plus, LibraryBig, UserRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useOpenLogin } from '../context/LoginDialogContext';
import { useVisitState } from '../hooks/useVisitState';
import { useCatalogLayout } from '../hooks/useCatalogPageSize';
import { useCollectionPages } from '../hooks/useCollectionPages';
import { getCollectionsPage, collectionRevision, subscribeCollectionRevision } from '../services/collections';
import { collectionDateStart, DEFAULT_COLLECTION_FILTERS, hasCollectionFilters } from '../config/collectionFilters';
import PageHeader from '../components/PageHeader';
import ContentTabs from '../components/ContentTabs';
import CollectionFilters from '../components/CollectionFilters';
import CollectionCard, { CollectionCardSkeleton } from '../components/CollectionCard';
import { PlaceholderGroup } from '../components/Placeholder';
import InfiniteScrollTrigger from '../components/InfiniteScrollTrigger';
import { catalogCardGrid } from '../components/cardLayout';

const collectionTabs = [
  { id: 'all', label: 'Todas', icon: Layers },
  { id: 'mine', label: 'Mis colecciones', icon: UserRound },
];

export default function Colecciones() {
  const { user } = useAuth();
  const openLogin = useOpenLogin();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useVisitState('collection-search', '');
  const [filters, setFilters] = useVisitState('collection-filters', DEFAULT_COLLECTION_FILTERS);
  const own = Boolean(user && params.get('mias') === '1');
  const scope = own ? 'mine' : 'all';
  const revision = useSyncExternalStore(subscribeCollectionRevision, collectionRevision);
  const createdAfter = useMemo(() => collectionDateStart(filters.date), [filters.date]);
  const { pageSize, placeholderCount: gridLimit } = useCatalogLayout(10);
  const page = useCollectionPages(getCollectionsPage, { search, ownerId: own ? user.id : undefined, createdAfter, sort: filters.sort, pageSize, slot: 'collections', revision, keepVisitData: true });
  const hasCriteria = Boolean(search.trim() || hasCollectionFilters(filters));

  const create = () => user ? navigate('/colecciones/nueva') : openLogin();
  const changeScope = id => {
    const mine = id === 'mine';
    if (mine && !user) { openLogin(); return; }
    if (mine === own) return;
    setParams(mine ? { mias: '1' } : {}, { replace: true });
  };
  const clearFilters = () => { setSearch(''); setFilters(DEFAULT_COLLECTION_FILTERS); };

  return (
    <div className="mx-auto flex min-h-[65vh] w-full flex-col gap-4 p-3 md:gap-5 md:p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageHeader title="Colecciones" icon={LibraryBig} gradientClass="from-purple-500 to-primary-700" />
        <button type="button" onClick={create} aria-label="Crear colección" title="Crear colección" className="inline-flex h-10 w-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-primary-600 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-primary-700 md:w-auto md:px-4">
          <Plus size={18} aria-hidden="true" /> <span className="hidden md:inline">Crear colección</span>
        </button>
      </div>

      <ContentTabs tabs={collectionTabs} active={scope} onChange={changeScope} label="Colecciones" idPrefix="collections-tab" panelId="collections-panel" />

      <div id="collections-panel" role="tabpanel" aria-labelledby={`collections-tab-${scope}`} className="flex min-w-0 flex-col gap-4 md:gap-5">
      <CollectionFilters search={search} onSearchChange={setSearch} filters={filters} onChange={setFilters} />

      {(page.items.length > 0 || page.loading) && (
        <div className={catalogCardGrid} aria-busy={page.loading}>
          {page.items.map(collection => <CollectionCard key={collection.id} collection={collection} />)}
          {page.loading && <PlaceholderGroup className="contents" label="Cargando colecciones">
            {Array.from({ length: gridLimit }, (_, index) => <CollectionCardSkeleton key={index} />)}
          </PlaceholderGroup>}
        </div>
      )}
      {page.error && (
        <div role="alert" className="flex flex-col items-center gap-3 rounded-xl border border-gray-200 p-6 text-center text-sm text-gray-600 dark:border-gray-800 dark:text-gray-300">
          No se pudieron cargar las colecciones.
          <button type="button" onClick={page.loadMore} className="font-semibold text-primary-600 hover:underline dark:text-primary-400">Reintentar</button>
        </div>
      )}
      {!page.loading && !page.error && !page.items.length && (
        <div className="flex min-h-64 flex-col items-center justify-center gap-3 rounded-2xl text-center dark:border-gray-700">
          <LibraryBig size={48} className="text-gray-300 dark:text-gray-600" aria-hidden="true" />
          <h2 className="font-bold text-gray-800 dark:text-gray-100">{hasCriteria ? 'No se encontraron colecciones' : own ? 'Aún no has publicado colecciones' : 'Aún no hay colecciones publicadas'}</h2>
          <p className="max-w-sm text-sm text-gray-500 dark:text-gray-400">{hasCriteria ? 'Prueba con otro nombre, autor o fecha.' : 'Agrupa y comparte tus mods favoritos con la comunidad.'}</p>
          {hasCriteria ? <button type="button" onClick={clearFilters} className="text-sm font-semibold text-primary-600 dark:text-primary-400">Limpiar filtros</button>
            : <button type="button" onClick={create} aria-label="Crear colección" title="Crear colección" className="inline-flex h-10 w-10 items-center justify-center gap-2 rounded-xl bg-primary-600 text-sm font-semibold text-white hover:bg-primary-700 md:w-auto md:px-4"><Plus size={18} aria-hidden="true" /><span className="hidden md:inline">Crear colección</span></button>}
        </div>
      )}
      <InfiniteScrollTrigger enabled={page.hasMore && !page.loading && !page.error}
        onLoadMore={page.loadMore} cursor={`${scope}:${search}:${filters.date}:${filters.sort}:${page.offset}`} />
      </div>
    </div>
  );
}
