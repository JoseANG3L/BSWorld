import { useEffect, useState, useMemo } from 'react';
import { useGridPlaceholderCount } from '../hooks/useCatalogPageSize';
import { useSearchParams } from 'react-router-dom';
import { MessageSquare, Users, Search } from 'lucide-react';
import { useCatalogPages } from '../hooks/useCatalogPages';
import CreatorCard from '../components/CreatorCard';
import InfiniteScrollTrigger from '../components/InfiniteScrollTrigger';
import PageHeader from '../components/PageHeader';
import ContentTabs from '../components/ContentTabs';
import { CardSkeletonItems } from '../components/CardSkeleton';
import ForumSection from '../components/ForumSection';

const tabs = [
  { id: 'foro', label: 'Temas', icon: MessageSquare },
  { id: 'usuarios', label: 'Miembros', icon: Users },
];

const UsersSection = () => {
  const [busqueda, setBusqueda] = useState('');
  const [search, setSearch] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setSearch(busqueda.trim()), 250);
    return () => clearTimeout(timer);
  }, [busqueda]);
  const options = useMemo(() => ({ users: true, title: search }), [search]);
  const pageSize = 12;
  const { items, total, nextOffset, loading, error, placeholderCount, loadMore } = useCatalogPages(options, 'community-users', pageSize);
  const limit = useGridPlaceholderCount('members');
  const remaining = items.length ? Math.max(0, total - nextOffset) : placeholderCount;
  const skeletonCount = Math.min(limit, remaining ?? limit);

  return (
    <div className="flex flex-col gap-4">
      {/* Título y subtítulo */}
      <div className="mb-2">
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">Miembros de la Comunidad</h2>
        <p className="text-sm text-gray-600 dark:text-gray-400">Descubre a los creadores, desarrolladores y miembros que hacen parte de BSWorld</p>
      </div>

      {/* Búsqueda de usuarios */}
      <div className="relative w-full">
        <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input 
          type="text" 
          placeholder="Buscar usuarios..." 
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          className="w-full pl-10 pr-4 py-2.5 h-10 rounded-xl bg-white dark:bg-[#222529] border border-gray-300 dark:border-transparent text-gray-700 dark:text-gray-200 outline-none transition-all text-sm"
        />
      </div>
      
      {/* Grid de usuarios */}
      {items.length > 0 || loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-3 md:gap-4">
          {items.map((user) => (
            <CreatorCard
              key={user.id}
              userId={user.id}
              username={user.username}
              avatar={user.avatar}
              role={user.role}
            />
          ))}
          {loading && skeletonCount > 0 && <CardSkeletonItems users count={skeletonCount} />}
        </div>
      ) : !error && (
        <div className="flex flex-col items-center justify-center py-12 gap-3 text-center">
          <Users size={48} className="text-gray-300 dark:text-gray-600" />
          <p className="text-sm font-medium text-gray-600 dark:text-gray-400">
            No se encontraron usuarios
          </p>
          <p className="text-xs text-gray-500 dark:text-gray-500">
            Intenta con otro término de búsqueda
          </p>
        </div>
      )}
      {error && (
        <button type="button" onClick={loadMore} className="self-center rounded-xl bg-primary-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-700">
          Reintentar
        </button>
      )}
      <InfiniteScrollTrigger enabled={!loading && !error && nextOffset < total}
        onLoadMore={loadMore} cursor={`${search}:${nextOffset}`} />
    </div>
  );
};

export default function Comunidad() {
  const [params, setParams] = useSearchParams();
  const active = params.get('tab') === 'usuarios' ? 'usuarios' : 'foro';
  const changeTab = tab => setParams(previous => {
    if (tab === 'usuarios') previous.set('tab', tab);
    else previous.delete('tab');
    return previous;
  }, { replace: true });

  return (
    <div className="flex w-full flex-col gap-4 p-3 md:gap-5 md:p-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <PageHeader title="Foro" icon={MessageSquare} />
        <ContentTabs tabs={tabs} active={active} onChange={changeTab} label="Foro de la comunidad"
          idPrefix="forum-tab" panelId="forum-panel" />
      </div>
      <div id="forum-panel" role="tabpanel" aria-labelledby={`forum-tab-${active}`} className="min-w-0">
        {active === 'usuarios' ? <UsersSection /> : <ForumSection />}
      </div>
    </div>
  );
}
