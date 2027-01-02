import MobileFilterButton from './MobileFilterButton';
import MobileFilterSheet from './MobileFilterSheet';
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Search, Sparkles, ChevronDown, Gamepad2 } from 'lucide-react';
import { clsx } from 'clsx';
import { useCatalogLayout } from '../hooks/useCatalogPageSize';
import { useCatalogPages } from '../hooks/useCatalogPages';
import { getTotalDownloads } from '../utils/downloadCount';
import { useVisitState } from '../hooks/useVisitState';
import { PAGE_SIZE, getCatalogVersionOptions } from '../services/catalog';
import { CardGridSkeleton, CardSkeletonItems } from './CardSkeleton';
import InfiniteScrollTrigger from './InfiniteScrollTrigger';
import { catalogCardGrid, collectionFilterGrid, collectionModGrid } from './cardLayout';
import PageHeader from './PageHeader';
import FilterOptionButton, { FilterLeadingIcon } from './FilterOptionButton';
import FilterDropdown from './FilterDropdown';
import { getSortFilterIcon, getTypeFilterProps } from '../config/filterIcons';
import { getModGameVersions, PRESET_GAME_VERSIONS, sortModGameVersions, UNSPECIFIED_GAME_VERSION } from '../config/modGameVersions';

const capitalizeText = (str) => {
  if (!str) return '';
  const stringValue = str.toString();
  return stringValue.charAt(0).toUpperCase() + stringValue.slice(1).toLowerCase();
};

const SORT_OPTIONS = [
  { val: 'mas_descargas', label: 'Más Descargas' },
  { val: 'mas_vistas', label: 'Más Vistas' },
  { val: 'az', label: 'Nombre (A-Z)' },
  { val: 'za', label: 'Nombre (Z-A)' },
  { val: 'recientes', label: 'Más Recientes' },
  { val: 'antiguos', label: 'Más Antiguos' }
];

