import MobileFilterButton from './MobileFilterButton';
import MobileFilterSheet from './MobileFilterSheet';
import { useOverlayBack } from '../hooks/useOverlayBack';
import { useVisitState } from '../hooks/useVisitState';
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { createPortal } from 'react-dom';
import { Edit3, Trash2, Search, ChevronDown, X, Eye, Heart, MessageCircle, Layers, CheckCircle, XCircle, CheckSquare, Square, Download, Wrench, Map, Gamepad2, Boxes, Package, User, MoreVertical } from 'lucide-react';
import { getCommentCountByContent, getUserPublicProfile, updateContent, deleteContent } from '../services/api';
import { clsx } from 'clsx';
import { PageSkeleton } from './LoadingSkeletons';
import { InlinePlaceholder } from './Placeholder';
import PlaceholderImage from './PlaceholderImage';
import CreatorsInput from './CreatorsInput';
import PageHeader from './PageHeader';
import { formatContentDate } from '../utils/contentDate';
import { getTotalDownloads } from '../utils/downloadCount';
import FilterOptionButton, { FilterLeadingIcon } from './FilterOptionButton';
import { getSortFilterIcon, getTypeFilterProps, getVisibilityFilterProps, getStatusFilterProps } from '../config/filterIcons';

const CATEGORIAS = {
  complemento: { nombre: 'Complemento', icon: Wrench, color: 'text-blue-500', borderColor: 'border-blue-500/80' },
  mapa: { nombre: 'Mapa', icon: Map, color: 'text-emerald-500', borderColor: 'border-emerald-500/80' },
  minijuego: { nombre: 'Minijuego', icon: Gamepad2, color: 'text-amber-500', borderColor: 'border-amber-500/80' },
  modpack: { nombre: 'Modpack', icon: Boxes, color: 'text-red-500', borderColor: 'border-red-500/80' },
  paquete: { nombre: 'Paquete', icon: Package, color: 'text-cyan-500', borderColor: 'border-cyan-500/80' },
  personaje: { nombre: 'Personaje', icon: User, color: 'text-purple-500', borderColor: 'border-purple-500/80' }
};

const TABLE_FILTER_TRIGGER_CLASS = 'w-full min-h-10 rounded-xl border border-gray-300 bg-white py-2 pl-9 pr-9 text-left text-sm font-medium text-gray-700 outline-none transition-colors focus:border-primary-500 focus:ring-1 focus:ring-primary-500 dark:border-transparent dark:bg-[#1D1F23] dark:text-gray-200';
const TABLE_FILTER_MENU_CLASS = 'absolute top-full z-50 mt-2 w-full min-w-[13rem] rounded-xl border border-gray-200 bg-white p-1 shadow-lg dark:border-transparent dark:bg-[#1D1F23]';
const CATEGORY_IDS = Object.keys(CATEGORIAS);
const VISIBILITY_ALIASES = { public: 'publico', private: 'privado', unlisted: 'no-listado' };
const STATUS_ALIASES = { published: 'aceptado', pending: 'revision', en_revision: 'revision', rejected: 'rechazado', draft: 'borrador' };

function normalizeCreators(creators) {
  if (!Array.isArray(creators)) return [];
  return creators.filter(Boolean).map(creator => typeof creator === 'string'
    ? { nombre: creator, uid: null, imagen: null }
    : { nombre: creator.nombre || creator.username, uid: creator.uid || null, imagen: creator.imagen || null })
    .filter(creator => creator.nombre);
}

