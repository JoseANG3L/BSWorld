import MobileFilterButton from './MobileFilterButton';
import MobileFilterSheet from './MobileFilterSheet';
import React, { useState, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { Search, Filter, ArrowUpDown, Sparkles, ChevronDown, Check } from 'lucide-react';
import { clsx } from 'clsx';
import { useCatalogPageSize } from '../hooks/useCatalogPageSize';
import { useCatalogPages } from '../hooks/useCatalogPages';
import { getTotalDownloads } from '../utils/downloadCount';
import { useVisitState } from '../hooks/useVisitState';
import { PAGE_SIZE } from '../services/catalog';
import { CardGridSkeleton, CardSkeletonItems } from './CardSkeleton';
import { InlinePlaceholder } from './Placeholder';
import { catalogCardGrid } from './cardLayout';
import PageHeader from './PageHeader';

const capitalizeText = (str) => {
  if (!str) return '';
  const stringValue = str.toString();
  return stringValue.charAt(0).toUpperCase() + stringValue.slice(1).toLowerCase();
};


const DataContainer = ({
  title,
  icon: Icon = Sparkles,
  gradientClass = "from-pink-500 to-purple-500",
  items = [],
  searchKey = 'nombre',
  initialSearchValue = '',
  searchValue,
  onSearchChange,
  searchMatchMode = 'contains',
  sortKey = searchKey,
  dateKey = 'fecha',
  renderItem,
  enableTypeFilter = false,
  typeKey = 'tipo',
  customTypes = null,
  typeFilterLabel = 'Tipos de Contenido',
  allTypesLabel = 'Todos los tipos',
  layout = 'grid',
  customSortOptions = null,
  searchPlaceholder = null,
  showHeader = true,
  compactPagination = false,
  hideHeaderTitleOnMobile = false,
  headerClassName = 'shrink-0',
  headerTrailing = null,
  mobileFilterContent = null,
  emptyMessage = 'No se encontraron resultados',
  catalogMode,
  catalogType,
  catalogQuery,
  catalogCount,
  initialSort = 'recientes',
  loading = false
}) => {
  const gridPageSize = useCatalogPageSize();
  const pageSize = layout === 'grid' ? gridPageSize : PAGE_SIZE;
  // 1. ESTADO INTERNO
  const [localSearch, setLocalSearch] = useVisitState(`list-${catalogMode || title}-search`, initialSearchValue);
  const busqueda = searchValue ?? localSearch;
  const [orden, setOrden] = useVisitState(`list-${catalogMode || title}-order`, initialSort);
  const [visiblePages, setVisiblePages] = useVisitState(`list-${catalogMode || title}-visiblePages`, 1);
  const visibleCount = visiblePages * pageSize;
  const [selectedTypes, setSelectedTypes] = useVisitState(`list-${catalogMode || title}-types`, []);
  const [isTypeDropdownOpen, setIsTypeDropdownOpen] = useState(false);
  const [isOrdenDropdownOpen, setIsOrdenDropdownOpen] = useState(false);
  const [isFiltersModalOpen, setIsFiltersModalOpen] = useState(false);

  // Estados temporales para el modal en móvil
  const [tempOrden, setTempOrden] = useState(initialSort);
  const [tempSelectedTypes, setTempSelectedTypes] = useState([]);

  const [search, setSearch] = useState(busqueda.trim());
  useEffect(() => {
    if (!catalogMode || catalogQuery !== undefined) return;
    const timer = setTimeout(() => setSearch(busqueda.trim()), 200);
    return () => clearTimeout(timer);
  }, [busqueda, catalogMode, catalogQuery]);

  const options = useMemo(() => !loading && catalogMode && catalogQuery !== '' ? {
    users: catalogMode === 'users',
    search: catalogQuery ?? '',
    title: catalogQuery === undefined ? search : '',
    types: catalogType ? [catalogType] : selectedTypes,
    sort: orden
  } : null, [loading, catalogMode, catalogQuery, catalogType, search, selectedTypes, orden]);
  const page = useCatalogPages(options, `pages-${catalogMode}`, pageSize);

  const typeDropdownRef = useRef(null);
  const ordenDropdownRef = useRef(null);
  const gridRef = useRef(null);
  const paginationRef = useRef(null);
  const pendingScroll = useRef(null);
  const hasActiveFilters = selectedTypes.length > 0 || orden !== initialSort;

  // Si hay customTypes usa esos, si no, los extrae de los items
  const availableTypes = useMemo(() => {
    if (customTypes && Array.isArray(customTypes)) {
      return customTypes;
    }
    const types = [...new Set(items.map(item => item[typeKey]))];
    return types.filter(Boolean);
  }, [items, typeKey, customTypes]);

  // Cierre de menús al dar clic afuera
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (typeDropdownRef.current && !typeDropdownRef.current.contains(event.target)) {
        setIsTypeDropdownOpen(false);
      }
      if (ordenDropdownRef.current && !ordenDropdownRef.current.contains(event.target)) {
        setIsOrdenDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Bloqueo de scroll cuando el modal de filtros está abierto

  // Abrir modal e inicializar estados temporales
  const handleOpenFiltersModal = () => {
    setTempOrden(orden);
    setTempSelectedTypes(selectedTypes);
    setIsFiltersModalOpen(true);
  };

  // 2. LÓGICA DE FILTRADO
  const itemsFiltrados = useMemo(() => {
    let resultado = items.filter(item => {
      const valor = String(item[searchKey] || '').toLowerCase();
      const consulta = busqueda.toLowerCase().trim();
      if (!consulta) return true;
      if (searchMatchMode === 'any-term') {
        return consulta.split(/\s+/).some((term) => valor.includes(term));
      }
      return valor.includes(consulta);
    });

    if (enableTypeFilter && selectedTypes.length > 0) {
      const typesInLowerCase = selectedTypes.map(t => t.toString().toLowerCase());
      
      resultado = resultado.filter(item => {
        const itemType = item[typeKey]?.toString().toLowerCase();
        return itemType && typesInLowerCase.includes(itemType);
      });
    }

    resultado.sort((a, b) => {
      if (orden === 'recientes') return new Date(b[dateKey]) - new Date(a[dateKey]);
      if (orden === 'antiguos') return new Date(a[dateKey]) - new Date(b[dateKey]);
      if (orden === 'az') return String(a[sortKey] || '').localeCompare(String(b[sortKey] || ''));
      if (orden === 'za') return String(b[sortKey] || '').localeCompare(String(a[sortKey] || ''));
      if (orden === 'mas_vistas') return (b.vistas || 0) - (a.vistas || 0);
      if (orden === 'mas_likes') return (b.likes_count || 0) - (a.likes_count || 0);
      if (orden === 'mas_descargas') {
        return getTotalDownloads(b.descargas) - getTotalDownloads(a.descargas);
      }
      return 0;
    });

    return resultado;
  }, [items, busqueda, orden, searchKey, searchMatchMode, sortKey, dateKey, enableTypeFilter, selectedTypes, typeKey]);

  const visibleItems = catalogQuery === '' ? [] : catalogMode ? page.items : itemsFiltrados.slice(0, visibleCount);
  const remaining = catalogMode ? page.total - page.nextOffset : itemsFiltrados.length - visibleCount;

  const filterKey = JSON.stringify([busqueda, orden, selectedTypes]);
  const lastFilters = useRef(filterKey);
  useEffect(() => {
    if (lastFilters.current !== filterKey) setVisiblePages(1);
    lastFilters.current = filterKey;
  }, [filterKey, setVisiblePages]);

  const toggleType = (type) => {
    setSelectedTypes(prev => 
      prev.includes(type) ? prev.filter(t => t !== type) : [...prev, type]
    );
  };

  const clearTypes = () => setSelectedTypes([]);


  const itemsClassName = {
    vertical: 'flex flex-col gap-4 pb-4',
    'forum-columns': 'grid grid-cols-1 gap-4 pb-4 md:grid-cols-2 lg:grid-cols-3'
  }[layout] || clsx(catalogCardGrid, 'pb-6');
  const waitingForPage = loading || (options && page.loading && !page.items.length);
  const loadingMore = Boolean(options && page.loading && page.items.length && remaining > 0);
  const unfilteredCount = !selectedTypes.length && catalogCount != null ? Math.min(catalogCount, pageSize) : null;
  const placeholderCount = page.placeholderCount ?? unfilteredCount;

  const handleLoadMore = () => {
    pendingScroll.current = { index: visibleItems.length, options, filterKey, pageSize };
    if (catalogMode) page.loadMore();
    else setVisiblePages(prev => prev + 1);
  };

  useLayoutEffect(() => {
    const target = pendingScroll.current;
    if (!target) return;
    if (target.options !== options || target.filterKey !== filterKey || target.pageSize !== pageSize || page.error) {
      pendingScroll.current = null;
      return;
    }
    const firstNewCard = gridRef.current?.children[target.index];
    if (!firstNewCard) {
      if (!page.loading) pendingScroll.current = null;
      return;
    }

    pendingScroll.current = null;
    const headerHeight = document.querySelector('header')?.getBoundingClientRect().height ?? 0;
    const top = window.scrollY + firstNewCard.getBoundingClientRect().top - headerHeight - 12;
    const pagination = paginationRef.current;
    // La última página retira el botón. Limita el destino al alto que quedará al terminar.
    const disappearingSpace = loadingMore && remaining <= pageSize && pagination
      ? pagination.getBoundingClientRect().height + parseFloat(getComputedStyle(pagination).marginTop)
      : 0;
    const viewport = document.scrollingElement;
    const maxTop = viewport.scrollHeight - viewport.clientHeight - disappearingSpace;
    const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
    window.scrollTo({ top: Math.max(0, Math.min(top, maxTop)), behavior });
  }, [filterKey, loadingMore, options, page.error, page.loading, pageSize, remaining, visibleItems.length]);

  return (
    <div className="flex flex-col p-2 md:p-4 animate-fade-in-up" style={{ animationDuration: '200ms' }}>
      <div className="mb-4 flex min-w-0 flex-row flex-nowrap items-center gap-1 md:mb-6 md:gap-3">
        {showHeader && (
          <PageHeader
            title={title}
            icon={Icon}
            gradientClass={gradientClass}
            hideTitleOnMobile={hideHeaderTitleOnMobile}
            className={headerClassName}
          />
        )}
        {/* BARRA DE FILTROS */}
        <div className="flex min-w-0 flex-1 basis-0 flex-row flex-nowrap items-center gap-1 md:gap-3">
          {/* Búsqueda */}
          <div className="relative min-w-0 flex-[2_1_0%]">
          <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input 
            type="text" 
            placeholder={searchPlaceholder || `Buscar por ${searchKey}...`} 
            value={busqueda} 
            onChange={(e) => (onSearchChange ?? setLocalSearch)(e.target.value)}
            className="search-field h-10 w-full min-w-0 bg-white py-2.5 pl-10 pr-2 text-sm text-gray-700 dark:bg-[#1D1F23] dark:text-gray-200 md:pr-4"
          />
          </div>

          {/* Botón para abrir modal de filtros en móvil */}
          <MobileFilterButton className="md:hidden" open={isFiltersModalOpen} onClick={handleOpenFiltersModal} active={hasActiveFilters} />

          {/* Filtro de tipos (Desktop) */}
          {enableTypeFilter && availableTypes.length > 0 && (
          <div className="hidden md:block relative min-w-0 flex-1 basis-0" ref={typeDropdownRef}>
            <div className="relative min-w-0 w-full">
              <Filter size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <button
                type="button"
                onClick={() => { setIsTypeDropdownOpen(!isTypeDropdownOpen); setIsOrdenDropdownOpen(false); }}
                className="w-full pl-10 pr-10 py-2.5 h-10 rounded-xl bg-white dark:bg-[#1D1F23] border border-gray-300 dark:border-transparent text-gray-700 dark:text-gray-200 focus:ring-1 focus:ring-primary-500 focus:border-primary-500 outline-none appearance-none cursor-pointer transition-all text-sm font-medium text-left"
              >
                <span className="truncate block">
                  {selectedTypes.length === 0
                    ? allTypesLabel
                    : selectedTypes.length === 1 
                      ? capitalizeText(selectedTypes[0]) 
                      : `${selectedTypes.length} tipos`}
                </span>
              </button>
              <ChevronDown size={16} className={clsx("absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none transition-transform duration-200", isTypeDropdownOpen && "rotate-180")} />
            </div>

            {isTypeDropdownOpen && (
              <div className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-[#1D1F23] border border-gray-300 dark:border-0 rounded-xl shadow-lg z-50 p-1">
                <div className="flex flex-col gap-0.5">
                  <button
                    type="button"
                    onClick={() => { clearTypes(); setIsTypeDropdownOpen(false); }}
                    className={clsx("flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors text-left", selectedTypes.length === 0 ? "text-gray-900 dark:text-white bg-gray-200 dark:bg-gray-700" : "text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700")}
                  >
                    <div className={clsx("w-4 h-4 rounded border flex items-center justify-center transition-colors flex-shrink-0", selectedTypes.length === 0 ? "bg-primary-500 border-primary-500" : "border-gray-300 dark:border-gray-600")}>
                      {selectedTypes.length === 0 && <Check size={12} className="text-white" />}
                    </div>
                    <span>{allTypesLabel}</span>
                  </button>
                  {availableTypes.map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => toggleType(type)}
                      className={clsx("flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors text-left", selectedTypes.includes(type) ? "text-gray-900 dark:text-white bg-gray-200 dark:bg-gray-700" : "text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700")}
                    >
                      <div className={clsx("w-4 h-4 rounded border flex items-center justify-center transition-colors flex-shrink-0", selectedTypes.includes(type) ? "bg-primary-500 border-primary-500" : "border-gray-300 dark:border-gray-600")}>
                        {selectedTypes.includes(type) && <Check size={12} className="text-white" />}
                      </div>
                      <span className="text-ellipsis overflow-hidden shrink">{capitalizeText(type)}</span>
                    </button>
                  ))}
                </div>
              </div>
              )}
          </div>
        )}

          {/* Ordenamiento (Desktop) */}
          <div className="hidden md:flex min-w-0 flex-1 basis-0 items-center gap-2" ref={ordenDropdownRef}>
          <div className="relative min-w-0 w-full">
            <ArrowUpDown size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <button type="button" onClick={() => { setIsOrdenDropdownOpen(!isOrdenDropdownOpen); setIsTypeDropdownOpen(false); }} className="w-full pl-10 pr-10 py-2.5 h-10 rounded-xl bg-white dark:bg-[#1D1F23] border border-gray-300 dark:border-transparent text-gray-700 dark:text-gray-200 focus:ring-1 focus:ring-primary-500 focus:border-primary-500 outline-none appearance-none cursor-pointer transition-all text-sm font-medium text-left">
              <span className="truncate block">
                {orden === 'mas_descargas' ? 'Más Descargas' : orden === 'mas_vistas' ? 'Más Vistas' : orden === 'az' ? 'Nombre (A-Z)' : orden === 'za' ? 'Nombre (Z-A)' : orden === 'recientes' ? 'Más Recientes' : orden === 'antiguos' ? 'Más Antiguos' : orden}
              </span>
            </button>
            <ChevronDown size={16} className={clsx("absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none transition-transform duration-200", isOrdenDropdownOpen && "rotate-180")} />

            {isOrdenDropdownOpen && (
              <div className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-[#1D1F23] border border-gray-300 dark:border-0 rounded-xl shadow-lg z-50 p-1">
                <div className="flex flex-col gap-0.5">
                  {(customSortOptions || [
                    { val: 'mas_descargas', label: 'Más Descargas' }, 
                    { val: 'mas_vistas', label: 'Más Vistas' }, 
                    { val: 'az', label: 'Nombre (A-Z)' }, 
                    { val: 'za', label: 'Nombre (Z-A)' }, 
                    { val: 'recientes', label: 'Más Recientes' }, 
                    { val: 'antiguos', label: 'Más Antiguos' }
                  ]).map((opt) => (
                    <button key={opt.val} type="button" onClick={() => { setOrden(opt.val); setIsOrdenDropdownOpen(false); }} className={clsx("w-full text-left px-3 py-2 rounded-lg text-sm font-medium transition-colors", orden === opt.val ? "text-gray-800 dark:text-white bg-gray-200 dark:bg-gray-700 font-semibold" : "text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700")}>{opt.label}</button>
                  ))}
                </div>
              </div>
            )}
            </div>
          </div>
            {showHeader && headerTrailing}
          </div>
      </div>

      {/* RESULTADOS */}
      {waitingForPage && placeholderCount !== 0 ? (
        <CardGridSkeleton className={itemsClassName} users={catalogMode === 'users'} count={placeholderCount} />
      ) : visibleItems.length > 0 ? (
        <>
          {/* Contenido Cards */}
          <div ref={gridRef} className={itemsClassName} aria-busy={loadingMore}>
            {visibleItems.map((item, index) =>
               React.cloneElement(renderItem(item, index), { key: item.id || item._id })
            )}
            {loadingMore && (
              <CardSkeletonItems users={catalogMode === 'users'} count={Math.min(pageSize, remaining)} />
            )}
          </div>
          <span className="sr-only" role="status">{loadingMore ? 'Cargando más contenido' : ''}</span>
          {remaining > 0 && !page.error && (
            <div ref={paginationRef} className={clsx("flex justify-center [overflow-anchor:none]", compactPagination ? "pb-5" : "mt-6")}>
              <button
                type="button"
                disabled={loadingMore}
                aria-busy={loadingMore}
                aria-label={loadingMore ? 'Cargando más contenido' : undefined}
                onClick={handleLoadMore}
                className="inline-flex min-h-9 items-center justify-center rounded-lg bg-primary-600 px-5 py-2 text-sm font-semibold text-white shadow-md transition-colors hover:bg-primary-700 focus-visible:outline focus-visible:outline-offset-2 focus-visible:outline-primary-500 disabled:cursor-wait"
              >
                {loadingMore ? <InlinePlaceholder size={14} width={116} /> : 'Ver más contenido'}
              </button>
            </div>
          )}
        </>
      ) : (!options || !page.error) && (
        <div className="flex flex-col items-center justify-center py-20 text-gray-400 dark:text-gray-600">
          <Search size={48} className="mb-4 opacity-20" />
          <p className="text-lg font-medium">{emptyMessage}</p>
          <p className="text-sm">Intenta con otro término de búsqueda o limpiando filtros.</p>
        </div>
      )}

      {options && page.error && (
        <div role="alert" className="py-6 text-center">
          No se pudieron cargar los resultados. <button type="button" onClick={page.loadMore} className="font-semibold underline">Reintentar</button>
        </div>
      )}

      {/* MODAL DE FILTROS EN MÓVIL */}
      {isFiltersModalOpen && (
        <MobileFilterSheet onClose={() => setIsFiltersModalOpen(false)} onApply={() => {
          setOrden(tempOrden);
          setSelectedTypes(tempSelectedTypes);
          setIsFiltersModalOpen(false);
        }}>
          {mobileFilterContent}

          <label className="block">
            <span className="mb-2 block text-sm font-semibold">Ordenar por</span>
            <span className="relative block">
              <ArrowUpDown size={17} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 dark:text-gray-400" />
              <select value={tempOrden} onChange={(event) => setTempOrden(event.target.value)}
                className="h-11 w-full appearance-none rounded-xl border border-gray-200 bg-gray-50 pl-10 pr-9 text-sm font-medium dark:border-transparent dark:bg-[#1D1F23] dark:[color-scheme:dark]">
                {(customSortOptions || [
                  { val: 'recientes', label: 'Más recientes' },
                  { val: 'antiguos', label: 'Más antiguos' },
                  { val: 'az', label: 'Nombre (A-Z)' },
                  { val: 'za', label: 'Nombre (Z-A)' },
                  { val: 'mas_vistas', label: 'Más vistas' },
                  { val: 'mas_descargas', label: 'Más descargas' }
                ]).map((opt) => <option key={opt.val} value={opt.val}>{opt.label}</option>)}
              </select>
              <ChevronDown size={16} aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 dark:text-gray-400" />
            </span>
          </label>

          {enableTypeFilter && availableTypes.length > 0 && (
            <fieldset className="min-w-0">
              <legend className="mb-2 text-sm font-semibold">{typeFilterLabel}</legend>
              <div className="flex flex-wrap gap-2">
                {[null, ...availableTypes].map((type) => {
                  const all = type === null;
                  const selected = all ? tempSelectedTypes.length === 0 : tempSelectedTypes.includes(type);
                  return (
                    <button key={type ?? ''} type="button" aria-pressed={selected}
                      onClick={() => setTempSelectedTypes(prev => {
                        if (all) return [];
                        return prev.includes(type) ? prev.filter(t => t !== type) : [...prev, type];
                      })}
                      className="inline-flex min-h-10 max-w-full items-center gap-2 rounded-full border border-gray-200 px-3 py-1.5 text-left text-sm font-medium text-gray-700 transition-colors focus-visible:outline-primary-500 aria-pressed:border-primary-300 aria-pressed:bg-primary-50 aria-pressed:text-primary-700 dark:border-gray-700 dark:text-gray-300 dark:aria-pressed:border-primary-500/50 dark:aria-pressed:bg-primary-500/15 dark:aria-pressed:text-primary-300">
                      <span aria-hidden="true" className={clsx('grid h-4 w-4 shrink-0 place-items-center rounded border',
                        selected ? 'border-primary-600 bg-primary-600 text-white' : 'border-gray-300 dark:border-gray-600')}>
                        {selected && <Check size={12} strokeWidth={3} />}
                      </span>
                      <span className="min-w-0 break-words">{all ? allTypesLabel : capitalizeText(type)}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>
          )}
        </MobileFilterSheet>
      )}
    </div>
  );
};

export default DataContainer;