const MOBILE_SORT_OPTIONS = [
  { val: 'recientes', label: 'Más recientes' },
  { val: 'antiguos', label: 'Más antiguos' },
  { val: 'az', label: 'Nombre (A-Z)' },
  { val: 'za', label: 'Nombre (Z-A)' },
  { val: 'mas_vistas', label: 'Más vistas' },
  { val: 'mas_descargas', label: 'Más descargas' }
];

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
  enableVersionFilter = false,
  typeKey = 'tipo',
  customTypes = null,
  typeFilterLabel = 'Tipos de Contenido',
  allTypesLabel = 'Todos los tipos',
  layout = 'grid',
  customSortOptions = null,
  searchPlaceholder = null,
  showHeader = true,
  embedded = false,
  hideHeaderTitleOnMobile = false,
  headerClassName = 'shrink-0',
  headerTrailing = null,
  mobileFilterContent = null,
  emptyMessage = 'No se encontraron resultados',
  catalogMode,
  catalogType,
  catalogQuery,
  catalogCount,
  mobilePageSize,
  initialSort = 'recientes',
  loading = false
}) => {
  const isCollection = layout === 'collection';
  const isGrid = layout === 'grid' || isCollection;
  const { pageSize: gridPageSize, placeholderCount: gridLimit } = useCatalogLayout(mobilePageSize, isCollection ? 'collection' : 'catalog');
  const pageSize = isGrid ? gridPageSize : PAGE_SIZE;
  // 1. ESTADO INTERNO
  const [localSearch, setLocalSearch] = useVisitState(`list-${catalogMode || title}-search`, initialSearchValue);
  const busqueda = searchValue ?? localSearch;
  const [orden, setOrden] = useVisitState(`list-${catalogMode || title}-order`, initialSort);
  const [visiblePages, setVisiblePages] = useVisitState(`list-${catalogMode || title}-visiblePages`, 1);
  const visibleCount = visiblePages * pageSize;
  const [selectedTypes, setSelectedTypes] = useVisitState(`list-${catalogMode || title}-types`, []);
  const [selectedVersions, setSelectedVersions] = useVisitState(`list-${catalogMode || title}-versions`, []);
  const [availableVersions, setAvailableVersions] = useState(PRESET_GAME_VERSIONS);
  const [isTypeDropdownOpen, setIsTypeDropdownOpen] = useState(false);
  const [isOrdenDropdownOpen, setIsOrdenDropdownOpen] = useState(false);
  const [isFiltersModalOpen, setIsFiltersModalOpen] = useState(false);

  // Estados temporales para el modal en móvil
  const [tempOrden, setTempOrden] = useState(initialSort);
  const [tempSelectedTypes, setTempSelectedTypes] = useState([]);
  const [tempSelectedVersions, setTempSelectedVersions] = useState([]);

  useEffect(() => {
    if (!enableVersionFilter || !catalogMode) return;
    let active = true;
    getCatalogVersionOptions().then(versions => {
      if (active) setAvailableVersions(versions);
    }).catch(() => {
      if (active) setAvailableVersions([...PRESET_GAME_VERSIONS, UNSPECIFIED_GAME_VERSION]);
    });
    return () => { active = false; };
  }, [enableVersionFilter, catalogMode]);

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
    versions: enableVersionFilter ? selectedVersions : [],
    sort: orden
  } : null, [loading, catalogMode, catalogQuery, catalogType, search, selectedTypes, enableVersionFilter, selectedVersions, orden]);
  const page = useCatalogPages(options, `pages-${catalogMode}`, pageSize);

  const typeDropdownRef = useRef(null);
  const ordenDropdownRef = useRef(null);
  const hasActiveFilters = selectedTypes.length > 0 || (enableVersionFilter && selectedVersions.length > 0) || orden !== initialSort;
  const sortOptions = customSortOptions || SORT_OPTIONS;
  const sortLabel = sortOptions.find(option => option.val === orden)?.label || orden;
  const typeLabel = selectedTypes.length === 0 ? allTypesLabel
    : selectedTypes.length === 1 ? capitalizeText(selectedTypes[0]) : `${selectedTypes.length} tipos`;
  const versionOptions = useMemo(() => {
    const versions = !enableVersionFilter ? [] : catalogMode ? availableVersions : items.flatMap(item => getModGameVersions(item.descargas));
    return [
      { id: 'all', label: 'Todas las versiones', shortLabel: 'Versión', icon: Gamepad2 },
      ...sortModGameVersions([...versions, ...selectedVersions]).map(version => ({ id: version, label: version, icon: Gamepad2 }))
    ];
  }, [availableVersions, selectedVersions, enableVersionFilter, catalogMode, items]);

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
    setTempSelectedVersions(selectedVersions);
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

    if (enableVersionFilter && selectedVersions.length > 0) {
      resultado = resultado.filter(item => getModGameVersions(item.descargas).some(version => selectedVersions.includes(version)));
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
  }, [items, busqueda, orden, searchKey, searchMatchMode, sortKey, dateKey, enableTypeFilter, selectedTypes, typeKey, enableVersionFilter, selectedVersions]);

  const visibleItems = catalogQuery === '' ? [] : catalogMode ? page.items : itemsFiltrados.slice(0, visibleCount);
  const remaining = catalogMode ? page.total - page.nextOffset : itemsFiltrados.length - visibleCount;

  const filterKey = JSON.stringify([busqueda, orden, selectedTypes, enableVersionFilter ? selectedVersions : []]);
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

  const toggleVersion = (values, version) => version === 'all' ? []
    : values.includes(version) ? values.filter(value => value !== version) : [...values, version];


  const itemsClassName = {
    collection: collectionModGrid,
    vertical: 'flex flex-col gap-4 pb-4',
    'forum-columns': 'grid grid-cols-1 gap-4 pb-4 md:grid-cols-2 lg:grid-cols-3'
  }[layout] || clsx(catalogCardGrid, !embedded && 'pb-6');
  const waitingForPage = loading || (options && page.loading && !page.items.length);
  const loadingMore = Boolean(options && page.loading && page.items.length && remaining > 0);
  const unfilteredCount = !selectedTypes.length && (!enableVersionFilter || !selectedVersions.length) && catalogCount != null ? catalogCount : null;
  const skeletonLimit = isGrid ? gridLimit : pageSize;
  const knownCount = page.placeholderCount ?? unfilteredCount;
  const placeholderCount = Math.min(skeletonLimit, knownCount ?? skeletonLimit);

  const handleLoadMore = () => {
    if (catalogMode) page.loadMore();
    else setVisiblePages(prev => prev + 1);
  };

  return (
    <div className={clsx('flex flex-col', !embedded && 'p-2 md:p-4 animate-fade-in-up')} style={embedded ? undefined : { animationDuration: '200ms' }}>
      <div className={clsx('flex min-w-0 flex-row flex-nowrap items-center gap-1 md:gap-3', embedded ? 'mb-3' : 'mb-4 md:mb-6')}>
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
        <div className={clsx('flex min-w-0 flex-1 basis-0 flex-row flex-nowrap items-center gap-1 md:gap-2',
          enableVersionFilter && (isCollection ? collectionFilterGrid : 'md:grid md:grid-cols-3 lg:flex'))}>
          {/* Búsqueda */}
          <div className={clsx('relative min-w-0 flex-[2_1_0%]', enableVersionFilter && 'md:col-span-3', isCollection && '2xl:flex-[1.5_1_0%]')}>
          <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input 
            type="text" 
            placeholder={searchPlaceholder || `Buscar por ${searchKey}...`} 
            value={busqueda} 
            onChange={(e) => (onSearchChange ?? setLocalSearch)(e.target.value)}
            className="search-field h-10 w-full min-w-0 bg-white py-2.5 pl-10 pr-2 text-sm text-gray-700 dark:bg-[#222529] dark:text-gray-200 md:pr-4"
          />
          </div>

          {/* Botón para abrir modal de filtros en móvil */}
          <MobileFilterButton className="md:hidden" open={isFiltersModalOpen} onClick={handleOpenFiltersModal} active={hasActiveFilters} />

          {/* Filtro de tipos (Desktop) */}
          {enableTypeFilter && availableTypes.length > 0 && (
          <div className="hidden md:block relative min-w-0 flex-1 basis-0" ref={typeDropdownRef}>
            <div className="relative min-w-0 w-full">
              <FilterLeadingIcon {...getTypeFilterProps(selectedTypes.length === 1 ? selectedTypes[0] : null, typeKey)} />
              <button
                type="button"
                aria-expanded={isTypeDropdownOpen}
                aria-label={typeFilterLabel + ': ' + typeLabel}
                onClick={() => { setIsTypeDropdownOpen(!isTypeDropdownOpen); setIsOrdenDropdownOpen(false); }}
                className="w-full pl-10 pr-10 py-2.5 h-10 rounded-xl bg-white dark:bg-[#222529] border border-gray-300 dark:border-transparent text-gray-700 dark:text-gray-200 focus:ring-1 focus:ring-primary-500 focus:border-primary-500 outline-none appearance-none cursor-pointer transition-all text-sm font-medium text-left"
              >
                <span className="truncate block">{typeLabel}</span>
              </button>
              <ChevronDown size={16} className={clsx("absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none transition-transform duration-200", isTypeDropdownOpen && "rotate-180")} />
            </div>

            {isTypeDropdownOpen && (
              <div className="absolute left-0 top-full z-50 mt-2 w-full min-w-[11rem] rounded-xl border border-gray-200 bg-white p-1 shadow-lg dark:border-transparent dark:bg-[#1D1F23]">
                <div className="flex flex-col gap-0.5">
                  <FilterOptionButton
                    {...getTypeFilterProps(null, typeKey)}
                    selected={selectedTypes.length === 0}
                    onClick={() => { clearTypes(); setIsTypeDropdownOpen(false); }}
                  >
                    {allTypesLabel}
                  </FilterOptionButton>
                  {availableTypes.map((type) => (
                    <FilterOptionButton
                      key={type}
                      {...getTypeFilterProps(type, typeKey)}
                      selected={selectedTypes.includes(type)}
                      onClick={() => toggleType(type)}
                    >
                      {capitalizeText(type)}
                    </FilterOptionButton>
                  ))}
                </div>
              </div>
              )}
          </div>
        )}

          {enableVersionFilter && (
            <div className="hidden min-w-0 flex-1 basis-0 md:block">
              <FilterDropdown label="Versión" value={selectedVersions} options={versionOptions} icon={Gamepad2} multipleLabel="versiones"
                onChange={version => setSelectedVersions(previous => toggleVersion(previous, version))} />
            </div>
          )}

          {/* Ordenamiento (Desktop) */}
          <div className="hidden md:flex min-w-0 flex-1 basis-0 items-center gap-2" ref={ordenDropdownRef}>
          <div className="relative min-w-0 w-full">
            <FilterLeadingIcon icon={getSortFilterIcon(orden)} />
            <button type="button" aria-expanded={isOrdenDropdownOpen} aria-label={'Ordenar por: ' + sortLabel} onClick={() => { setIsOrdenDropdownOpen(!isOrdenDropdownOpen); setIsTypeDropdownOpen(false); }} className="w-full pl-10 pr-10 py-2.5 h-10 rounded-xl bg-white dark:bg-[#222529] border border-gray-300 dark:border-transparent text-gray-700 dark:text-gray-200 focus:ring-1 focus:ring-primary-500 focus:border-primary-500 outline-none appearance-none cursor-pointer transition-all text-sm font-medium text-left">
              <span className="truncate block">{sortLabel}</span>
            </button>
            <ChevronDown size={16} className={clsx("absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none transition-transform duration-200", isOrdenDropdownOpen && "rotate-180")} />

            {isOrdenDropdownOpen && (
              <div className="absolute right-0 top-full z-50 mt-2 w-full min-w-[11rem] rounded-xl border border-gray-200 bg-white p-1 shadow-lg dark:border-transparent dark:bg-[#1D1F23]">
                <div className="flex flex-col gap-0.5">
                  {sortOptions.map((opt) => (
                    <FilterOptionButton key={opt.val} icon={getSortFilterIcon(opt.val)} selected={orden === opt.val}
                      onClick={() => { setOrden(opt.val); setIsOrdenDropdownOpen(false); }}>
                      {opt.label}
                    </FilterOptionButton>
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
          <div className={itemsClassName} aria-busy={loadingMore}>
            {visibleItems.map((item, index) =>
               React.cloneElement(renderItem(item, index), { key: item.id || item._id })
            )}
            {loadingMore && (
              <CardSkeletonItems users={catalogMode === 'users'} count={Math.min(skeletonLimit, remaining)} />
            )}
          </div>
          <span className="sr-only" role="status">{loadingMore ? 'Cargando más contenido' : ''}</span>
          <InfiniteScrollTrigger
            enabled={remaining > 0 && !loading && !loadingMore && !page.error && !isFiltersModalOpen}
            onLoadMore={handleLoadMore} cursor={`${filterKey}:${catalogQuery ?? ''}:${catalogMode ? page.nextOffset : visibleCount}:${pageSize}`} />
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
          if (enableVersionFilter) setSelectedVersions(tempSelectedVersions);
          setIsFiltersModalOpen(false);
        }}>
          {mobileFilterContent}

          <fieldset className="min-w-0">
            <legend className="mb-2 text-sm font-semibold">Ordenar por</legend>
            <div className="grid grid-cols-2 gap-2">
              {(customSortOptions || MOBILE_SORT_OPTIONS).map(opt => (
                <FilterOptionButton key={opt.val} variant="row" icon={getSortFilterIcon(opt.val)}
                  selected={tempOrden === opt.val} onClick={() => setTempOrden(opt.val)}>
                  {opt.label}
                </FilterOptionButton>
              ))}
            </div>
          </fieldset>

          {enableTypeFilter && availableTypes.length > 0 && (
            <fieldset className="min-w-0">
              <legend className="mb-2 text-sm font-semibold">{typeFilterLabel}</legend>
              <div className="flex flex-wrap gap-2">
                {[null, ...availableTypes].map((type) => {
                  const all = type === null;
                  const selected = all ? tempSelectedTypes.length === 0 : tempSelectedTypes.includes(type);
                  return (
                    <FilterOptionButton key={type ?? ''} variant="pill" {...getTypeFilterProps(type, typeKey)} selected={selected}
                      onClick={() => setTempSelectedTypes(prev => {
                        if (all) return [];
                        return prev.includes(type) ? prev.filter(t => t !== type) : [...prev, type];
                      })}
                    >
                      {all ? allTypesLabel : capitalizeText(type)}
                    </FilterOptionButton>
                  );
                })}
              </div>
            </fieldset>
          )}
          {enableVersionFilter && (
            <fieldset className="min-w-0">
              <legend className="mb-2 text-sm font-semibold">Versión de BombSquad</legend>
              <div className="flex flex-wrap gap-2">
                {versionOptions.map(option => (
                  <FilterOptionButton key={option.id} variant="pill" icon={option.icon}
                    selected={option.id === 'all' ? tempSelectedVersions.length === 0 : tempSelectedVersions.includes(option.id)}
                    onClick={() => setTempSelectedVersions(previous => toggleVersion(previous, option.id))}>
                    {option.label}
                  </FilterOptionButton>
                ))}
              </div>
            </fieldset>
          )}
        </MobileFilterSheet>
      )}
    </div>
  );
};

export default DataContainer;