const ContentTable = ({
  data,
  loading,
  title,
  icon: Icon = Layers,
  gradientClass = "from-blue-500 to-indigo-600",
  headerStats = null,
  columns = {
    image: true,
    title: true,
    category: true,
    creator: true,
    aporte: true,
    visibility: true,
    date: true,
    views: true,
    likes: true,
    comments: true,
    status: true,
    downloads: false,
    actions: true
  },
  actions = {
    view: true,
    edit: true,
    delete: true,
    accept: false,
    reject: false
  },
  onDelete,
  updatingId,
  adminMode = false,
  onBulkUpdate,
  mobileCardLayout = false,
  mobileBulkActionsMenu = false,
  hideHeaderTitleOnMobile = false
}) => {
  const [busqueda, setBusqueda] = useVisitState('busqueda', '');
  const [orden, setOrden] = useVisitState('orden', 'recientes');
  const [selectedTypes, setSelectedTypes] = useVisitState('selectedTypes', []);
  const [selectedVisibilidad, setSelectedVisibilidad] = useVisitState('selectedVisibilidad', []);
  const [selectedStatus, setSelectedStatus] = useVisitState('selectedStatus', []);
  const [isTypeDropdownOpen, setIsTypeDropdownOpen] = useState(false);
  const [isVisibilidadDropdownOpen, setIsVisibilidadDropdownOpen] = useState(false);
  const [isStatusDropdownOpen, setIsStatusDropdownOpen] = useState(false);
  const [isOrdenDropdownOpen, setIsOrdenDropdownOpen] = useState(false);
  const [isFiltersModalOpen, setIsFiltersModalOpen] = useState(false);
  const [commentCounts, setCommentCounts] = useState({});
  const [usernames, setUsernames] = useState({});
  const [hasLoaded, setHasLoaded] = useState(false);

  // Estados para selección múltiple
  const [selectedIds, setSelectedIds] = useState([]);
  const [isMobileBulkMenuOpen, setIsMobileBulkMenuOpen] = useState(false);
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [bulkActionType, setBulkActionType] = useState(null);
  const [bulkValue, setBulkValue] = useState('');
  const [bulkUpdating, setBulkUpdating] = useState(false);

  const [editingItem, setEditingItem] = useState(null);
  const [editingCreators, setEditingCreators] = useState([]);
  const [savingCreators, setSavingCreators] = useState(false);

  // Estados temporales para el modal en móvil
  const [tempOrden, setTempOrden] = useState('recientes');
  const [tempSelectedTypes, setTempSelectedTypes] = useState([]);
  const [tempSelectedVisibilidad, setTempSelectedVisibilidad] = useState([]);
  const [tempSelectedStatus, setTempSelectedStatus] = useState([]);

  const typeDropdownRef = useRef(null);
  const visibilidadDropdownRef = useRef(null);
  const statusDropdownRef = useRef(null);
  const ordenDropdownRef = useRef(null);
  const mobileBulkMenuRef = useRef(null);

  // Obtener tipos disponibles
  const availableTypes = useMemo(() => {
    const types = [...new Set(data.map(item => item.tipo))];
    return types.filter(Boolean);
  }, [data]);

  // Configuración de visibilidad
  const getVisibilityConfig = (visibilidad) => {
    switch (visibilidad) {
      case 'publico':
      case 'public':
        return { label: 'Público', style: 'text-green-600 dark:text-green-400' };
      case 'privado':
      case 'private':
        return { label: 'Privado', style: 'text-red-600 dark:text-red-400' };
      case 'no-listado':
      case 'unlisted':
        return { label: 'No listado', style: 'text-yellow-600 dark:text-yellow-400' };
      default:
        return { label: visibilidad, style: 'text-gray-600 dark:text-gray-400' };
    }
  };

  // Configuración de estado
  const getStatusConfig = (estado) => {
    switch (estado) {
      case 'aceptado':
      case 'published':
        return { 
          label: 'Aceptado', 
          style: 'bg-green-50 text-green-700 border-green-200 dark:bg-green-950/20 dark:text-green-400 dark:border-green-900/30'
        };
      case 'revision':
      case 'pending':
      case 'en_revision':
        return { 
          label: 'En Revisión', 
          style: 'bg-amber-50 text-orange-700 border-amber-200 dark:bg-amber-950/20 dark:text-amber-400 dark:border-amber-900/30'
        };
      case 'rechazado':
      case 'rejected':
        return { 
          label: 'Rechazado', 
          style: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/20 dark:text-red-400 dark:border-red-900/30'
        };
      case 'borrador':
      case 'draft':
        return { 
          label: 'Borrador', 
          style: 'bg-gray-100 text-gray-600 border-gray-300 dark:bg-[#1D1F23] dark:text-gray-400 dark:border-gray-700'
        };
      default:
        return { 
          label: 'Desconocido', 
          style: 'bg-gray-100 text-gray-500 border-gray-300 dark:bg-[#1D1F23] dark:text-gray-500'
        };
    }
  };

  // Formatear números grandes (mismo formato que el banner)
  const formatNumber = (num) => {
    if (!num) return '0';
    if (num >= 1000000) {
      const value = num / 1000000;
      return value < 10 ? value.toFixed(1) + 'M' : Math.floor(value) + 'M';
    }
    if (num >= 1000) {
      const value = num / 1000;
      return value < 10 ? value.toFixed(1) + 'K' : Math.floor(value) + 'K';
    }
    return num.toString();
  };

  // Cierre de-menús al dar clic afuera
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (typeDropdownRef.current && !typeDropdownRef.current.contains(event.target)) {
        setIsTypeDropdownOpen(false);
      }
      if (visibilidadDropdownRef.current && !visibilidadDropdownRef.current.contains(event.target)) {
        setIsVisibilidadDropdownOpen(false);
      }
      if (statusDropdownRef.current && !statusDropdownRef.current.contains(event.target)) {
        setIsStatusDropdownOpen(false);
      }
      if (ordenDropdownRef.current && !ordenDropdownRef.current.contains(event.target)) {
        setIsOrdenDropdownOpen(false);
      }
      if (mobileBulkMenuRef.current && !mobileBulkMenuRef.current.contains(event.target)) {
        setIsMobileBulkMenuOpen(false);
      }
    };
    const handleEscape = (event) => {
      if (event.key === 'Escape') setIsMobileBulkMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  useEffect(() => {
    if (selectedIds.length === 0) setIsMobileBulkMenuOpen(false);
  }, [selectedIds.length]);

  // Cargar datos adicionales (comentarios y usernames)
  useEffect(() => {
    if (data.length > 0 && !hasLoaded) {
      const loadAdditionalData = async () => {
        // Cargar conteos de comentarios
        const counts = {};
        await Promise.all(
          data.map(async (item) => {
            const count = await getCommentCountByContent(item.id);
            counts[item.id] = count;
          })
        );
        setCommentCounts(counts);

        // Cargar usernames de los aportes
        const uniqueAporteIds = [...new Set(data.map(item => {
          if (item.creditos && item.creditos.length > 0 && item.creditos[0].uid) {
            return item.creditos[0].uid;
          }
          if (item.aporte?.uid) {
            return item.aporte.uid;
          }
          if (item.aporte) {
            return item.aporte;
          }
          return null;
        }).filter(Boolean))];
        const usernameMap = {};
        await Promise.all(
          uniqueAporteIds.map(async (userId) => {
            const userProfile = await getUserPublicProfile(userId);
            if (userProfile) {
              usernameMap[userId] = userProfile.username || userProfile.nombre || 'N/A';
            }
          })
        );
        setUsernames(usernameMap);

        setHasLoaded(true);
      };
      loadAdditionalData();
    }
  }, [data, hasLoaded]);

  // Abrir modal e inicializar estados temporales
  const handleOpenFiltersModal = () => {
    setTempOrden(orden);
    setTempSelectedTypes(selectedTypes);
    setTempSelectedVisibilidad(selectedVisibilidad);
    setTempSelectedStatus(selectedStatus);
    setIsFiltersModalOpen(true);
  };

  const toggleType = (type) => {
    setSelectedTypes(prev => 
      prev.includes(type) ? prev.filter(t => t !== type) : [...prev, type]
    );
  };

  const toggleVisibilidad = (vis) => {
    setSelectedVisibilidad(prev => 
      prev.includes(vis) ? prev.filter(v => v !== vis) : [...prev, vis]
    );
  };

  const toggleStatus = (status) => {
    setSelectedStatus(prev => 
      prev.includes(status) ? prev.filter(s => s !== status) : [...prev, status]
    );
  };

  const clearTypes = () => setSelectedTypes([]);
  const clearVisibilidad = () => setSelectedVisibilidad([]);
  const clearStatus = () => setSelectedStatus([]);

  // Filtrar y ordenar datos
  const filteredData = useMemo(() => {
    const search = busqueda.trim().toLowerCase();
    const resultado = data.filter(item => {
      // Filtro por búsqueda
      const searchMatch = !search || [item.titulo, item.descripcion, ...(Array.isArray(item.tags) ? item.tags : [])]
        .some(value => typeof value === 'string' && value.toLowerCase().includes(search));

      // Filtro por tipo
      const tipoMatch = selectedTypes.length === 0 || selectedTypes.includes(item.tipo);

      // Filtro por visibilidad
      const visibilidad = item.visibilidad || 'publico';
      const visibilidadMatch = selectedVisibilidad.length === 0 || selectedVisibilidad.includes(VISIBILITY_ALIASES[visibilidad] || visibilidad);

      // Filtro por estado
      const estado = item.estado || item.status || 'borrador';
      const statusMatch = selectedStatus.length === 0 || selectedStatus.includes(STATUS_ALIASES[estado] || estado);

      return searchMatch && tipoMatch && visibilidadMatch && statusMatch;
    });

    // Ordenamiento
    resultado.sort((a, b) => {
      if (orden === 'recientes') return new Date(b.creado) - new Date(a.creado);
      if (orden === 'antiguos') return new Date(a.creado) - new Date(b.creado);
      if (orden === 'az') return (a.titulo || '').localeCompare(b.titulo || '');
      if (orden === 'za') return (b.titulo || '').localeCompare(a.titulo || '');
      if (orden === 'mas_vistas') return (b.vistas || 0) - (a.vistas || 0);
      if (orden === 'mas_descargas') {
        return getTotalDownloads(b.descargas) - getTotalDownloads(a.descargas);
      }
      return 0;
    });

    return resultado;
  }, [data, busqueda, selectedTypes, selectedVisibilidad, selectedStatus, orden]);

  useEffect(() => {
    const visibleIds = new Set(filteredData.map(item => item.id));
    setSelectedIds(previous => {
      const remaining = previous.filter(id => visibleIds.has(id));
      return remaining.length === previous.length ? previous : remaining;
    });
  }, [filteredData]);

  // Funciones para selección múltiple
  const toggleSelect = (id) => {
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    const allIds = filteredData.map(item => item.id);
    if (allIds.length > 0 && allIds.every(id => selectedIds.includes(id))) {
      setSelectedIds([]);
    } else {
      setSelectedIds(allIds);
    }
  };

  const clearSelection = () => {
    setSelectedIds([]);
    setIsMobileBulkMenuOpen(false);
  };

  const isAllSelected = filteredData.length > 0 && filteredData.every(item => selectedIds.includes(item.id));
  const isSomeSelected = !isAllSelected && filteredData.some(item => selectedIds.includes(item.id));

  // Abrir modal de edición en masa
  const openBulkModal = (actionType) => {
    setIsMobileBulkMenuOpen(false);
    setBulkActionType(actionType);
    setBulkValue('');
    setIsBulkModalOpen(true);
  };

  const closeBulkModal = () => {
    if (!bulkUpdating) setIsBulkModalOpen(false);
  };

  const handleBulkUpdate = async () => {
    if (bulkUpdating || !bulkActionType || (bulkActionType !== 'eliminar' && !bulkValue.trim())) return;
    const targets = filteredData.filter(item => selectedIds.includes(item.id));
    if (!targets.length) return;
    setBulkUpdating(true);

    try {
      const results = await Promise.allSettled(targets.map(item => {
        switch (bulkActionType) {
          case 'eliminar':
            return deleteContent(item.id);
          case 'titulo':
            return updateContent(item.id, { titulo: bulkValue.trim() });
          case 'categoria': {
            const tags = Array.isArray(item.tags) ? item.tags : [];
            const updatedTags = [...new Set([bulkValue, ...tags.filter(tag => typeof tag === 'string' && !CATEGORY_IDS.includes(tag))])];
            return updateContent(item.id, { tipo: bulkValue, tags: updatedTags });
          }
          case 'visibilidad':
            return updateContent(item.id, { visibilidad: bulkValue });
          case 'estado':
            return updateContent(item.id, { estado: bulkValue });
        }
      }));
      const failed = targets.filter((item, index) => results[index].status === 'rejected');
      setSelectedIds(failed.map(item => item.id));
      setIsBulkModalOpen(false);
      // Cada elemento se guarda o elimina una sola vez, y la tabla se refresca incluso si falla alguno.
      await onBulkUpdate?.();
      if (failed.length) {
        console.error('Error en las acciones en masa:', results.filter(result => result.status === 'rejected'));
        alert('No se pudieron procesar ' + failed.length + ' elementos. Los demás cambios se guardaron.');
      }
    } finally {
      setBulkUpdating(false);
    }
  };

  const openCreatorModal = (item) => {
    setEditingItem(item);
    setEditingCreators(normalizeCreators(item.creadores));
  };

  const closeCreatorModal = () => {
    if (savingCreators) return;
    setEditingItem(null);
    setEditingCreators([]);
  };

  const saveCreatorModal = async () => {
    if (savingCreators || !editingItem || !editingCreators.length) return;
    setSavingCreators(true);
    try {
      await updateContent(editingItem.id, {
        creadores: editingCreators.map(creator => ({ nombre: creator.nombre, uid: creator.uid || null, imagen: creator.imagen || null }))
      });
      await onBulkUpdate?.();
      setEditingItem(null);
      setEditingCreators([]);
    } catch (error) {
      console.error('Error al guardar creadores:', error);
      alert('Error al guardar los créditos');
    } finally {
      setSavingCreators(false);
    }
  };

  useOverlayBack(isBulkModalOpen, closeBulkModal);
  useOverlayBack(Boolean(editingItem), closeCreatorModal);

  if (loading) return <PageSkeleton variant="table" />;

  const bulkActions = [
    { label: 'Cambiar título', icon: Edit3, action: () => openBulkModal('titulo') },
    { label: 'Cambiar categoría', icon: Layers, action: () => openBulkModal('categoria') },
    { label: 'Cambiar visibilidad', icon: Eye, action: () => openBulkModal('visibilidad') },
    ...(adminMode ? [{ label: 'Cambiar estado', icon: CheckCircle, action: () => openBulkModal('estado') }] : []),
    { label: 'Eliminar', icon: Trash2, action: () => openBulkModal('eliminar'), destructive: true },
    { label: 'Cancelar selección', icon: X, action: clearSelection }
  ];

  return (
    <div className="flex flex-col p-2 md:p-4 animate-fade-in-up" style={{ animationDuration: '200ms' }}>
      <div className="mb-3 flex min-w-0 flex-nowrap items-center gap-1 md:mb-4 md:gap-3 xl:items-start">
        <PageHeader
          title={title}
          icon={Icon}
          gradientClass={gradientClass}
          hideTitleOnMobile={hideHeaderTitleOnMobile}
          className="shrink-0"
        />

      {/* BARRA DE FILTROS */}
      <div className="flex min-w-0 flex-1 basis-0 flex-nowrap items-center gap-1 md:gap-3 xl:flex-wrap xl:justify-end">
        {/* Búsqueda */}
        <div className="relative min-w-0 flex-1 xl:min-w-[12rem]">
          <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Buscar mods"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className="search-field h-10 w-full bg-white py-2.5 pl-10 pr-4 text-sm text-gray-700 dark:bg-[#1D1F23] dark:text-gray-200"
          />
        </div>

        {/* Botón para abrir modal de filtros en móvil */}
        <div className="xl:hidden">
          <MobileFilterButton open={isFiltersModalOpen} onClick={handleOpenFiltersModal} active={selectedTypes.length > 0 || selectedVisibilidad.length > 0 || selectedStatus.length > 0 || orden !== 'recientes'} />
        </div>

        {/* Filtro de tipos (Desktop) */}
        {columns.category && availableTypes.length > 0 && (
          <div className="hidden xl:block relative shrink-0" ref={typeDropdownRef}>
            <div className="relative w-max min-w-[12rem]">
              <FilterLeadingIcon {...getTypeFilterProps(selectedTypes.length === 1 ? selectedTypes[0] : null)} />
              <button
                type="button"
                aria-expanded={isTypeDropdownOpen}
                onClick={() => { setIsTypeDropdownOpen(!isTypeDropdownOpen); setIsOrdenDropdownOpen(false); setIsVisibilidadDropdownOpen(false); setIsStatusDropdownOpen(false); }}
                className={TABLE_FILTER_TRIGGER_CLASS}
              >
                <span className="block whitespace-nowrap">
                  {selectedTypes.length === 0 
                    ? 'Categoría' 
                    : selectedTypes.length === 1 
                      ? selectedTypes[0].charAt(0).toUpperCase() + selectedTypes[0].slice(1).toLowerCase()
                      : `${selectedTypes.length} categorías`}
                </span>
              </button>
              <ChevronDown size={16} className={`absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none transition-transform duration-200 ${isTypeDropdownOpen ? "rotate-180" : ""}`} />
            </div>

            {isTypeDropdownOpen && (
              <div className={clsx(TABLE_FILTER_MENU_CLASS, 'left-0')}>
                <div className="flex flex-col gap-0.5">
                  <FilterOptionButton {...getTypeFilterProps(null)} selected={selectedTypes.length === 0}
                    onClick={() => { clearTypes(); setIsTypeDropdownOpen(false); }}
                  >
                    Todas las categorías
                  </FilterOptionButton>
                  {availableTypes.map((type) => {
                    const categoriaInfo = CATEGORIAS[type] || { nombre: type.charAt(0).toUpperCase() + type.slice(1).toLowerCase(), icon: null, color: 'text-gray-500' };
                    return (
                      <FilterOptionButton
                        key={type}
                        {...getTypeFilterProps(type)}
                        selected={selectedTypes.includes(type)}
                        onClick={() => toggleType(type)}
                      >
                        {categoriaInfo.nombre}
                      </FilterOptionButton>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Filtro de visibilidad (Desktop) */}
        {columns.visibility && (
          <div className="hidden xl:block relative shrink-0" ref={visibilidadDropdownRef}>
            <div className="relative w-max min-w-[12rem]">
              <FilterLeadingIcon {...getVisibilityFilterProps(selectedVisibilidad.length === 1 ? selectedVisibilidad[0] : null)} />
              <button
                type="button"
                aria-expanded={isVisibilidadDropdownOpen}
                onClick={() => { setIsVisibilidadDropdownOpen(!isVisibilidadDropdownOpen); setIsTypeDropdownOpen(false); setIsOrdenDropdownOpen(false); setIsStatusDropdownOpen(false); }}
                className={TABLE_FILTER_TRIGGER_CLASS}
              >
                <span className="block whitespace-nowrap">
                  {selectedVisibilidad.length === 0 
                    ? 'Visibilidad' 
                    : selectedVisibilidad.length === 1 
                      ? getVisibilityConfig(selectedVisibilidad[0]).label
                      : `${selectedVisibilidad.length} visibilidades`}
                </span>
              </button>
              <ChevronDown size={16} className={`absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none transition-transform duration-200 ${isVisibilidadDropdownOpen ? "rotate-180" : ""}`} />
            </div>

            {isVisibilidadDropdownOpen && (
              <div className={clsx(TABLE_FILTER_MENU_CLASS, 'left-0')}>
                <div className="flex flex-col gap-0.5">
                  <FilterOptionButton {...getVisibilityFilterProps(null)} selected={selectedVisibilidad.length === 0}
                    onClick={() => { clearVisibilidad(); setIsVisibilidadDropdownOpen(false); }}
                  >
                    Toda la visibilidad
                  </FilterOptionButton>
                  {['publico', 'privado', 'no-listado'].map((vis) => (
                    <FilterOptionButton
                      key={vis}
                      {...getVisibilityFilterProps(vis)}
                      selected={selectedVisibilidad.includes(vis)}
                      onClick={() => toggleVisibilidad(vis)}
                    >
                      {getVisibilityConfig(vis).label}
                    </FilterOptionButton>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Filtro de estado (Desktop, solo admin) */}
        {adminMode && columns.status && (
          <div className="hidden xl:block relative shrink-0" ref={statusDropdownRef}>
            <div className="relative w-max min-w-[12rem]">
              <FilterLeadingIcon {...getStatusFilterProps(selectedStatus.length === 1 ? selectedStatus[0] : null)} />
              <button
                type="button"
                aria-expanded={isStatusDropdownOpen}
                onClick={() => { setIsStatusDropdownOpen(!isStatusDropdownOpen); setIsTypeDropdownOpen(false); setIsOrdenDropdownOpen(false); setIsVisibilidadDropdownOpen(false); }}
                className={TABLE_FILTER_TRIGGER_CLASS}
              >
                <span className="block whitespace-nowrap">
                  {selectedStatus.length === 0 
                    ? 'Estado' 
                    : selectedStatus.length === 1 
                      ? getStatusConfig(selectedStatus[0]).label
                      : `${selectedStatus.length} estados`}
                </span>
              </button>
              <ChevronDown size={16} className={`absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none transition-transform duration-200 ${isStatusDropdownOpen ? "rotate-180" : ""}`} />
            </div>

            {isStatusDropdownOpen && (
              <div className={clsx(TABLE_FILTER_MENU_CLASS, 'left-0')}>
                <div className="flex flex-col gap-0.5">
                  <FilterOptionButton {...getStatusFilterProps(null)} selected={selectedStatus.length === 0}
                    onClick={() => { clearStatus(); setIsStatusDropdownOpen(false); }}
                  >
                    Todos los estados
                  </FilterOptionButton>
                  {['borrador', 'revision', 'aceptado', 'rechazado'].map((status) => (
                    <FilterOptionButton
                      key={status}
                      {...getStatusFilterProps(status)}
                      selected={selectedStatus.includes(status)}
                      onClick={() => toggleStatus(status)}
                    >
                      {getStatusConfig(status).label}
                    </FilterOptionButton>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Ordenamiento (Desktop) */}
        <div className="hidden xl:flex shrink-0 items-center gap-2" ref={ordenDropdownRef}>
          <div className="relative w-max min-w-[12rem]">
            <FilterLeadingIcon icon={getSortFilterIcon(orden)} />
            <button type="button" aria-expanded={isOrdenDropdownOpen} onClick={() => { setIsOrdenDropdownOpen(!isOrdenDropdownOpen); setIsTypeDropdownOpen(false); setIsVisibilidadDropdownOpen(false); setIsStatusDropdownOpen(false); }} className={TABLE_FILTER_TRIGGER_CLASS}>
              <span className="block whitespace-nowrap">
                {orden === 'mas_descargas' ? 'Más Descargas' : orden === 'mas_vistas' ? 'Más Vistas' : orden === 'az' ? 'Nombre (A-Z)' : orden === 'za' ? 'Nombre (Z-A)' : orden === 'recientes' ? 'Más Recientes' : orden === 'antiguos' ? 'Más Antiguos' : 'Orden por columna'}
              </span>
            </button>
            <ChevronDown size={16} className={`absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none transition-transform duration-200 ${isOrdenDropdownOpen ? "rotate-180" : ""}`} />

            {isOrdenDropdownOpen && (
              <div className={clsx(TABLE_FILTER_MENU_CLASS, 'right-0')}>
                <div className="flex flex-col gap-0.5">
                  {[
                    { val: 'mas_descargas', label: 'Más Descargas' },
                    { val: 'mas_vistas', label: 'Más Vistas' },
                    { val: 'az', label: 'Nombre (A-Z)' },
                    { val: 'za', label: 'Nombre (Z-A)' },
                    { val: 'recientes', label: 'Más Recientes' },
                    { val: 'antiguos', label: 'Más Antiguos' }
                  ].map((opt) => (
                    <FilterOptionButton key={opt.val} icon={getSortFilterIcon(opt.val)} selected={orden === opt.val}
                      onClick={() => { setOrden(opt.val); setIsOrdenDropdownOpen(false); }}>{opt.label}</FilterOptionButton>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
      </div>

      {/* Estadísticas del encabezado */}
      {headerStats && (
      <div className="mb-3 space-y-2.5">
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 xl:grid-cols-5 md:gap-2">
          {headerStats.filter((stat) => stat.group !== 'type').map((stat) => (
          <div
            key={stat.label}
            className="flex min-w-0 items-center justify-between gap-1.5 rounded-lg border border-gray-200 bg-white px-2.5 py-2 shadow-sm dark:border-transparent dark:bg-[#1e1e1e] md:px-3 md:py-2"
          >
            <div className="min-w-0">
              <p className="truncate text-[9px] font-bold uppercase tracking-wide text-gray-500 dark:text-gray-400 md:text-[10px]">
                {stat.label}
              </p>
              <p className="mt-0.5 text-base font-black leading-tight text-gray-900 dark:text-white md:text-lg">
                {formatNumber(stat.value)}
              </p>
            </div>
            <span className={clsx("flex h-7 w-7 shrink-0 items-center justify-center rounded-md", stat.iconBgClass || "bg-gray-100 dark:bg-gray-800")}>
              <stat.icon size={15} className={stat.iconColor || "text-gray-600 dark:text-gray-400"} />
            </span>
          </div>
          ))}
        </div>
        {headerStats.some((stat) => stat.group === 'type') && (
          <div className="rounded-lg border border-gray-200 bg-white p-2 dark:border-transparent dark:bg-[#1e1e1e]">
            <p className="mb-1.5 text-[9px] font-bold uppercase tracking-wide text-gray-500 dark:text-gray-400">
              Publicado por tipo
            </p>
            <div className="flex flex-wrap gap-1.5">
              {headerStats.filter((stat) => stat.group === 'type').map((stat) => (
                <div
                  key={stat.label}
                  className={clsx("inline-flex items-center gap-1.5 rounded-md px-2 py-1", stat.iconBgClass || "bg-gray-100 dark:bg-gray-800")}
                >
                  <stat.icon size={13} className={stat.iconColor || "text-gray-600 dark:text-gray-400"} />
                  <span className="text-[10px] font-medium text-gray-600 dark:text-gray-300">{stat.label}</span>
                  <span className="text-[10px] font-bold text-gray-900 dark:text-white">{formatNumber(stat.value)}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
      )}

      {/* BARRA DE ACCIONES GLOBALES */}
      {selectedIds.length > 0 && (
        <div className="relative z-40 mb-4 flex items-center justify-between gap-2 rounded-xl border border-primary-200 bg-primary-50 p-2 dark:border-primary-800 dark:bg-primary-900/20 lg:flex-wrap animate-fade-in-up" style={{ animationDuration: '200ms' }}>
          <div className="flex min-w-0 shrink-0 items-center gap-1.5">
            <CheckSquare size={16} className="shrink-0 text-primary-600 dark:text-primary-400" />
            <span className="text-xs font-semibold text-primary-700 dark:text-primary-300">
              {selectedIds.length} seleccionados
            </span>
          </div>
          {mobileBulkActionsMenu && (
            <div className="relative lg:hidden" ref={mobileBulkMenuRef}>
              <button
                type="button"
                onClick={() => setIsMobileBulkMenuOpen(prev => !prev)}
                aria-haspopup="menu"
                aria-expanded={isMobileBulkMenuOpen}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-primary-200 bg-white px-2 py-1.5 text-xs font-medium text-primary-700 dark:border-primary-800 dark:bg-gray-800 dark:text-primary-300"
              >
                <MoreVertical size={14} />
                Opciones
              </button>
              {isMobileBulkMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 top-full z-[60] mt-2 w-44 max-w-[calc(100vw-2rem)] origin-top-right overflow-hidden rounded-xl border border-gray-200 bg-white py-1 shadow-xl animate-fade-in-up sm:w-56 sm:border-gray-300 sm:py-2 dark:border-0 dark:bg-[#1e1e1e]"
                  style={{ animationDuration: '200ms' }}
                >
                  {bulkActions.map(option => (
                    <button
                      key={option.label}
                      type="button"
                      role="menuitem"
                      onClick={option.action}
                      className={`flex w-full items-center gap-2.5 px-3 py-2.5 text-left text-sm font-medium transition-colors sm:px-4 sm:py-2 ${
                        option.destructive
                          ? 'text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30'
                          : 'text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700/60'
                      }`}
                    >
                      <option.icon size={16} className="shrink-0" />
                      {option.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          <div className={clsx(mobileBulkActionsMenu ? 'hidden lg:flex' : 'flex', 'min-w-0 flex-wrap items-center gap-1.5')}>
            {bulkActions.map(option => (
              <button key={option.label} type="button" onClick={option.action}
                className={clsx(
                  'inline-flex min-h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors focus-visible:outline focus-visible:outline-2',
                  option.destructive
                    ? 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100 focus-visible:outline-red-500 dark:border-red-900/40 dark:bg-red-900/20 dark:text-red-400 dark:hover:bg-red-900/40'
                    : 'border-primary-200 bg-white text-primary-700 hover:bg-primary-100 focus-visible:outline-primary-500 dark:border-primary-900/50 dark:bg-[#1D1F23] dark:text-primary-400 dark:hover:bg-primary-500/15'
                )}>
                <option.icon size={14} aria-hidden="true" className="shrink-0" />
                {option.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* TABLA DE DATOS */}
      {filteredData.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-gray-400 dark:text-gray-600">
          <Search size={48} className="mb-4 opacity-20" />
          <p className="text-lg font-medium">No se encontraron resultados</p>
          <p className="text-sm">Intenta con otra búsqueda o limpiando filtros.</p>
        </div>
      ) : (
        <>
        {mobileCardLayout && (
          <div className="lg:hidden">
            <div className="mb-2 flex items-center">
              <button
                type="button"
                onClick={toggleSelectAll}
                aria-label={isAllSelected ? 'Quitar selección de todos los mods' : 'Seleccionar todos los mods'}
                className="inline-flex items-center gap-2 rounded-lg px-2 py-1 text-xs font-medium text-gray-600 transition-colors hover:bg-gray-100 hover:text-primary-600 dark:text-gray-300 dark:hover:bg-gray-800 dark:hover:text-primary-400"
              >
                {isAllSelected ? (
                  <CheckSquare size={16} className="text-primary-600 dark:text-primary-400" />
                ) : isSomeSelected ? (
                  <div className="flex h-4 w-4 items-center justify-center rounded border-2 border-primary-600 bg-primary-200 dark:border-primary-400 dark:bg-primary-800">
                    <div className="h-2 w-2 rounded-sm bg-primary-600 dark:bg-primary-400" />
                  </div>
                ) : (
                  <Square size={16} className="text-gray-400" />
                )}
                <span>{isAllSelected ? 'Quitar selección' : 'Seleccionar todo'}</span>
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {filteredData.map((item) => {
                const estado = item.estado || item.status || 'borrador';
                const statusConfig = getStatusConfig(estado);
                const visibilidad = getVisibilityConfig(item.visibilidad || 'publico');
                const mainImage = item.imagen || (item.imagenes && item.imagenes[0]) || null;
                const totalDownloads = getTotalDownloads(item.descargas);

                return (
                  <article
                    key={item.id}
                    className={clsx(
                      "relative min-w-0 rounded-xl border p-2 transition-colors",
                      selectedIds.includes(item.id)
                        ? "border-primary-300 bg-primary-50 dark:border-primary-800 dark:bg-primary-900/10"
                        : "border-gray-200 bg-white dark:border-transparent dark:bg-[#1D1F23]"
                    )}
                  >
                    <div className="flex items-start gap-2">
                      <button
                        type="button"
                        onClick={() => toggleSelect(item.id)}
                        aria-label={selectedIds.includes(item.id) ? 'Deseleccionar mod' : 'Seleccionar mod'}
                        aria-pressed={selectedIds.includes(item.id)}
                        className="mt-1 shrink-0 rounded-lg p-1 text-gray-400 transition-colors hover:bg-gray-100 dark:hover:bg-gray-800"
                      >
                        {selectedIds.includes(item.id)
                          ? <CheckSquare size={16} className="text-primary-600 dark:text-primary-400" />
                          : <Square size={16} />}
                      </button>
                      {columns.image && (
                        <Link to={`/view/${item.id}`} className="relative h-12 w-16 shrink-0 overflow-hidden rounded-lg bg-gray-100 dark:bg-gray-900">
                          {mainImage ? (
                            <PlaceholderImage src={mainImage} alt={item.titulo || 'Imagen del mod'} className="h-full w-full object-cover" loading="lazy" />
                          ) : (
                            <span className="flex h-full w-full items-center justify-center text-gray-400">
                              <Layers size={18} />
                            </span>
                          )}
                        </Link>
                      )}

                      <div className="min-w-0 flex-1">
                        {columns.title && (
                          <Link
                            to={`/view/${item.id}`}
                            className="block truncate pr-1 text-sm font-semibold text-gray-900 hover:text-primary-600 dark:text-white dark:hover:text-primary-400"
                          >
                            {item.titulo || 'Sin título'}
                          </Link>
                        )}
                        {columns.creator && (
                          <button type="button" onClick={() => openCreatorModal(item)} aria-label={`Editar creadores de ${item.titulo || 'mod'}`} className="mt-0.5 block max-w-full truncate text-left text-[11px] text-gray-500 hover:text-primary-600 dark:text-gray-400 dark:hover:text-primary-400">
                            <span className="font-semibold text-gray-600 dark:text-gray-300">Creador:</span>{' '}
                            {normalizeCreators(item.creadores).map(creator => creator.nombre).join(', ') || 'No disponible'}
                          </button>
                        )}
                        {columns.aporte && (
                          <div className="truncate text-[11px] text-gray-500 dark:text-gray-400">
                            <span className="font-semibold text-gray-600 dark:text-gray-300">Aporte:</span>{' '}
                            {(() => {
                              const aporteId = item.creditos?.[0]?.uid || item.aporte?.uid || item.aporte;
                              return item.aporte?.username || item.aporte?.nombre || usernames[aporteId] || 'No disponible';
                            })()}
                          </div>
                        )}
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                          {columns.category && (() => {
                            const categoriaInfo = CATEGORIAS[item.tipo] || { nombre: item.tipo || 'Complemento', icon: null, color: 'text-gray-500' };
                            const CategoriaIcon = categoriaInfo.icon;
                            return (
                              <span className={`inline-flex items-center gap-1 text-[11px] font-medium ${categoriaInfo.color}`}>
                                {CategoriaIcon && <CategoriaIcon size={12} />}
                                {categoriaInfo.nombre}
                              </span>
                            );
                          })()}
                          {columns.status && (
                            <span className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${statusConfig.style}`}>
                              {statusConfig.label}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        {columns.actions && (actions.view || actions.edit || actions.delete) && (
                          <details className="group relative">
                            <summary
                              aria-label={`Opciones de ${item.titulo || 'mod'}`}
                              className="flex cursor-pointer list-none rounded-lg p-1.5 text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-800 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-white [&::-webkit-details-marker]:hidden"
                            >
                              <MoreVertical size={18} />
                            </summary>
                            <div
                              role="menu"
                              aria-label={`Opciones de ${item.titulo || 'mod'}`}
                              className="absolute right-0 top-full z-[60] mt-2 w-44 max-w-[calc(100vw-2rem)] origin-top-right overflow-hidden rounded-xl border border-gray-200 bg-white py-1 shadow-xl animate-fade-in-up sm:w-56 sm:border-gray-300 sm:py-2 dark:border-0 dark:bg-[#1e1e1e]"
                              style={{ animationDuration: '200ms' }}
                            >
                              {actions.view && (
                                <Link to={`/view/${item.id}`} role="menuitem" className="flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-100 sm:px-4 sm:py-2 dark:text-gray-200 dark:hover:bg-gray-700/60">
                                  <Eye size={16} /> Ver
                                </Link>
                              )}
                              {actions.edit && (
                                <Link to={`/edit/${item.id}`} role="menuitem" className="flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-100 sm:px-4 sm:py-2 dark:text-gray-200 dark:hover:bg-gray-700/60">
                                  <Edit3 size={16} /> Editar
                                </Link>
                              )}
                              {actions.delete && (
                                <>
                                  {(actions.view || actions.edit) && <div className="my-0.5 h-px bg-gray-100 dark:bg-gray-800" />}
                                  <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() => onDelete && onDelete(item.id, item.titulo)}
                                    disabled={updatingId === item.id}
                                    className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left text-sm font-medium text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50 sm:px-4 sm:py-2 dark:text-red-400 dark:hover:bg-red-950/30"
                                  >
                                    {updatingId === item.id ? <InlinePlaceholder size={16} /> : <Trash2 size={16} />}
                                    Eliminar
                                  </button>
                                </>
                              )}
                            </div>
                          </details>
                        )}
                      </div>
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-gray-100 pt-1.5 text-[11px] text-gray-500 dark:border-gray-800 dark:text-gray-400">
                      {columns.visibility && <span className={visibilidad.style}>{visibilidad.label}</span>}
                      {columns.date && item.creado && (
                        <span>{formatContentDate(item.creado)}</span>
                      )}
                      {columns.views && <span className="inline-flex items-center gap-1"><Eye size={12} />{formatNumber(item.vistas || 0)}</span>}
                      {columns.likes && <span className="inline-flex items-center gap-1"><Heart size={12} />{formatNumber(item.likes_count || 0)}</span>}
                      {columns.comments && <span className="inline-flex items-center gap-1"><MessageCircle size={12} />{formatNumber(commentCounts[item.id] || 0)}</span>}
                      {columns.downloads && <span className="inline-flex items-center gap-1"><Download size={12} />{formatNumber(totalDownloads)}</span>}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}
        <div className={clsx("overflow-x-auto", mobileCardLayout && "hidden lg:block")}>
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="text-gray-500 dark:text-gray-500 text-[10px] font-bold uppercase tracking-wider border-b border-gray-300 dark:border-gray-800">
                <th className="p-3 text-center w-10">
                  <button
                    type="button"
                    onClick={toggleSelectAll}
                    aria-label={isAllSelected ? 'Quitar selección de todos los mods' : 'Seleccionar todos los mods'}
                    className="p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded transition-colors"
                  >
                    {isAllSelected ? (
                      <CheckSquare size={16} className="text-primary-600 dark:text-primary-400" />
                    ) : isSomeSelected ? (
                      <div className="w-4 h-4 border-2 border-primary-600 dark:border-primary-400 rounded bg-primary-200 dark:bg-primary-800 flex items-center justify-center">
                        <div className="w-2 h-2 bg-primary-600 dark:bg-primary-400 rounded-sm"></div>
                      </div>
                    ) : (
                      <Square size={16} className="text-gray-400" />
                    )}
                  </button>
                </th>
                {columns.image && <th className="p-3 text-center">Imagen</th>}
                {columns.title && <th className="p-3">Título</th>}
                {columns.category && <th className="p-3 text-center">Categoría</th>}
                {columns.creator && <th className="p-3 text-center">Creador</th>}
                {columns.aporte && <th className="p-3 text-center">Aporte</th>}
                {columns.visibility && <th className="p-3 text-center">Visibilidad</th>}
                {columns.date && <th className="p-3 text-center">Fecha</th>}
                {columns.views && <th className="p-3 text-center">Visualizaciones</th>}
                {columns.likes && <th className="p-3 text-center">Likes</th>}
                {columns.comments && <th className="p-3 text-center">Comentarios</th>}
                {columns.downloads && <th className="p-3 text-center">Descargas</th>}
                {columns.status && <th className="p-3 text-center">Estado</th>}
                {columns.actions && <th className="p-3 text-center">Acciones</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800 text-xs">
              {filteredData.map((item) => {
                const estado = item.estado || item.status || 'borrador';
                const visibilidad = item.visibilidad || 'publico';
                const statusConfig = getStatusConfig(estado);
                const visibilityConfig = getVisibilityConfig(visibilidad);
                const totalDownloads = getTotalDownloads(item.descargas);
                const mainImage = item.imagen || (item.imagenes && item.imagenes[0]) || null;
                return (
                  <tr key={item.id} className={`hover:bg-gray-50 dark:hover:bg-gray-900/30 transition-colors ${selectedIds.includes(item.id) ? 'bg-primary-50 dark:bg-primary-900/10' : ''}`}>
                    {/* Checkbox de selección */}
                    <td className="p-3 text-center w-10">
                      <button
                        type="button"
                        onClick={() => toggleSelect(item.id)}
                        aria-label={selectedIds.includes(item.id) ? 'Deseleccionar mod' : 'Seleccionar mod'}
                        aria-pressed={selectedIds.includes(item.id)}
                        className="p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded transition-colors"
                      >
                        {selectedIds.includes(item.id) ? (
                          <CheckSquare size={16} className="text-primary-600 dark:text-primary-400" />
                        ) : (
                          <Square size={16} className="text-gray-400" />
                        )}
                      </button>
                    </td>
                    {/* Imagen principal */}
                    {columns.image && (
                      <td className="p-3 w-20">
                        <Link to={`/view/${item.id}`}>
                          <div
                            className="relative w-16 h-10 rounded-lg overflow-hidden bg-gray-100 dark:bg-gray-900 flex-shrink-0 cursor-pointer hover:ring-2 hover:ring-primary-500 transition-all"
                          >
                          {mainImage ? (
                            <PlaceholderImage
                              src={mainImage}
                              alt={item.titulo}
                              className="w-full h-full object-cover"
                              loading="lazy"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-gray-400">
                              <Layers size={16} />
                            </div>
                          )}
                        </div>
                        </Link>
                      </td>
                    )}

                    {/* Título */}
                    {columns.title && (
                      <td className="p-3">
                        <Link to={`/view/${item.id}`}>
                          <div
                            className="font-semibold text-gray-900 dark:text-white truncate max-w-[200px] cursor-pointer hover:text-primary-600 dark:hover:text-primary-400 hover:underline"
                          >
                            {item.titulo || 'Sin título'}
                          </div>
                        </Link>
                      </td>
                    )}

                    {/* Categoría */}
                    {columns.category && (
                      <td className="p-3 text-center">
                        {(() => {
                          const categoriaInfo = CATEGORIAS[item.tipo] || { nombre: item.tipo || 'Complemento', icon: null, color: 'text-gray-500', borderColor: 'border-gray-300' };
                          const CategoriaIcon = categoriaInfo.icon;
                          return (
                            <div className="flex items-center justify-center gap-1.5">
                              {CategoriaIcon && <CategoriaIcon size={14} className={categoriaInfo.color} />}
                              <span className={`text-xs font-semibold capitalize ${categoriaInfo.color}`}>
                                {categoriaInfo.nombre}
                              </span>
                            </div>
                          );
                        })()}
                      </td>
                    )}

                    {/* Creador */}
                    {columns.creator && (
                      <td className="p-3 text-center text-gray-600 dark:text-gray-400">
                        <button
                          type="button"
                          className="truncate max-w-[120px] hover:text-primary-600 dark:hover:text-primary-400"
                          onClick={() => openCreatorModal(item)}
                          title="Editar creadores"
                          aria-label={`Editar creadores de ${item.titulo || 'mod'}`}
                        >
                          {normalizeCreators(item.creadores).map(creator => creator.nombre).join(', ') || 'N/A'}
                        </button>
                      </td>
                    )}

                    {/* Aporte */}
                    {columns.aporte && (
                      <td className="p-3 text-center text-gray-600 dark:text-gray-400">
                        <div className="truncate max-w-[120px]">
                          {(() => {
                            const userId = item.creditos?.[0]?.uid || item.aporte?.uid || item.aporte;
                            return usernames[userId] || 'N/A';
                          })()}
                        </div>
                      </td>
                    )}

                    {/* Visibilidad */}
                    {columns.visibility && (
                      <td className="p-3 text-center">
                        <span
                          className={`text-xs font-medium ${visibilityConfig.style}`}
                        >
                          {visibilityConfig.label}
                        </span>
                      </td>
                    )}

                    {/* Fecha */}
                    {columns.date && (
                      <td className="p-3 text-center text-gray-600 dark:text-gray-400">
                        {formatContentDate(item.creado)}
                      </td>
                    )}

                    {/* Visualizaciones */}
                    {columns.views && (
                      <td className="p-3 text-center text-gray-600 dark:text-gray-400">
                        <div className="flex items-center justify-center gap-1">
                          <Eye size={12} />
                          {formatNumber(item.vistas || 0)}
                        </div>
                      </td>
                    )}

                    {/* Likes */}
                    {columns.likes && (
                      <td className="p-3 text-center text-gray-600 dark:text-gray-400">
                        <div className="flex items-center justify-center gap-1">
                          <Heart size={12} />
                          {formatNumber(item.likes_count || 0)}
                        </div>
                      </td>
                    )}

                    {/* Comentarios */}
                    {columns.comments && (
                      <td className="p-3 text-center text-gray-600 dark:text-gray-400">
                        <div className="flex items-center justify-center gap-1">
                          <MessageCircle size={12} />
                          {formatNumber(commentCounts[item.id] || 0)}
                        </div>
                      </td>
                    )}

                    {/* Descargas */}
                    {columns.downloads && (
                      <td className="p-3 text-center text-gray-600 dark:text-gray-400">
                        <div className="flex items-center justify-center gap-1">
                          <Download size={12} />
                          {formatNumber(totalDownloads)}
                        </div>
                      </td>
                    )}

                    {/* Estado */}
                    {columns.status && (
                      <td className="p-3 text-center">
                        {updatingId === item.id ? (
                          <div className="flex items-center justify-center gap-1.5 text-[11px] font-semibold text-gray-400 py-1">
                            <InlinePlaceholder size={12} /> Procesando...
                          </div>
                        ) : (
                          <span className={`px-2 py-0.5 text-xs font-bold rounded-md ${statusConfig.style}`}>
                            {statusConfig.label}
                          </span>
                        )}
                      </td>
                    )}

                    {/* Acciones */}
                    {columns.actions && (
                      <td className="p-3 text-center">
                        <div className="flex items-center justify-center gap-1">
                          {actions.view && (
                            <Link
                              to={`/view/${item.id}`}
                              className="p-1.5 text-gray-400 hover:text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-900/20 rounded-lg transition-colors"
                              title="Ver"
                              aria-label={`Ver ${item.titulo || 'mod'}`}
                            >
                              <Eye size={18} strokeWidth={2} />
                            </Link>
                          )}
                          {actions.edit && (
                            <Link
                              to={`/edit/${item.id}`}
                              className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition-colors"
                              title="Editar"
                              aria-label={`Editar ${item.titulo || 'mod'}`}
                            >
                              <Edit3 size={18} strokeWidth={2} />
                            </Link>
                          )}
                          {actions.delete && (
                            <button
                              type="button"
                              onClick={() => onDelete && onDelete(item.id, item.titulo)}
                              disabled={updatingId === item.id}
                              className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors disabled:opacity-50"
                              title="Eliminar"
                              aria-label={`Eliminar ${item.titulo || 'mod'}`}
                            >
                              {updatingId === item.id ? (
                                <InlinePlaceholder size={18} />
                              ) : (
                                <Trash2 size={18} strokeWidth={2} />
                              )}
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        </>
      )}

      {/* MODAL DE FILTROS EN MÓVIL */}
      {isFiltersModalOpen && (
        <MobileFilterSheet desktopWidth={1280} onClose={() => setIsFiltersModalOpen(false)} onApply={() => {
          setOrden(tempOrden);
          setSelectedTypes(tempSelectedTypes);
          setSelectedVisibilidad(tempSelectedVisibilidad);
          setSelectedStatus(tempSelectedStatus);
          setIsFiltersModalOpen(false);
        }}>
          {/* Sección: Ordenar por */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">
              Ordenar por
            </label>
            <div className="grid grid-cols-2 gap-2">
              {[
                { val: 'recientes', label: 'Más Recientes' },
                { val: 'antiguos', label: 'Más Antiguos' },
                { val: 'az', label: 'Nombre (A-Z)' },
                { val: 'za', label: 'Nombre (Z-A)' },
                { val: 'mas_vistas', label: 'Más Vistas' },
                { val: 'mas_descargas', label: 'Más Descargas' }
              ].map((opt) => (
                <FilterOptionButton
                  key={opt.val}
                  variant="row"
                  icon={getSortFilterIcon(opt.val)}
                  selected={tempOrden === opt.val}
                  onClick={() => setTempOrden(opt.val)}
                >
                  {opt.label}
                </FilterOptionButton>
              ))}
            </div>
          </div>

          {/* Sección: Filtrar por tipo */}
          {columns.category && availableTypes.length > 0 && (
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">
                Categoría
              </label>
              <div className="flex flex-wrap gap-2">
                <FilterOptionButton variant="pill" {...getTypeFilterProps(null)} selected={tempSelectedTypes.length === 0}
                  onClick={() => setTempSelectedTypes([])}
                >
                  Todas las categorías
                </FilterOptionButton>

                {availableTypes.map((type) => {
                  const isSelected = tempSelectedTypes.includes(type);
                  const categoriaInfo = CATEGORIAS[type] || { nombre: type.charAt(0).toUpperCase() + type.slice(1).toLowerCase(), icon: null, color: 'text-gray-500' };
                  return (
                    <FilterOptionButton
                      key={type}
                      variant="pill"
                      {...getTypeFilterProps(type)}
                      selected={isSelected}
                      onClick={() => {
                        setTempSelectedTypes(prev =>
                          prev.includes(type) ? prev.filter(t => t !== type) : [...prev, type]
                        );
                      }}
                    >
                      {categoriaInfo.nombre}
                    </FilterOptionButton>
                  );
                })}
              </div>
            </div>
          )}

          {/* Sección: Filtrar por visibilidad */}
          {columns.visibility && (
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">
                Visibilidad
              </label>
              <div className="flex flex-wrap gap-2">
                <FilterOptionButton variant="pill" {...getVisibilityFilterProps(null)} selected={tempSelectedVisibilidad.length === 0}
                  onClick={() => setTempSelectedVisibilidad([])}
                >
                  Toda la visibilidad
                </FilterOptionButton>

                {['publico', 'privado', 'no-listado'].map((vis) => {
                  const isSelected = tempSelectedVisibilidad.includes(vis);
                  return (
                    <FilterOptionButton
                      key={vis}
                      variant="pill"
                      {...getVisibilityFilterProps(vis)}
                      selected={isSelected}
                      onClick={() => {
                        setTempSelectedVisibilidad(prev =>
                          prev.includes(vis) ? prev.filter(v => v !== vis) : [...prev, vis]
                        );
                      }}
                    >
                      {getVisibilityConfig(vis).label}
                    </FilterOptionButton>
                  );
                })}
              </div>
            </div>
          )}

          {/* Sección: Filtrar por estado (solo admin) */}
          {adminMode && columns.status && (
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">
                Estado
              </label>
              <div className="flex flex-wrap gap-2">
                <FilterOptionButton variant="pill" {...getStatusFilterProps(null)} selected={tempSelectedStatus.length === 0}
                  onClick={() => setTempSelectedStatus([])}
                >
                  Todos los estados
                </FilterOptionButton>

                {['borrador', 'revision', 'aceptado', 'rechazado'].map((status) => {
                  const isSelected = tempSelectedStatus.includes(status);
                  return (
                    <FilterOptionButton
                      key={status}
                      variant="pill"
                      {...getStatusFilterProps(status)}
                      selected={isSelected}
                      onClick={() => {
                        setTempSelectedStatus(prev =>
                          prev.includes(status) ? prev.filter(s => s !== status) : [...prev, status]
                        );
                      }}
                    >
                      {getStatusConfig(status).label}
                    </FilterOptionButton>
                  );
                })}
              </div>
            </div>
          )}
        </MobileFilterSheet>
      )}

      {/* MODAL DE EDICIÓN EN MASA */}
      {isBulkModalOpen && createPortal(
        <div
          className="fixed inset-0 z-[99999] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={closeBulkModal}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="bulk-action-title"
            className="bg-white dark:bg-[#1e1e1e] rounded-2xl p-5 max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto w-full border border-gray-200 dark:border-transparent shadow-2xl relative animate-fade-in-up"
            onClick={(e) => e.stopPropagation()}
            style={{ animationDuration: '200ms' }}
          >
            {/* Cabecera */}
            <div className="flex items-center justify-between pb-3 border-b border-gray-200 dark:border-gray-800">
              <h3 id="bulk-action-title" className="text-base font-bold text-gray-900 dark:text-white">
                {bulkActionType === 'titulo' && 'Cambiar Título'}
                {bulkActionType === 'categoria' && 'Cambiar Categoría'}
                {bulkActionType === 'visibilidad' && 'Cambiar Visibilidad'}
                {bulkActionType === 'estado' && 'Cambiar Estado'}
                {bulkActionType === 'eliminar' && 'Eliminar Elementos'}
              </h3>
              <button
                type="button"
                aria-label="Cerrar"
                onClick={closeBulkModal}
                disabled={bulkUpdating}
                className="p-1 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            {/* Contenido */}
            <div className="py-4">
              {bulkActionType === 'eliminar' ? (
                <div className="space-y-3">
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    ¿Estás seguro de eliminar <span className="font-bold text-red-600 dark:text-red-400">{selectedIds.length}</span> {selectedIds.length === 1 ? 'elemento' : 'elementos'}?
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-500">
                    Esta acción no se puede deshacer.
                  </p>
                </div>
              ) : (
                <>
                  <p className="text-sm text-gray-600 dark:text-gray-400 mb-3">
                    Se actualizarán {selectedIds.length} {selectedIds.length === 1 ? 'elemento' : 'elementos'}.
                  </p>

                  {bulkActionType === 'titulo' && (
                    <input
                      type="text"
                      value={bulkValue}
                      onChange={(e) => setBulkValue(e.target.value)}
                      placeholder="Nuevo título..."
                      className="w-full p-3 rounded-xl bg-gray-50 dark:bg-[#1D1F23] border border-gray-200 dark:border-gray-700 outline-none transition-all dark:text-white text-sm"
                    />
                  )}

                  {bulkActionType === 'categoria' && (
                    <select
                      value={bulkValue}
                      onChange={(e) => setBulkValue(e.target.value)}
                      className="w-full p-3 rounded-xl bg-gray-50 dark:bg-[#1D1F23] border border-gray-200 dark:border-gray-700 outline-none transition-all dark:text-white text-sm"
                    >
                      <option value="">Seleccionar categoría...</option>
                      {CATEGORY_IDS.map((type) => {
                        const categoriaInfo = CATEGORIAS[type];
                        return (
                          <option key={type} value={type}>
                            {categoriaInfo.nombre}
                          </option>
                        );
                      })}
                    </select>
                  )}

                  {bulkActionType === 'visibilidad' && (
                    <select
                      value={bulkValue}
                      onChange={(e) => setBulkValue(e.target.value)}
                      className="w-full p-3 rounded-xl bg-gray-50 dark:bg-[#1D1F23] border border-gray-200 dark:border-gray-700 outline-none transition-all dark:text-white text-sm"
                    >
                      <option value="">Seleccionar visibilidad...</option>
                      <option value="publico">Público</option>
                      <option value="privado">Privado</option>
                      <option value="no-listado">No listado</option>
                    </select>
                  )}

                  {bulkActionType === 'estado' && (
                    <select
                      value={bulkValue}
                      onChange={(e) => setBulkValue(e.target.value)}
                      className="w-full p-3 rounded-xl bg-gray-50 dark:bg-[#1D1F23] border border-gray-200 dark:border-gray-700 outline-none transition-all dark:text-white text-sm"
                    >
                      <option value="">Seleccionar estado...</option>
                      <option value="borrador">Borrador</option>
                      <option value="revision">En Revisión</option>
                      <option value="aceptado">Aceptado</option>
                      <option value="rechazado">Rechazado</option>
                    </select>
                  )}

                </>
              )}
            </div>

            {/* Pie de página con acciones */}
            <div className="pt-3 border-t border-gray-200 dark:border-gray-800 flex items-center gap-3">
              <button
                type="button"
                onClick={closeBulkModal}
                disabled={bulkUpdating}
                className="flex-1 py-2.5 px-4 rounded-xl border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 font-semibold text-sm hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleBulkUpdate}
                disabled={bulkUpdating || (bulkActionType !== 'eliminar' && !bulkValue.trim())}
                className={clsx(
                  "flex flex-1 items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-white font-semibold text-sm transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed",
                  bulkActionType === 'eliminar' ? "bg-red-600 hover:bg-red-700" : "bg-primary-600 hover:bg-primary-700"
                )}
              >
                {bulkUpdating && <InlinePlaceholder size={14} />} {bulkActionType === 'eliminar' ? 'Eliminar' : 'Actualizar'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL DE CRÉDITOS */}
      {editingItem && createPortal(
        <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" onClick={closeCreatorModal}>
          <div role="dialog" aria-modal="true" aria-label="Editar creadores" className="w-full max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl border border-gray-200 bg-white p-5 shadow-2xl dark:border-transparent dark:bg-[#1e1e1e]" onClick={event => event.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-gray-200 pb-3 dark:border-gray-800">
              <h3 className="text-base font-bold text-gray-900 dark:text-white">Editar creadores</h3>
              <button type="button" aria-label="Cerrar" disabled={savingCreators} onClick={closeCreatorModal} className="rounded-lg p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"><X size={20} /></button>
            </div>
            <div className="py-4">
              <CreatorsInput creators={editingCreators} onChange={setEditingCreators} placeholder="Buscar creador..." inlineSuggestions />
            </div>
            <div className="flex items-center gap-3 border-t border-gray-200 pt-3 dark:border-gray-800">
              <button type="button" onClick={closeCreatorModal} disabled={savingCreators} className="flex-1 rounded-xl border border-gray-300 px-4 py-2.5 text-sm font-semibold dark:border-gray-700 dark:text-gray-300">Cancelar</button>
              <button type="button" onClick={saveCreatorModal} disabled={savingCreators || !editingCreators.length} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-50">
                {savingCreators && <InlinePlaceholder size={14} />} Guardar
              </button>
            </div>
          </div>
        </div>, document.body
      )}

    </div>
  );
};

export default ContentTable;
