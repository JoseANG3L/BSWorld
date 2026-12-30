import { createElement, useContext, useLayoutEffect, useMemo, useState } from 'react';
import { ArrowDownWideNarrow, ArrowDownAZ, ArrowUpWideNarrow, Circle, CircleCheck, CircleDot, Filter, Gamepad2, Globe2, Heart, ListOrdered, RefreshCw, Search, Server, ServerOff, Users } from 'lucide-react';
import { clsx } from 'clsx';
import PageHeader from '../components/PageHeader';
import FilterDropdown from '../components/FilterDropdown';
import FilterOptionButton from '../components/FilterOptionButton';
import MobileFilterButton from '../components/MobileFilterButton';
import MobileFilterSheet from '../components/MobileFilterSheet';
import ServerCard, { ServerCardSkeleton } from '../components/ServerCard';
import InfiniteScrollTrigger from '../components/InfiniteScrollTrigger';
import { InlinePlaceholder } from '../components/Placeholder';
import { useCatalogPageSize, useGridPlaceholderCount } from '../hooks/useCatalogPageSize';
import { usePublicServers } from '../hooks/usePublicServers';
import { useServerLikeCounts } from '../hooks/useServerLikes';
import { VisitContext, useVisitState } from '../hooks/useVisitState';
import { getServerVersion } from '../services/publicServers';
import { compareServersByLikes } from '../services/serverLikes';

const EMPTY = [];
const serverGrid = 'grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 3xl:grid-cols-6 md:gap-4';
const numberFormat = new Intl.NumberFormat('es');
const timeFormat = new Intl.DateTimeFormat('es', { dateStyle: 'short', timeStyle: 'short' });

const STATUS_OPTIONS = [
  { id: 'all', label: 'Todos los estados', shortLabel: 'Estado', icon: Filter, iconClassName: 'text-primary-600 dark:text-primary-400' },
  { id: 'active', label: 'Con jugadores', icon: CircleDot, iconClassName: 'text-emerald-600 dark:text-emerald-400' },
  { id: 'available', label: 'Con espacios', icon: CircleCheck, iconClassName: 'text-cyan-600 dark:text-cyan-400' },
  { id: 'empty', label: 'Vacíos', icon: Circle, iconClassName: 'text-gray-500 dark:text-gray-400' },
  { id: 'full', label: 'Llenos', icon: Users, iconClassName: 'text-amber-600 dark:text-amber-400' },
  { id: 'queue', label: 'Con cola', icon: ListOrdered, iconClassName: 'text-blue-600 dark:text-blue-400' }
];

const SORT_OPTIONS = [
  { id: 'players', label: 'Más jugadores', icon: ArrowDownWideNarrow },
  { id: 'likes', label: 'Más likes', icon: Heart, iconClassName: 'text-rose-600 dark:text-rose-400' },
  { id: 'name', label: 'Nombre (A-Z)', icon: ArrowDownAZ },
  { id: 'capacity', label: 'Mayor capacidad', icon: ArrowUpWideNarrow },
  { id: 'build', label: 'Compilación reciente', icon: ArrowDownWideNarrow }
];

function matchesStatus(server, status) {
  switch (status) {
    case 'active': return server.players > 0;
    case 'available': return server.capacity != null && server.players < server.capacity;
    case 'queue': return server.queueEnabled;
    case 'empty':
    case 'full': return server.status === status;
    default: return true;
  }
}

function toggleFilterSelection(values, id) {
  if (id === 'all') return EMPTY;
  return values.includes(id) ? values.filter(value => value !== id) : [...values, id];
}

function sameSelection(first, second) {
  return first.length === second.length && first.every(value => second.includes(value));
}

function getVersionId(server) {
  return server.version ?? server.build ?? 'unknown';
}

function resolveVersionSelection(values, versionsByBuild) {
  return [...new Set(values.map(value => versionsByBuild.has(value)
    ? versionsByBuild.get(value) ?? value
    : getServerVersion(value) ?? value))];
}

