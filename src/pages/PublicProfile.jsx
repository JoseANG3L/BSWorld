import MobileFilterButton from '../components/MobileFilterButton';
import MobileFilterSheet from '../components/MobileFilterSheet';
import { VisitContext, useVisitState } from '../hooks/useVisitState';
import { useCatalogPageSize, useGridPlaceholderCount } from '../hooks/useCatalogPageSize';
import { useProfileLikedCollections } from '../hooks/useProfileLikedCollections';
import { useProfileLikedServers } from '../hooks/useProfileLikedServers';
import { compareProfileDates } from '../services/profileServerLikes';
import { useProfileAchievements } from '../hooks/useProfileAchievements';
import React, { useState, useEffect, useLayoutEffect, useMemo, useRef, useCallback, useContext, useSyncExternalStore } from 'react';
import { useParams, Link, useNavigate, useLocation } from 'react-router-dom';
import { getContentByCreator, getUserByUsername, getUserLikedContent, getFollowCounts } from '../services/api';
import Card from '../components/Card';
import CollectionCard from '../components/CollectionCard';
import ServerCard from '../components/ServerCard';
import { Calendar, Shield, UserX, Heart, Youtube, Twitter, Instagram, Linkedin, Github, Globe, MessageCircle, Download, Grid, Boxes, Gamepad2, Package, Wrench, User, Search, ChevronDown, Edit3, Settings, X, Eye, Pencil, LibraryBig, Trophy } from 'lucide-react';
import { clsx } from 'clsx';
import FramedAvatar from '../components/FramedAvatar';
import FollowButton from '../components/FollowButton';
import FollowListDialog from '../components/FollowListDialog';
import { useAuth } from '../context/AuthContext';
import { CardGridSkeleton } from '../components/CardSkeleton';
import { PageSkeleton } from '../components/LoadingSkeletons';
import { InlinePlaceholder } from '../components/Placeholder';
import { profileCardGrid, profileCardSizes } from '../components/cardLayout';
import { catalogStamp, isCatalogCurrent, isCatalogVersionCurrent } from '../services/catalog';
import { getTotalDownloads } from '../utils/downloadCount';
import FilterOptionButton, { FilterLeadingIcon } from '../components/FilterOptionButton';
import { getSortFilterIcon, getTypeFilterProps } from '../config/filterIcons';
import ProfileCollections from '../components/ProfileCollections';
import ProfileAchievements from '../components/ProfileAchievements';
import ContentTabs from '../components/ContentTabs';
import InfiniteScrollTrigger from '../components/InfiniteScrollTrigger';
import { collectionEngagementRevision, collectionRevision, getPublishedCollectionStats, subscribeCollectionEngagementRevision, subscribeCollectionRevision } from '../services/collections';

// Cache simple para perfiles
const profileCache = new Map();
const EMPTY_COLLECTION_STATS = { count: 0, vistas: 0, likes: 0 };

function getTabScrollPosition(panel, tabs) {
  const visibleTop = tabs.getBoundingClientRect().bottom;
  const card = Array.from(panel.querySelectorAll('[data-scroll-anchor][data-scroll-stable]')).find(element => {
    const bounds = element.getBoundingClientRect();
    return bounds.bottom > visibleTop && bounds.top < window.innerHeight;
  });
  return { y: window.scrollY, anchor: card ? { id: card.dataset.scrollAnchor, top: card.getBoundingClientRect().top } : null };
}

const capitalizeText = (str) => {
  if (!str) return '';
  if (str === 'coleccion') return 'Colecciones';
  if (str === 'servidor') return 'Servidores';
  const stringValue = str.toString();
  return stringValue.charAt(0).toUpperCase() + stringValue.slice(1).toLowerCase();
};

const PROFILE_SORT_OPTIONS = [
  { val: 'mas_descargas', label: 'Más Descargas' },
  { val: 'mas_vistas', label: 'Más Vistas' },
  { val: 'az', label: 'Nombre (A-Z)' },
  { val: 'za', label: 'Nombre (Z-A)' },
  { val: 'recientes', label: 'Más Recientes' },
  { val: 'antiguos', label: 'Más Antiguos' },
];

const LIKED_SORT_OPTIONS = [
  ...PROFILE_SORT_OPTIONS.slice(0, 2),
  { val: 'mas_likes', label: 'Más Likes' },
  ...PROFILE_SORT_OPTIONS.slice(2),
];

const PublicProfile = () => {
  const { username } = useParams();
  const { user: currentUser } = useAuth();
  return <ProfileContent key={JSON.stringify([username, currentUser?.id, currentUser?.role])} username={username} currentUser={currentUser} />;
};