export default function Servidores() {
  const visit = useContext(VisitContext);
  const { snapshot, loading, error, refresh } = usePublicServers({ restoreSnapshot: visit?.get('server-snapshot') });
  useLayoutEffect(() => {
    if (snapshot) visit?.set('server-snapshot', snapshot);
  }, [snapshot, visit]);
  const servers = snapshot?.servers ?? EMPTY;
  const [search, setSearch] = useVisitState('server-search', '');
  const [selectedStatuses, setSelectedStatuses] = useVisitState('server-statuses', EMPTY);
  const [selectedLanguages, setSelectedLanguages] = useVisitState('server-languages', EMPTY);
  const [savedVersions, setSelectedVersions] = useVisitState('server-versions', EMPTY);
  const [sort, setSort] = useVisitState('server-sort', 'players');
  const likeCounts = useServerLikeCounts(servers, sort === 'likes');
  const [visiblePages, setVisiblePages] = useVisitState('server-pages', 1);
  const [draftFilters, setDraftFilters] = useState(null);
  // Una columna menos que el catálogo permite leer los nombres y direcciones.
  const placeholderCount = useGridPlaceholderCount('wide');
  const catalogPageSize = useCatalogPageSize();
  const pageSize = catalogPageSize < 6 ? 10 : catalogPageSize - 2;

  const draftLanguages = draftFilters?.languages ?? EMPTY;
  const languages = useMemo(() => {
    const available = new Set([...servers.map(server => server.language), ...selectedLanguages, ...draftLanguages]);
    return ['all', ...[...available].sort((a, b) => a.localeCompare(b, 'es'))].map(id => ({
      id, label: id === 'all' ? 'Todos los idiomas' : id,
      shortLabel: id === 'all' ? 'Idioma' : id === 'Español (Latinoamérica)' ? 'Español (LATAM)' : undefined,
      icon: Globe2
    }));
  }, [servers, selectedLanguages, draftLanguages]);

  const versionsByBuild = useMemo(() => new Map(servers.filter(server => server.build != null).map(server => [server.build, server.version])), [servers]);
  // A selection made before a build was identified follows its resolved version.
  const selectedVersions = useMemo(() => resolveVersionSelection(savedVersions, versionsByBuild), [savedVersions, versionsByBuild]);
  const pendingVersions = draftFilters?.versions ?? EMPTY;
  const draftVersions = useMemo(() => resolveVersionSelection(pendingVersions, versionsByBuild), [pendingVersions, versionsByBuild]);
  const versions = useMemo(() => {
    const available = new Set([...servers.map(getVersionId), ...selectedVersions, ...draftVersions]);
    const knownVersions = [...available].filter(value => typeof value === 'string' && value !== 'unknown')
      .sort((a, b) => b.localeCompare(a, 'es', { numeric: true }));
    const unknownBuilds = [...available].filter(value => typeof value === 'number').sort((a, b) => b - a);
    return [
      { id: 'all', label: 'Todas las versiones', shortLabel: 'Versión', icon: Gamepad2 },
      ...knownVersions.map(id => ({ id, label: id, icon: Gamepad2 })),
      ...unknownBuilds.map(id => ({ id, label: `Compilación ${id}`, shortLabel: `Comp. ${id}`, icon: Gamepad2 })),
      ...(available.has('unknown') ? [{ id: 'unknown', label: 'Sin versión identificada', shortLabel: 'Sin versión', icon: Gamepad2 }] : [])
    ];
  }, [servers, selectedVersions, draftVersions]);

  const hasActiveFilters = selectedStatuses.length > 0 || selectedLanguages.length > 0 || selectedVersions.length > 0 || sort !== 'players';
  const stats = useMemo(() => [
    { label: 'Servidores públicos', value: servers.length, icon: Server, color: 'text-primary-600 dark:text-primary-300', bg: 'bg-primary-50 dark:bg-primary-500/15' },
    { label: 'Jugadores', value: servers.reduce((total, server) => total + server.players, 0), icon: Users, color: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-50 dark:bg-emerald-500/10' },
    { label: 'Con jugadores', value: servers.filter(server => server.players > 0).length, icon: CircleDot, color: 'text-cyan-600 dark:text-cyan-400', bg: 'bg-cyan-50 dark:bg-cyan-500/10' }
  ], [servers]);

  const filtered = useMemo(() => {
    const terms = search.toLowerCase().trim().split(/\s+/).filter(Boolean);
    const result = servers.filter(server => {
      if (selectedStatuses.length && !selectedStatuses.some(status => matchesStatus(server, status))) return false;
      if (selectedLanguages.length && !selectedLanguages.includes(server.language)) return false;
      if (selectedVersions.length && !selectedVersions.includes(getVersionId(server))) return false;
      const text = [server.name, server.address, server.language, server.version, server.build, server.queueId].join(' ').toLowerCase();
      return terms.every(term => text.includes(term));
    });
    result.sort((a, b) => {
      if (likeCounts) return compareServersByLikes(a, b, likeCounts);
      const nameOrder = a.name.localeCompare(b.name, 'es');
      if (sort === 'capacity') return (b.capacity ?? 0) - (a.capacity ?? 0) || nameOrder;
      if (sort === 'build') return (b.build ?? 0) - (a.build ?? 0) || nameOrder;
      if (sort === 'name') return nameOrder;
      return b.players - a.players || nameOrder;
    });
    return result;
  }, [servers, search, selectedStatuses, selectedLanguages, selectedVersions, sort, likeCounts]);

  const changeFilter = setter => value => {
    setter(value);
    setVisiblePages(1);
  };
  const openFilters = () => setDraftFilters({ statuses: selectedStatuses, languages: selectedLanguages, versions: selectedVersions, sort });
  const closeFilters = () => setDraftFilters(null);
  const applyFilters = () => {
    if (!sameSelection(draftFilters.statuses, selectedStatuses) || !sameSelection(draftFilters.languages, selectedLanguages) ||
      !sameSelection(draftVersions, selectedVersions) || draftFilters.sort !== sort) {
      setSelectedStatuses(draftFilters.statuses);
      setSelectedLanguages(draftFilters.languages);
      setSelectedVersions(draftVersions);
      setSort(draftFilters.sort);
      setVisiblePages(1);
    }
    closeFilters();
  };
  const clearFilters = () => {
    setSearch('');
    setSelectedStatuses(EMPTY);
    setSelectedLanguages(EMPTY);
    setSelectedVersions(EMPTY);
    setSort('players');
    setVisiblePages(1);
  };
  const initialLoading = loading && !snapshot;
  const loadingLikes = sort === 'likes' && filtered.length > 0 && !likeCounts;
  const missingLikes = likeCounts && filtered.some(server => !likeCounts.has(server.id));
  const visible = filtered.slice(0, visiblePages * pageSize);
  const hasMore = filtered.length > visible.length;
  const stale = snapshot && snapshot.fetchedAt - snapshot.updatedAt > 5 * 60_000;

  return (
    <div className="mx-auto flex w-full flex-col gap-4 p-2 md:gap-5 md:p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageHeader title="Servidores" icon={Server} gradientClass="from-primary-500 to-indigo-600" />
        <div className="flex items-center gap-2 sm:gap-3">
          {snapshot && <span className="hidden text-xs text-gray-500 dark:text-gray-400 sm:inline">{stale ? 'Últimos datos' : 'Actualizado'} {timeFormat.format(snapshot.updatedAt)}</span>}
          <button type="button" onClick={refresh} disabled={loading} aria-label="Actualizar servidores" aria-busy={loading}
            className="flex h-10 items-center gap-2 rounded-xl border border-gray-300 bg-white px-3 text-sm font-semibold text-gray-700 transition-colors hover:border-primary-400 hover:text-primary-600 disabled:cursor-wait dark:border-transparent dark:bg-[#1D1F23] dark:text-gray-200 dark:hover:text-primary-300">
            {loading ? <InlinePlaceholder size={16} /> : <RefreshCw size={16} aria-hidden="true" />}
            Actualizar
          </button>
        </div>
      </div>

      <dl className="grid grid-cols-3 gap-2 md:gap-3" aria-busy={initialLoading}>
        {stats.map(({ label, value, icon: Icon, color, bg }) => (
          <div key={label} className="flex min-w-0 flex-col gap-1.5 rounded-xl border border-gray-300 bg-gray-50 p-2.5 dark:border-transparent dark:bg-[#1e1e1e] sm:flex-row sm:items-center sm:gap-3 sm:p-3">
            <span className={clsx('grid h-8 w-8 shrink-0 place-items-center rounded-lg sm:h-10 sm:w-10', color, bg)}>{createElement(Icon, { size: 18, 'aria-hidden': true })}</span>
            <div className="min-w-0">
              <dt className="text-[10px] font-medium leading-tight text-gray-500 dark:text-gray-400 sm:text-xs">{label}</dt>
              <dd className="mt-0.5 min-h-6 text-lg font-bold leading-none tabular-nums text-gray-900 dark:text-white sm:text-2xl">
                {initialLoading ? <InlinePlaceholder width={36} size={18} /> : snapshot ? numberFormat.format(value) : '—'}
              </dd>
            </div>
          </div>
        ))}
      </dl>

      <div className="grid min-w-0 gap-2 md:grid-cols-4 md:gap-3 lg:grid-cols-[minmax(0,1fr)_repeat(4,minmax(0,11rem))] xl:grid-cols-[minmax(0,1fr)_repeat(4,minmax(0,12rem))]">
        <div className="flex min-w-0 items-center gap-1 md:col-span-4 lg:col-span-1">
          <div className="relative min-w-0 flex-1">
            <Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden="true" />
            <input type="search" value={search} onChange={event => changeFilter(setSearch)(event.target.value)} placeholder="Buscar servidor, IP o versión" aria-label="Buscar servidores"
              className="search-field h-10 w-full min-w-0 bg-white py-2.5 pl-10 pr-2 text-sm text-gray-700 dark:bg-[#222529] dark:text-gray-200 md:pr-4" />
          </div>
          <MobileFilterButton className="md:hidden" open={draftFilters !== null} onClick={openFilters} active={hasActiveFilters} />
        </div>
        <div className="hidden min-w-0 md:block"><FilterDropdown label="Estado" value={selectedStatuses} options={STATUS_OPTIONS}
          onChange={id => changeFilter(setSelectedStatuses)(previous => toggleFilterSelection(previous, id))} icon={Filter} multipleLabel="estados" /></div>
        <div className="hidden min-w-0 md:block"><FilterDropdown label="Idioma" value={selectedLanguages} options={languages}
          onChange={id => changeFilter(setSelectedLanguages)(previous => toggleFilterSelection(previous, id))} icon={Globe2} multipleLabel="idiomas" /></div>
        <div className="hidden min-w-0 md:block"><FilterDropdown label="Versión" value={selectedVersions} options={versions}
          onChange={id => changeFilter(setSelectedVersions)(previous => toggleFilterSelection(resolveVersionSelection(previous, versionsByBuild), id))} icon={Gamepad2} multipleLabel="versiones" /></div>
        <div className="hidden min-w-0 md:block"><FilterDropdown label="Ordenar por" value={sort} options={SORT_OPTIONS} onChange={changeFilter(setSort)} icon={ArrowDownWideNarrow} /></div>
      </div>

      {error && snapshot && <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-700/40 dark:bg-amber-950/20 dark:text-amber-300">No se pudo actualizar la lista. Se muestran los últimos datos recibidos.</p>}
      {!error && stale && <p role="status" className="text-xs text-amber-700 dark:text-amber-300">La fuente no ha actualizado los servidores recientemente.</p>}

      {missingLikes && <p role="status" className="text-xs text-amber-700 dark:text-amber-300">Faltan algunos contadores de Me gusta. Esos servidores aparecen al final. Pulsa Actualizar para reintentar.</p>}
      {initialLoading || loadingLikes ? (
        <div className={serverGrid} aria-busy="true">{Array.from({ length: placeholderCount }, (_, index) => <ServerCardSkeleton key={index} />)}</div>
      ) : error && !snapshot ? (
        <div role="alert" className="flex min-h-64 flex-col items-center justify-center gap-3 rounded-2xl border border-gray-200 p-6 text-center dark:border-white/10">
          <ServerOff size={40} className="text-gray-400" aria-hidden="true" />
          <h2 className="font-bold text-gray-900 dark:text-white">No se pudieron cargar los servidores</h2>
          <p className="max-w-sm text-sm text-gray-500 dark:text-gray-400">El servicio de partidas públicas no respondió. Intenta actualizar la lista.</p>
          <button type="button" onClick={refresh} className="rounded-xl bg-primary-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-700">Reintentar</button>
        </div>
      ) : filtered.length ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500 dark:text-gray-400" aria-live="polite">
            <span>Mostrando {numberFormat.format(visible.length)} de {numberFormat.format(filtered.length)} servidores</span>
            {snapshot && <span className="sm:hidden">{stale ? 'Últimos datos' : 'Actualizado'} {timeFormat.format(snapshot.updatedAt)}</span>}
          </div>
          <div className={serverGrid}>{visible.map(server => <ServerCard key={server.id} server={server} />)}</div>
          <InfiniteScrollTrigger enabled={hasMore && !draftFilters}
            onLoadMore={() => setVisiblePages(pages => pages + 1)}
            cursor={JSON.stringify([search, selectedStatuses, selectedLanguages, selectedVersions, sort, visible.length, pageSize])} />
        </>
      ) : (
        <div className="flex min-h-64 flex-col items-center justify-center gap-3 rounded-2xl border border-gray-200 p-6 text-center dark:border-white/10">
          <ServerOff size={40} className="text-gray-400" aria-hidden="true" />
          <h2 className="font-bold text-gray-900 dark:text-white">{servers.length ? 'No se encontraron servidores' : 'No hay servidores públicos disponibles'}</h2>
          {servers.length > 0 && <button type="button" onClick={clearFilters} className="text-sm font-semibold text-primary-600 hover:underline dark:text-primary-300">Limpiar filtros</button>}
        </div>
      )}

      <p className="text-center text-xs text-gray-500 dark:text-gray-400">Datos proporcionados por <a href="https://bombsquad-community.web.app/public-servers/" target="_blank" rel="noopener noreferrer" className="font-semibold text-primary-600 hover:underline dark:text-primary-300">BombSquad Community</a>. Actualización automática cada minuto.</p>

      {draftFilters && (
        <MobileFilterSheet onClose={closeFilters} onApply={applyFilters}>
          <fieldset className="min-w-0">
            <legend className="mb-2 text-sm font-semibold">Ordenar por</legend>
            <div className="grid grid-cols-2 gap-2">
              {SORT_OPTIONS.map(option => (
                <FilterOptionButton key={option.id} variant="row" icon={option.icon} iconClassName={option.iconClassName} selected={draftFilters.sort === option.id}
                  onClick={() => setDraftFilters(previous => ({ ...previous, sort: option.id }))}>
                  {option.label}
                </FilterOptionButton>
              ))}
            </div>
          </fieldset>
          <fieldset className="min-w-0">
            <legend className="mb-2 text-sm font-semibold">Estado</legend>
            <div className="flex flex-wrap gap-2">
              {STATUS_OPTIONS.map(option => (
                <FilterOptionButton key={option.id} variant="pill" icon={option.icon} iconClassName={option.iconClassName}
                  selected={option.id === 'all' ? draftFilters.statuses.length === 0 : draftFilters.statuses.includes(option.id)}
                  onClick={() => setDraftFilters(previous => ({ ...previous, statuses: toggleFilterSelection(previous.statuses, option.id) }))}>
                  {option.label}
                </FilterOptionButton>
              ))}
            </div>
          </fieldset>
          <fieldset className="min-w-0">
            <legend className="mb-2 text-sm font-semibold">Idioma</legend>
            <div className="flex flex-wrap gap-2">
              {languages.map(option => (
                <FilterOptionButton key={option.id} variant="pill" icon={option.icon}
                  selected={option.id === 'all' ? draftFilters.languages.length === 0 : draftFilters.languages.includes(option.id)}
                  onClick={() => setDraftFilters(previous => ({ ...previous, languages: toggleFilterSelection(previous.languages, option.id) }))}>
                  {option.label}
                </FilterOptionButton>
              ))}
            </div>
          </fieldset>
          <fieldset className="min-w-0">
            <legend className="mb-2 text-sm font-semibold">Versión de BombSquad</legend>
            <div className="flex flex-wrap gap-2">
              {versions.map(option => (
                <FilterOptionButton key={option.id} variant="pill" icon={option.icon}
                  selected={option.id === 'all' ? draftVersions.length === 0 : draftVersions.includes(option.id)}
                  onClick={() => setDraftFilters(previous => ({ ...previous, versions: toggleFilterSelection(resolveVersionSelection(previous.versions, versionsByBuild), option.id) }))}>
                  {option.label}
                </FilterOptionButton>
              ))}
            </div>
          </fieldset>
        </MobileFilterSheet>
      )}
    </div>
  );
}