const ProfileContent = ({ username, currentUser }) => {
  const visit = useContext(VisitContext);
  const navigate = useNavigate();
  const { search, hash, state: locationState } = useLocation();
  const cacheKey = JSON.stringify([username.toLowerCase(), currentUser?.id, currentUser?.role]);
  const [restoredProfile] = useState(() => {
    const saved = visit?.get('public-profile-data');
    return saved?.cacheKey === cacheKey && isCatalogVersionCurrent(saved.stamp) ? saved : null;
  });
  const [profile, setProfile] = useState(restoredProfile?.profile ?? null);
  const [content, setContent] = useState(restoredProfile?.content ?? []);
  const [likedContent, setLikedContent] = useState(restoredProfile?.liked ?? []);
  const [loadingLikes, setLoadingLikes] = useState(restoredProfile?.liked == null);
  const [loading, setLoading] = useState(!restoredProfile);
  const [exists, setExists] = useState(!restoredProfile || Boolean(restoredProfile.profile || restoredProfile.content.length));
  const [followCounts, setFollowCounts] = useVisitState('profile-follow-counts', null);
  const [followListMode, setFollowListMode] = useState(null);
  const [followersListRevision, setFollowersListRevision] = useState(0);
  const [followingRevision, setFollowingRevision] = useState(0);
  const followCountsRequest = useRef(0);
  const profileId = profile?.uid;
  const collectionsVersion = useSyncExternalStore(subscribeCollectionRevision, collectionRevision);
  const collectionEngagementVersion = useSyncExternalStore(subscribeCollectionEngagementRevision, collectionEngagementRevision);
  const [collectionSnapshot, setCollectionSnapshot] = useVisitState('profile-collection-stats', null);
  const collectionStats = !profileId ? EMPTY_COLLECTION_STATS : collectionSnapshot?.profileId === profileId ? collectionSnapshot.stats : null;
  const collectionCount = collectionStats === null ? null : collectionStats?.count;

  useEffect(() => {
    if (!profileId) return;
    const controller = new AbortController();
    getPublishedCollectionStats(profileId, controller.signal).then(stats => {
      if (!controller.signal.aborted) setCollectionSnapshot({ profileId, stats });
    }).catch(error => {
      if (!controller.signal.aborted) {
        console.error('Error cargando estadísticas de colecciones:', error);
        setCollectionSnapshot(previous => previous?.profileId === profileId && previous.stats ? previous : { profileId, stats: undefined });
      }
    });
    return () => controller.abort();
  }, [profileId, collectionsVersion, collectionEngagementVersion, setCollectionSnapshot]);

  const refreshFollowCounts = useCallback(async () => {
    if (!profileId) return;
    const request = ++followCountsRequest.current;
    try {
      const counts = await getFollowCounts(profileId);
      if (request === followCountsRequest.current) setFollowCounts(counts);
    } catch (error) {
      console.error('Error cargando seguidores y seguidos:', error);
      if (request === followCountsRequest.current) {
        setFollowCounts(previous => previous ?? { followers: null, following: null });
      }
    }
  }, [profileId, setFollowCounts]);

  useEffect(() => {
    refreshFollowCounts();
    return () => { followCountsRequest.current += 1; };
  }, [refreshFollowCounts]);

  const linkedTab = new URLSearchParams(search).get('tab') === 'logros' || hash === '#logros' ? 'logros' : 'todos';
  const [activeTab, setActiveTab] = useVisitState('activeTab', linkedTab);
  const [modSearch, setModSearch] = useVisitState('busqueda', '');
  const [modSort, setModSort] = useVisitState('orden', 'recientes');
  const [modTypes, setModTypes] = useVisitState('selectedTypes', []);
  const [likedSearch, setLikedSearch] = useVisitState('likedSearch', '');
  const [likedSort, setLikedSort] = useVisitState('likedSort', 'recientes');
  const [likedTypes, setLikedTypes] = useVisitState('likedTypes', []);
  const isLikesTab = activeTab === 'likes';
  const [busqueda, setBusqueda] = isLikesTab ? [likedSearch, setLikedSearch] : [modSearch, setModSearch];
  const [orden, setOrden] = isLikesTab ? [likedSort, setLikedSort] : [modSort, setModSort];
  const [selectedTypes, setSelectedTypes] = isLikesTab ? [likedTypes, setLikedTypes] : [modTypes, setModTypes];
  const sortOptions = isLikesTab ? LIKED_SORT_OPTIONS : PROFILE_SORT_OPTIONS;
  const likedCollections = useProfileLikedCollections({ profileId, viewerId: currentUser?.id, active: isLikesTab, collectionsVersion });
  const likedServers = useProfileLikedServers({ profileId, active: isLikesTab });
  const likedEntries = useMemo(() => [
    ...likedContent,
    ...likedServers.items,
    ...likedCollections.items.map(collection => ({ ...collection, isCollection: true, tipo: 'coleccion', titulo: collection.title, creado: collection.created_at }))
  ], [likedContent, likedCollections.items, likedServers.items]);
  const likesError = likedCollections.error || likedServers.error;
  const favoriteCounts = [likedContent.length, likedCollections.count, likedServers.count];
  const likesCount = loadingLikes || favoriteCounts.includes(null) ? null
    : favoriteCounts.includes(undefined) ? undefined : favoriteCounts.reduce((sum, count) => sum + count, 0);
  const [visibleListings, setVisibleListings] = useVisitState('profile-visible-listings', {});
  const [tabPositions, setTabPositions] = useVisitState('profile-tab-positions', {});
  const tabsRef = useRef(null);
  const panelRef = useRef(null);
  const pendingScroll = useRef(null);
  const profilePlaceholders = useGridPlaceholderCount('profile');
  const catalogPageSize = useCatalogPageSize();
  const profilePageSize = catalogPageSize < 6 ? 10 : Math.min(10, catalogPageSize - 2);
  const [isTypeDropdownOpen, setIsTypeDropdownOpen] = useState(false);
  const [isOrdenDropdownOpen, setIsOrdenDropdownOpen] = useState(false);
  const [isFiltersModalOpen, setIsFiltersModalOpen] = useState(false);
  
  // Estados temporales para el modal en móvil
  const [tempOrden, setTempOrden] = useState('recientes');
  const [tempSelectedTypes, setTempSelectedTypes] = useState([]);
  
  const ordenDropdownRef = useRef(null);
  const typeDropdownRef = useRef(null);

  useLayoutEffect(() => {
    const position = pendingScroll.current;
    const panel = panelRef.current;
    if (!position || !panel) return;
    pendingScroll.current = null;

    let restoring = true;
    const stop = () => {
      if (!restoring) return;
      restoring = false;
      observer.disconnect();
      mutations.disconnect();
      inputEvents.forEach(event => window.removeEventListener(event, stop));
    };
    const restore = () => {
      if (!restoring) return;
      const anchor = position.anchor && panel.querySelector(`[data-scroll-anchor="${CSS.escape(position.anchor.id)}"]`);
      const target = anchor ? window.scrollY + anchor.getBoundingClientRect().top - position.anchor.top : position.y;
      if (Math.abs(window.scrollY - target) > 1) window.scrollTo({ top: target, behavior: 'instant' });
      if (anchor || !panel.querySelector('[aria-busy="true"], [role="status"][aria-label^="Cargando"]')) stop();
    };
    const observer = new ResizeObserver(restore);
    const mutations = new MutationObserver(restore);
    const inputEvents = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
    observer.observe(panel);
    mutations.observe(panel, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-busy'] });
    inputEvents.forEach(event => window.addEventListener(event, stop, { passive: true }));
    restore();
    return stop;
  }, [activeTab]);

  // Verificar si el usuario en sesión es el dueño de este perfil
  const isOwnProfile = useMemo(() => {
    if (!currentUser || !profile) return false;
    return currentUser.id === profile.uid || currentUser.username?.toLowerCase() === username?.toLowerCase();
  }, [currentUser, profile, username]);

  const achievements = useProfileAchievements(profileId, `${collectionsVersion}:${collectionEngagementVersion}:${followersListRevision}:${followingRevision}`);

  const handleFollowChange = (following, targetUserId = profileId) => {
    const metric = targetUserId === profileId ? 'followers' : isOwnProfile ? 'following' : null;
    if (!metric) return;

    setFollowCounts(previous => previous?.[metric] == null ? previous : {
      ...previous,
      [metric]: Math.max(0, previous[metric] + (following ? 1 : -1))
    });
    if (metric === 'followers') setFollowersListRevision(previous => previous + 1);
    else setFollowingRevision(previous => previous + 1);
    return refreshFollowCounts();
  };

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


  // Abrir modal e inicializar estados temporales
  const handleOpenFiltersModal = () => {
    setTempOrden(orden);
    setTempSelectedTypes(selectedTypes);
    setIsFiltersModalOpen(true);
  };

  // Tipos disponibles
  const availableTypes = useMemo(() => {
    const types = new Set((isLikesTab ? likedEntries : content).map(item => item.tipo));
    if (isLikesTab && selectedTypes.includes('servidor')) types.add('servidor');
    return [...types].filter(Boolean);
  }, [content, isLikesTab, likedEntries, selectedTypes]);

  // Función para formatear números con K/M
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

  // Calcular estadísticas totales
  const totalStats = useMemo(() => {
    const totalLikes = content.reduce((acc, item) => acc + (Number(item.likes_count) || 0), 0);
    const totalDescargas = content.reduce((acc, item) => acc + getTotalDownloads(item.descargas), 0);
    const totalVistas = content.reduce((acc, item) => acc + (Number(item.vistas) || 0), 0);
    
    return {
      likes: collectionStats == null ? collectionStats : totalLikes + collectionStats.likes,
      descargas: totalDescargas,
      vistas: collectionStats == null ? collectionStats : totalVistas + collectionStats.vistas
    };
  }, [content, collectionStats]);

  const renderStat = value => value === null ? <InlinePlaceholder size={14} width={28} /> : value === undefined ? '—' : formatNumber(value);

  useEffect(() => {
    let active = true;
    const shared = profileCache.get(cacheKey);
    const cached = isCatalogVersionCurrent(restoredProfile?.stamp) ? restoredProfile
      : isCatalogCurrent(shared?.stamp) ? shared : null;
    if (cached) {
      setProfile(cached.profile);
      setContent(cached.content);
      setLikedContent(cached.liked ?? []);
      setExists(Boolean(cached.profile || cached.content.length));
      setLoadingLikes(cached.liked == null);
      setLoading(false);
      visit?.set('public-profile-data', { ...cached, cacheKey });
    } else {
      setLoading(true);
      setLoadingLikes(true);
      setLikedContent([]);
    }
    async function loadProfile() {
      try {
        const profileRequest = getUserByUsername(username, { refresh: true });
        const contentRequest = cached ? null : getContentByCreator(username);
        const profile = await profileRequest;
        if (!active) return;

        if (profile?.nombre && profile.nombre !== username) {
          active = false;
          navigate({ pathname: `/u/${encodeURIComponent(profile.nombre)}`, search, hash }, { replace: true, state: locationState });
          return;
        }

        const sameProfile = cached && cached.profile?.uid === profile?.uid;
        const content = sameProfile ? cached.content : await (contentRequest ?? getContentByCreator(username));
        if (!active) return;

        const stamp = sameProfile ? cached.stamp : catalogStamp();
        let liked = sameProfile ? cached.liked : null;
        setProfile(profile);
        setContent(content);
        setExists(Boolean(profile || content.length));
        setLoading(false);
        setLikedContent(liked ?? []);
        setLoadingLikes(liked == null);
        if (isCatalogVersionCurrent(stamp)) {
          visit?.set('public-profile-data', { cacheKey, profile, content, liked, stamp });
        }

        if (liked == null) {
          const likes = profile?.uid ? await getUserLikedContent(profile.uid) : [];
          if (!active) return;
          liked = likes.map(row => row.content).filter(Boolean);
        }
        setLikedContent(liked);
        const snapshot = { cacheKey, profile, content, liked, stamp };
        if (isCatalogVersionCurrent(stamp)) visit?.set('public-profile-data', snapshot);
        if (isCatalogCurrent(stamp)) {
          if (profileCache.size >= 30) profileCache.delete(profileCache.keys().next().value);
          profileCache.set(cacheKey, snapshot);
        }
      } catch (error) {
        console.error('Error cargando el perfil:', error);
      } finally {
        if (active) {
          setLoading(false);
          setLoadingLikes(false);
        }
      }
    }
    loadProfile();
    return () => { active = false; };
  }, [username, cacheKey, restoredProfile, visit, navigate, search, hash, locationState]);

  // Actualizar perfil localmente cuando el usuario actual cambia sus datos y es su propio perfil
  useEffect(() => {
    if (isOwnProfile && currentUser) {
      setProfile(prev => ({
        ...prev,
        username: currentUser.username,
        avatar: currentUser.avatar,
        banner: currentUser.banner
      }));
    }
  }, [currentUser, isOwnProfile]);

  // --- LÓGICA DE FILTRADO ---
  const filteredContent = useMemo(() => {
    if (activeTab === 'colecciones' || activeTab === 'logros') return [];
    // Determinar qué contenido usar según el tab activo
    let sourceContent = activeTab === 'likes' ? likedEntries : content;
    
    let resultado = sourceContent.filter(item => {
      if (activeTab === 'todos' || activeTab === 'likes') return true;
      return item.tipo === activeTab;
    });

    // Filtrar por tipos seleccionados
    if (selectedTypes.length > 0) {
      const typesInLowerCase = selectedTypes.map(t => t.toString().toLowerCase());
      resultado = resultado.filter(item => {
        const itemType = item.tipo?.toString().toLowerCase();
        return itemType && typesInLowerCase.includes(itemType);
      });
    }

    if (busqueda) {
      const lowerBusqueda = busqueda.toLowerCase();
      resultado = resultado.filter(item => {
        const matchTitle = item.titulo?.toLowerCase().includes(lowerBusqueda);
        const matchTags = item.tags?.some(tag => tag.toLowerCase().includes(lowerBusqueda));
        const matchCollection = item.isCollection && (item.description?.toLowerCase().includes(lowerBusqueda) || item.owner_name?.toLowerCase().includes(lowerBusqueda));
        return matchTitle || matchTags || matchCollection;
      });
    }

    resultado.sort((a, b) => {
      if (orden === 'recientes' || orden === 'antiguos') return compareProfileDates(a, b, orden === 'recientes');
      if (orden === 'az') return a.titulo.localeCompare(b.titulo);
      if (orden === 'za') return b.titulo.localeCompare(a.titulo);
      if (orden === 'mas_vistas') return (b.vistas || 0) - (a.vistas || 0);
      if (orden === 'mas_likes') return (b.likes_count || 0) - (a.likes_count || 0);
      if (orden === 'mas_descargas') {
        return getTotalDownloads(b.descargas) - getTotalDownloads(a.descargas);
      }
      return 0;
    });

    return resultado;
  }, [content, likedEntries, activeTab, busqueda, orden, selectedTypes]);

  const listingKey = JSON.stringify([activeTab, busqueda, orden, selectedTypes]);
  const visibleListing = visibleListings[activeTab];
  const visiblePages = visibleListing?.filterKey === listingKey ? visibleListing.pages : 1;
  const visibleContent = filteredContent.slice(0, visiblePages * profilePageSize);

  if (loading) return <PageSkeleton variant="profile" label="Cargando perfil" />;

  if (!exists) return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4 animate-fade-in-up">
        <div className="bg-gray-100 dark:bg-[#1D1F23] p-8 rounded-full mb-6">
           <UserX size={64} className="text-gray-400"/>
        </div>
        <h2 className="text-3xl font-bold text-gray-900 dark:text-white">Usuario no encontrado</h2>
    </div>
  );

  const displayAvatar = profile?.imagen || profile?.avatar; 
  const joinDate = profile?.createdat 
    ? new Date(profile.createdat).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' }) 
    : 'N/A';

  const tabs = [
    { id: 'todos', label: 'Mods', icon: Grid, count: content.length },
    { id: 'colecciones', label: 'Colecciones', icon: LibraryBig, count: profileId ? collectionCount : 0 },
    { id: 'likes', label: 'Me gusta', icon: Heart, count: likesCount },
    { id: 'logros', label: 'Logros', icon: Trophy, count: achievements.count },
  ];

  const selectTab = id => {
    if (id === activeTab) return;
    const position = getTabScrollPosition(panelRef.current, tabsRef.current);
    setTabPositions(previous => ({ ...previous, [activeTab]: position }));
    pendingScroll.current = tabPositions[id] ?? { y: 0, anchor: null };
    setActiveTab(id);
    setIsTypeDropdownOpen(false);
    setIsOrdenDropdownOpen(false);
    setIsFiltersModalOpen(false);
  };

  return (
    <div className="flex flex-col p-2 md:p-4 animate-fade-in-up" style={{ animationDuration: '200ms' }}>
      
      {/* El efecto exterior del marco sobresale un 18% del avatar. */}
      <div className="flex flex-col md:flex-row items-center gap-2 md:gap-4 md:text-left justify-center md:justify-between mb-2 md:mb-6 px-1 md:px-4 pt-1 md:pt-2">
        {/* AVATAR, NOMBRE, FECHA Y REDES IZQUIERDA */}
        <div className="flex-1 flex flex-row items-start text-left gap-3 md:gap-6 min-w-0">
            {/* AVATAR */}
            <div className="relative group shrink-0 items-center text-center">
              <FramedAvatar key={profileId ?? username} animateFrame avatar={displayAvatar} name={username} userId={profileId} initialFrame={profile?.frame} className="w-14 h-14 md:w-32 md:h-32" />
              {profile?.role === 'admin' && (
                  <div className="absolute bottom-0 right-0 z-[2] bg-yellow-400 text-yellow-900 p-0.5 md:p-1 rounded-full border-2 border-white dark:border-[#121212]" title="Admin">
                      <Shield size={10} className="md:w-3 md:h-3" fill="currentColor" />
                  </div>
              )}
            </div>

            {/* NOMBRE, FECHA Y REDES */}
            <div className="flex flex-col min-w-0 flex-1 items-start">
                <div className="w-full flex items-center justify-between md:justify-start gap-2">
                    <h1 className="text-xl md:text-3xl font-black text-gray-900 dark:text-white truncate">
                      {username}
                    </h1>
                    
                    {/* BOTÓN EDITAR PERFIL */}
                    {isOwnProfile && (
                      <Link
                        to="/configuracion"
                        className="inline-flex items-center justify-center w-7 h-7 md:w-8 md:h-8 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-800 text-gray-800 dark:text-gray-200 transition-colors border border-gray-300 dark:border-gray-700 shrink-0"
                      >
                        <Pencil size={16} />
                      </Link>
                    )}
                    {!isOwnProfile && profileId && <FollowButton targetUserId={profileId} size="sm" onChange={handleFollowChange} />}
                </div>
                
                {/* FECHA DE MIEMBRO */}
                <div className="mt-0 md:mt-2 text-[10px] md:text-xs text-gray-500 dark:text-gray-400">
                    Miembro desde {joinDate}
                </div>

                {profileId && (
                  <div aria-live="polite" className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500 dark:text-gray-400 md:mt-2 md:gap-x-4 md:text-sm">
                    <button type="button" aria-haspopup="dialog" aria-expanded={followListMode === 'followers'} onClick={() => setFollowListMode('followers')}
                      className="inline-flex items-center gap-1 rounded-sm transition-colors hover:text-primary-600 hover:underline focus-visible:outline-primary-500 dark:hover:text-primary-400">
                      <strong className="font-bold tabular-nums text-gray-900 dark:text-white">
                        {followCounts ? followCounts.followers?.toLocaleString('es-ES') ?? '—' : <InlinePlaceholder size={14} width={24} />}
                      </strong>
                      Seguidores
                    </button>
                    <button type="button" aria-haspopup="dialog" aria-expanded={followListMode === 'following'} onClick={() => setFollowListMode('following')}
                      className="inline-flex items-center gap-1 rounded-sm transition-colors hover:text-primary-600 hover:underline focus-visible:outline-primary-500 dark:hover:text-primary-400">
                      <strong className="font-bold tabular-nums text-gray-900 dark:text-white">
                        {followCounts ? followCounts.following?.toLocaleString('es-ES') ?? '—' : <InlinePlaceholder size={14} width={24} />}
                      </strong>
                      Seguidos
                    </button>
                  </div>
                )}

                {/* DESCRIPCIÓN */}
                {profile?.descripcion && (
                    <div className="mt-1 md:mt-2 text-xs md:text-sm text-gray-800 dark:text-gray-200 md:line-clamp-2">
                        {profile.descripcion}
                    </div>
                )}

                {/* REDES SOCIALES */}
                <div className="flex items-center gap-1.5 md:gap-2 mt-1 md:mt-2.5 flex-wrap">
                    {profile?.youtube && (
                        <a href={profile.youtube} target="_blank" rel="noopener noreferrer" aria-label="YouTube" className="w-7 h-7 md:w-8 md:h-8 flex items-center justify-center rounded-full bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 hover:bg-red-200 dark:hover:bg-red-900/50 transition-colors">
                            <Youtube size={14} className="md:w-[18px] md:h-[18px]" />
                        </a>
                    )}
                    {profile?.twitter && (
                        <a href={profile.twitter} target="_blank" rel="noopener noreferrer" aria-label="Twitter" className="w-7 h-7 md:w-8 md:h-8 flex items-center justify-center rounded-full bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 hover:bg-blue-200 dark:hover:bg-blue-900/50 transition-colors">
                            <Twitter size={14} className="md:w-[18px] md:h-[18px]" />
                        </a>
                    )}
                    {profile?.instagram && (
                        <a href={profile.instagram} target="_blank" rel="noopener noreferrer" aria-label="Instagram" className="w-7 h-7 md:w-8 md:h-8 flex items-center justify-center rounded-full bg-pink-100 dark:bg-pink-900/30 text-pink-600 dark:text-pink-400 hover:bg-pink-200 dark:hover:bg-pink-900/50 transition-colors">
                            <Instagram size={14} className="md:w-[18px] md:h-[18px]" />
                        </a>
                    )}
                    {profile?.linkedin && (
                        <a href={profile.linkedin} target="_blank" rel="noopener noreferrer" aria-label="LinkedIn" className="w-7 h-7 md:w-8 md:h-8 flex items-center justify-center rounded-full bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 hover:bg-blue-200 dark:hover:bg-blue-900/50 transition-colors">
                            <Linkedin size={14} className="md:w-[18px] md:h-[18px]" />
                        </a>
                    )}
                    {profile?.github && (
                        <a href={profile.github} target="_blank" rel="noopener noreferrer" aria-label="GitHub" className="w-7 h-7 md:w-8 md:h-8 flex items-center justify-center rounded-full bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors">
                            <Github size={14} className="md:w-[18px] md:h-[18px]" />
                        </a>
                    )}
                    {profile?.discord && (
                        <a href={profile.discord} target="_blank" rel="noopener noreferrer" aria-label="Discord" className="w-7 h-7 md:w-8 md:h-8 flex items-center justify-center rounded-full bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-200 dark:hover:bg-indigo-900/50 transition-colors">
                            <MessageCircle size={14} className="md:w-[18px] md:h-[18px]" />
                        </a>
                    )}
                    {profile?.website && (
                        <a href={profile.website} target="_blank" rel="noopener noreferrer" aria-label="Sitio web" className="w-7 h-7 md:w-8 md:h-8 flex items-center justify-center rounded-full bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400 hover:bg-purple-200 dark:hover:bg-purple-900/50 transition-colors">
                            <Globe size={14} className="md:w-[18px] md:h-[18px]" />
                        </a>
                    )}
                </div>
            </div>
        </div>

        {/* ESTADÍSTICAS */}
        <div className="w-full md:w-auto flex items-center justify-around md:justify-start mt-0.5 md:mt-0 mb-1 md:mb-0 gap-2 md:gap-8 shrink-0 ">
            <div className="flex items-center md:flex-col gap-1 md:gap-0">
                <Eye size={14} className="md:w-[22px] md:h-[22px] text-green-500 md:mb-1" />
                <span className="font-bold text-gray-900 dark:text-white text-sm md:text-xl">{renderStat(totalStats.vistas)}</span>
                <span className="text-[9px] md:text-[11px] uppercase text-gray-500 dark:text-gray-400 font-medium">Vistas</span>
            </div>
            <div className="flex items-center md:flex-col gap-1 md:gap-0">
                <Download size={14} className="md:w-[22px] md:h-[22px] text-blue-500 md:mb-1" />
                <span className="font-bold text-gray-900 dark:text-white text-sm md:text-xl">{formatNumber(totalStats.descargas)}</span>
                <span className="text-[9px] md:text-[11px] uppercase text-gray-500 dark:text-gray-400 font-medium">Descargas</span>
            </div>
            <div className="flex items-center md:flex-col gap-1 md:gap-0">
                <Heart size={14} className="md:w-[22px] md:h-[22px] text-red-500 md:mb-1" />
                <span className="font-bold text-gray-900 dark:text-white text-sm md:text-xl">{renderStat(totalStats.likes)}</span>
                <span className="text-[9px] md:text-[11px] uppercase text-gray-500 dark:text-gray-400 font-medium">Likes</span>
            </div>
        </div>
      </div>

      {profileId && followListMode && (
        <FollowListDialog
          key={followListMode}
          profileId={profileId}
          mode={followListMode}
          total={followCounts?.[followListMode]}
          ownProfile={isOwnProfile}
          refreshKey={followListMode === 'followers' ? followersListRevision : 0}
          onClose={() => setFollowListMode(null)}
          onFollowChange={handleFollowChange}
        />
      )}

      {/* SECCIÓN 2: TABS */}
      <div ref={tabsRef} data-profile-tabs className="sticky top-[var(--sticky-header-height,0px)] z-30 -mx-2 mb-2 bg-white px-2 pt-1.5 shadow-sm dark:bg-dark-bg dark:shadow-black/30 md:-mx-4 md:mb-4 md:px-4 motion-safe:max-lg:transition-[top] motion-safe:max-lg:duration-200 motion-safe:max-lg:ease-out">
        <ContentTabs tabs={tabs} active={activeTab} onChange={selectTab} label="Contenido del perfil" idPrefix="profile-tab" panelId="profile-content-panel" />
      </div>

      <div ref={panelRef} id="profile-content-panel" role="tabpanel" aria-labelledby={`profile-tab-${activeTab}`} className="isolate">
      {activeTab === 'colecciones' ? (
        <ProfileCollections profileId={profileId} own={isOwnProfile} revision={collectionsVersion} count={collectionCount} />
      ) : activeTab === 'logros' ? (
        <ProfileAchievements profileId={profileId} own={isOwnProfile} achievements={achievements} />
      ) : (
        <>
      {/* SECCIÓN 3: BARRA DE BÚSQUEDA Y ORDENAMIENTO */}
      <div className="mb-2 md:mb-4 flex flex-row gap-2 md:gap-3 items-start md:items-center">
          {/* Búsqueda */}
          <div className="relative w-full md:flex-1">
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input 
              type="text" 
              placeholder={isLikesTab ? 'Buscar en Me gusta...' : 'Buscar por título o etiquetas...'}
              value={busqueda} 
              onChange={(e) => setBusqueda(e.target.value)} 
              className="w-full pl-10 pr-4 py-2.5 h-10 rounded-xl bg-white dark:bg-[#222529] border border-gray-300 dark:border-transparent text-gray-700 dark:text-gray-200 outline-none transition-all text-sm"
            />
          </div>

          {/* Botón para abrir modal de filtros en móvil */}
          <div className="md:hidden">
            <MobileFilterButton open={isFiltersModalOpen} onClick={handleOpenFiltersModal} active={selectedTypes.length > 0 || orden !== 'recientes'} />
          </div>

          {/* Filtro de tipos (Desktop) */}
          {availableTypes.length > 0 && (
            <div className="hidden md:block relative w-full md:w-auto" ref={typeDropdownRef}>
              <div className="relative w-full md:w-56 lg:w-64">
                <FilterLeadingIcon {...getTypeFilterProps(selectedTypes.length === 1 ? selectedTypes[0] : null)} />
                <button
                  type="button"
                  aria-expanded={isTypeDropdownOpen}
                  onClick={() => { setIsTypeDropdownOpen(!isTypeDropdownOpen); setIsOrdenDropdownOpen(false); }}
                  className="w-full pl-10 pr-10 py-2.5 h-10 rounded-xl bg-white dark:bg-[#222529] border border-gray-300 dark:border-transparent text-gray-700 dark:text-gray-200 focus:ring-1 focus:ring-primary-500 focus:border-primary-500 outline-none appearance-none cursor-pointer transition-all text-sm font-medium text-left"
                >
                  <span className="truncate block">
                    {selectedTypes.length === 0 
                      ? 'Todos los tipos' 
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
                    <FilterOptionButton {...getTypeFilterProps(null)} selected={selectedTypes.length === 0}
                      onClick={() => { setSelectedTypes([]); setIsTypeDropdownOpen(false); }}
                    >
                      Todos los tipos
                    </FilterOptionButton>
                    {availableTypes.map((type) => (
                      <FilterOptionButton
                        key={type}
                        {...getTypeFilterProps(type)}
                        selected={selectedTypes.includes(type)}
                        onClick={() => setSelectedTypes(prev => 
                          prev.includes(type) ? prev.filter(t => t !== type) : [...prev, type]
                        )}
                      >
                        {capitalizeText(type)}
                      </FilterOptionButton>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Ordenamiento (Desktop) */}
          <div className="hidden md:flex items-center gap-2 w-full md:w-auto" ref={ordenDropdownRef}>
            <div className="relative w-full md:w-56 lg:w-64">
              <FilterLeadingIcon icon={getSortFilterIcon(orden)} />
              <button 
                type="button" 
                aria-expanded={isOrdenDropdownOpen}
                onClick={() => { setIsOrdenDropdownOpen(!isOrdenDropdownOpen); setIsTypeDropdownOpen(false); }}
                className="w-full pl-10 pr-10 py-2.5 h-10 rounded-xl bg-white dark:bg-[#222529] border border-gray-300 dark:border-transparent text-gray-700 dark:text-gray-200 focus:ring-1 focus:ring-primary-500 focus:border-primary-500 outline-none appearance-none cursor-pointer transition-all text-sm font-medium text-left"
              >
                <span className="truncate block">
                  {sortOptions.find(option => option.val === orden)?.label || 'Más Recientes'}
                </span>
              </button>
              <ChevronDown size={16} className={clsx("absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none transition-transform duration-200", isOrdenDropdownOpen && "rotate-180")} />

              {isOrdenDropdownOpen && (
                <div className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-[#1D1F23] border border-gray-300 dark:border-0 rounded-xl shadow-lg z-50 p-1">
                  <div className="flex flex-col gap-0.5">
                    {sortOptions.map((opt) => (
                      <FilterOptionButton
                        key={opt.val}
                        icon={getSortFilterIcon(opt.val)}
                        selected={orden === opt.val}
                        onClick={() => { setOrden(opt.val); setIsOrdenDropdownOpen(false); }} 
                      >
                        {opt.label}
                      </FilterOptionButton>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
      </div>

      {/* SECCIÓN 3: CONTENIDO */}
      {isLikesTab && likedCollections.error && <div role="alert" className="mb-3 flex items-center justify-between gap-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-400">
        <span>No se pudieron cargar las colecciones que le gustan a este usuario.</span>
        <button type="button" onClick={likedCollections.retry} className="shrink-0 font-semibold underline">Reintentar</button>
      </div>}
      {isLikesTab && (likedServers.error || likedServers.liveError) && <div role="status" className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
        {likedServers.error ? 'No se pudieron cargar los servidores favoritos. Reintentando automáticamente…' : 'No se pudieron actualizar los servidores en vivo. Reintentando automáticamente…'}
      </div>}
      {isLikesTab && (loadingLikes || likedCollections.loading || likedServers.loading) ? <CardGridSkeleton className={profileCardGrid} count={profilePlaceholders} /> : filteredContent.length > 0 ? (
        <>
          <div className={profileCardGrid}>
          {visibleContent.map((item) => (
              item.server ? <ServerCard key={`server-${item.id}`} server={item.server} />
                : item.isCollection ? <CollectionCard key={`collection-${item.id}`} collection={item} /> : <Card key={`mod-${item.id}`} {...item} imageSizes={profileCardSizes} />
          ))}
          </div>
          <InfiniteScrollTrigger enabled={visibleContent.length < filteredContent.length && !isFiltersModalOpen && !followListMode}
            onLoadMore={() => setVisibleListings(previous => ({ ...previous,
              [activeTab]: { filterKey: listingKey, pages: previous[activeTab]?.filterKey === listingKey ? previous[activeTab].pages + 1 : 2 }
            }))}
            cursor={`${listingKey}:${visibleContent.length}:${profilePageSize}`} />
        </>
      ) : isLikesTab && likedServers.error && !likedEntries.length ? null : (
        <div className="flex flex-col items-center justify-center py-20 text-gray-400 dark:text-gray-600">
          {activeTab === 'likes' ? (
            <>
              <Heart size={48} className="mb-4 opacity-20" />
              <p className="text-lg font-medium">
                {likedEntries.length === 0 && !likesError ? isOwnProfile ? 'Aún no has dado Me gusta a mods, colecciones o servidores' : 'Este usuario aún no ha dado Me gusta a mods, colecciones o servidores' : 'No se encontraron resultados'}
              </p>
              <p className="text-sm">
                {likedEntries.length === 0 && !likesError && isOwnProfile ? 'Explora el contenido y marca tus favoritos.' : likedEntries.length > 0 ? 'Intenta con otro término de búsqueda.' : ''}
              </p>
            </>
          ) : (
            <>
              <Search size={48} className="mb-4 opacity-20" />
              <p className="text-lg font-medium">No se encontraron resultados</p>
              <p className="text-sm">Intenta con otro término de búsqueda o limpiando filtros.</p>
            </>
          )}
        </div>
      )}

      {/* MODAL DE FILTROS EN MÓVIL */}
      {isFiltersModalOpen && (
        <MobileFilterSheet onClose={() => setIsFiltersModalOpen(false)} onApply={() => {
          setOrden(tempOrden);
          setSelectedTypes(tempSelectedTypes);
          setIsFiltersModalOpen(false);
        }}>
          {/* Sección: Ordenar por */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">
              Ordenar por
            </label>
            <div className="grid grid-cols-2 gap-2">
              {sortOptions.map((opt) => (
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
          {availableTypes.length > 0 && (
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">
                Tipos de Contenido
              </label>
              <div className="flex flex-wrap gap-2">
                <FilterOptionButton variant="pill" {...getTypeFilterProps(null)} selected={tempSelectedTypes.length === 0}
                  onClick={() => setTempSelectedTypes([])}
                >
                  Todos los tipos
                </FilterOptionButton>

                {availableTypes.map((type) => {
                  const isSelected = tempSelectedTypes.includes(type);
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
                      {capitalizeText(type)}
                    </FilterOptionButton>
                  );
                })}
              </div>
            </div>
          )}
        </MobileFilterSheet>
      )}
        </>
      )}
      </div>
    </div>
  );
};

export default PublicProfile;
