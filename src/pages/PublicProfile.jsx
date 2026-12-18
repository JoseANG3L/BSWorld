import MobileFilterButton from '../components/MobileFilterButton';
import MobileFilterSheet from '../components/MobileFilterSheet';
import { useVisitState } from '../hooks/useVisitState';
import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { getContentByCreator, getUserByUsername, getUserLikedContent, getFollowCounts } from '../services/api';
import Card from '../components/Card';
import { Calendar, Shield, UserX, Heart, Youtube, Twitter, Instagram, Linkedin, Github, Globe, MessageCircle, Download, Grid, Boxes, Gamepad2, Package, Wrench, User, Search, ChevronDown, ArrowUpDown, Edit3, Settings, Filter, X, Check, Eye, Pencil } from 'lucide-react';
import { clsx } from 'clsx';
import AvatarRenderer from '../components/AvatarRenderer';
import FollowButton from '../components/FollowButton';
import FollowListDialog from '../components/FollowListDialog';
import { useAuth } from '../context/AuthContext';
import { CardGridSkeleton } from '../components/CardSkeleton';
import { PageSkeleton } from '../components/LoadingSkeletons';
import { InlinePlaceholder } from '../components/Placeholder';
import { profileCardGrid } from '../components/cardLayout';
import { catalogStamp, isCatalogCurrent } from '../services/catalog';
import { getTotalDownloads } from '../utils/downloadCount';

// Cache simple para perfiles
const profileCache = new Map();

const capitalizeText = (str) => {
  if (!str) return '';
  const stringValue = str.toString();
  return stringValue.charAt(0).toUpperCase() + stringValue.slice(1).toLowerCase();
};

const PublicProfile = () => {
  const { username } = useParams();
  const { user: currentUser } = useAuth();
  return <ProfileContent key={JSON.stringify([username, currentUser?.id, currentUser?.role])} username={username} currentUser={currentUser} />;
};

const ProfileContent = ({ username, currentUser }) => {
  
  const [profile, setProfile] = useState(null);
  const [content, setContent] = useState([]);
  const [likedContent, setLikedContent] = useState([]);
  const [loadingLikes, setLoadingLikes] = useState(true);
  const [loading, setLoading] = useState(true);
  const [exists, setExists] = useState(true);
  const [followCounts, setFollowCounts] = useState(null);
  const [followListMode, setFollowListMode] = useState(null);
  const [followersListRevision, setFollowersListRevision] = useState(0);
  const followCountsRequest = useRef(0);
  const profileId = profile?.uid;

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
  }, [profileId]);

  useEffect(() => {
    refreshFollowCounts();
    return () => { followCountsRequest.current += 1; };
  }, [refreshFollowCounts]);

  const [busqueda, setBusqueda] = useVisitState('busqueda', '');
  const [orden, setOrden] = useVisitState('orden', 'recientes');
  const [activeTab, setActiveTab] = useVisitState('activeTab', 'todos');
  const [selectedTypes, setSelectedTypes] = useVisitState('selectedTypes', []);
  const [isTypeDropdownOpen, setIsTypeDropdownOpen] = useState(false);
  const [isOrdenDropdownOpen, setIsOrdenDropdownOpen] = useState(false);
  const [isFiltersModalOpen, setIsFiltersModalOpen] = useState(false);
  
  // Estados temporales para el modal en móvil
  const [tempOrden, setTempOrden] = useState('recientes');
  const [tempSelectedTypes, setTempSelectedTypes] = useState([]);
  
  const ordenDropdownRef = useRef(null);
  const typeDropdownRef = useRef(null);

  // Verificar si el usuario en sesión es el dueño de este perfil
  const isOwnProfile = useMemo(() => {
    if (!currentUser || !profile) return false;
    return currentUser.id === profile.uid || currentUser.username?.toLowerCase() === username?.toLowerCase();
  }, [currentUser, profile, username]);

  const handleFollowChange = (following, targetUserId = profileId) => {
    const metric = targetUserId === profileId ? 'followers' : isOwnProfile ? 'following' : null;
    if (!metric) return;

    setFollowCounts(previous => previous?.[metric] == null ? previous : {
      ...previous,
      [metric]: Math.max(0, previous[metric] + (following ? 1 : -1))
    });
    if (metric === 'followers') setFollowersListRevision(previous => previous + 1);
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
    const types = [...new Set(content.map(item => item.tipo))];
    return types.filter(Boolean);
  }, [content]);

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
    const totalLikes = content.reduce((acc, item) => acc + (item.likes_count || 0), 0);
    const totalDescargas = content.reduce((acc, item) => acc + getTotalDownloads(item.descargas), 0);
    const totalVistas = content.reduce((acc, item) => acc + (item.vistas || 0), 0);
    
    return {
      likes: totalLikes,
      descargas: totalDescargas,
      vistas: totalVistas
    };
  }, [content]);

  useEffect(() => {
    let active = true;
    const cacheKey = JSON.stringify([username.toLowerCase(), currentUser?.id, currentUser?.role]);
    const cached = profileCache.get(cacheKey);
    if (isCatalogCurrent(cached?.stamp)) {
      setProfile(cached.profile);
      setContent(cached.content);
      setLikedContent(cached.liked);
      setExists(Boolean(cached.profile || cached.content.length));
      setLoadingLikes(false);
      setLoading(false);
      return;
    }

    setLoading(true);
    setLoadingLikes(true);
    setLikedContent([]);
    const stamp = catalogStamp();
    async function loadProfile() {
      try {
        const [profile, content] = await Promise.all([getUserByUsername(username), getContentByCreator(username)]);
        if (!active) return;
        setProfile(profile);
        setContent(content);
        setExists(Boolean(profile || content.length));
        setLoading(false);

        const likes = profile?.uid ? await getUserLikedContent(profile.uid) : [];
        if (!active) return;
        const liked = likes.map(row => row.content).filter(Boolean);
        setLikedContent(liked);
        if (isCatalogCurrent(stamp)) {
          if (profileCache.size >= 30) profileCache.delete(profileCache.keys().next().value);
          profileCache.set(cacheKey, { profile, content, liked, stamp });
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
  }, [username, currentUser?.id, currentUser?.role]);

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
    // Determinar qué contenido usar según el tab activo
    let sourceContent = activeTab === 'likes' ? likedContent : content;
    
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
        return matchTitle || matchTags;
      });
    }

    resultado.sort((a, b) => {
      if (orden === 'recientes') return new Date(b.creado) - new Date(a.creado);
      if (orden === 'antiguos') return new Date(a.creado) - new Date(b.creado);
      if (orden === 'az') return a.titulo.localeCompare(b.titulo);
      if (orden === 'za') return b.titulo.localeCompare(a.titulo);
      if (orden === 'mas_vistas') return (b.vistas || 0) - (a.vistas || 0);
      if (orden === 'mas_descargas') {
        return getTotalDownloads(b.descargas) - getTotalDownloads(a.descargas);
      }
      return 0;
    });

    return resultado;
  }, [content, likedContent, activeTab, busqueda, orden, selectedTypes]);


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


  return (
    <div className="flex flex-col p-2 md:p-4 animate-fade-in-up" style={{ animationDuration: '200ms' }}>
      
      {/* SECCIÓN 1: PERFIL */}
      <div className="flex flex-col md:flex-row items-center gap-2 md:gap-4 md:text-left justify-center md:justify-between mb-2 md:mb-6 px-1 md:px-4">
        {/* AVATAR, NOMBRE, FECHA Y REDES IZQUIERDA */}
        <div className="flex-1 flex flex-row items-start text-left gap-3 md:gap-6 min-w-0">
            {/* AVATAR */}
            <div className="relative group shrink-0 items-center text-center">
              <div className="w-14 h-14 md:w-32 md:h-32 rounded-full shadow-lg overflow-hidden">
                  <AvatarRenderer avatar={displayAvatar} name={username} /> 
              </div>
              {profile?.role === 'admin' && (
                  <div className="absolute bottom-0 right-0 bg-yellow-400 text-yellow-900 p-0.5 md:p-1 rounded-full border-2 border-white dark:border-[#121212]" title="Admin">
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
                <span className="font-bold text-gray-900 dark:text-white text-sm md:text-xl">{formatNumber(totalStats.vistas)}</span>
                <span className="text-[9px] md:text-[11px] uppercase text-gray-500 dark:text-gray-400 font-medium">Vistas</span>
            </div>
            <div className="flex items-center md:flex-col gap-1 md:gap-0">
                <Download size={14} className="md:w-[22px] md:h-[22px] text-blue-500 md:mb-1" />
                <span className="font-bold text-gray-900 dark:text-white text-sm md:text-xl">{formatNumber(totalStats.descargas)}</span>
                <span className="text-[9px] md:text-[11px] uppercase text-gray-500 dark:text-gray-400 font-medium">Descargas</span>
            </div>
            <div className="flex items-center md:flex-col gap-1 md:gap-0">
                <Heart size={14} className="md:w-[22px] md:h-[22px] text-red-500 md:mb-1" />
                <span className="font-bold text-gray-900 dark:text-white text-sm md:text-xl">{formatNumber(totalStats.likes)}</span>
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
      <div className="mb-2 md:mb-4">
        <div className="flex w-full md:w-auto border-b border-gray-200 dark:border-gray-700">
          <button
            onClick={() => setActiveTab('todos')}
            className={clsx(
              "flex-1 md:flex-none pb-3 px-2 md:px-14 text-sm font-semibold transition-all duration-200 flex items-center justify-center gap-2",
              activeTab === 'todos'
                ? "text-primary-600 dark:text-primary-400 border-b-2 border-primary-600 dark:border-primary-400"
                : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white border-b-2 border-transparent"
            )}
          >
            <Grid size={16} />
            Mods
            <span className="text-xs opacity-60">({content.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('likes')}
            className={clsx(
              "flex-1 md:flex-none pb-3 px-2 md:px-14 text-sm font-semibold transition-all duration-200 flex items-center justify-center gap-2",
              activeTab === 'likes'
                ? "text-red-500 dark:text-red-400 border-b-2 border-red-500 dark:border-red-400"
                : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white border-b-2 border-transparent"
            )}
          >
            <Heart size={16} />
            Me gustó
            <span className="text-xs opacity-60">({loadingLikes ? '…' : likedContent.length})</span>
          </button>
        </div>
      </div>

      {/* SECCIÓN 3: BARRA DE BÚSQUEDA Y ORDENAMIENTO */}
      <div className="mb-2 md:mb-4 flex flex-row gap-2 md:gap-3 items-start md:items-center">
          {/* Búsqueda */}
          <div className="relative w-full md:flex-1">
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input 
              type="text" 
              placeholder="Buscar por título o etiquetas..." 
              value={busqueda} 
              onChange={(e) => setBusqueda(e.target.value)} 
              className="w-full pl-10 pr-4 py-2.5 h-10 rounded-xl bg-white dark:bg-[#1D1F23] border border-gray-300 dark:border-transparent text-gray-700 dark:text-gray-200 outline-none transition-all text-sm"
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
                <Filter size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <button
                  type="button"
                  onClick={() => { setIsTypeDropdownOpen(!isTypeDropdownOpen); setIsOrdenDropdownOpen(false); }}
                  className="w-full pl-10 pr-10 py-2.5 h-10 rounded-xl bg-white dark:bg-[#1D1F23] border border-gray-300 dark:border-transparent text-gray-700 dark:text-gray-200 focus:ring-1 focus:ring-primary-500 focus:border-primary-500 outline-none appearance-none cursor-pointer transition-all text-sm font-medium text-left"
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
                    <button
                      type="button"
                      onClick={() => { setSelectedTypes([]); setIsTypeDropdownOpen(false); }}
                      className={clsx("flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors text-left", selectedTypes.length === 0 ? "text-gray-900 dark:text-white bg-gray-200 dark:bg-gray-700" : "text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700")}
                    >
                      <div className={clsx("w-4 h-4 rounded border flex items-center justify-center transition-colors flex-shrink-0", selectedTypes.length === 0 ? "bg-primary-500 border-primary-500" : "border-gray-300 dark:border-gray-600")}>
                        {selectedTypes.length === 0 && <Check size={12} className="text-white" />}
                      </div>
                      <span>Todos los tipos</span>
                    </button>
                    {availableTypes.map((type) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setSelectedTypes(prev => 
                          prev.includes(type) ? prev.filter(t => t !== type) : [...prev, type]
                        )}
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
          <div className="hidden md:flex items-center gap-2 w-full md:w-auto" ref={ordenDropdownRef}>
            <div className="relative w-full md:w-56 lg:w-64">
              <ArrowUpDown size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <button 
                type="button" 
                onClick={() => setIsOrdenDropdownOpen(!isOrdenDropdownOpen)} 
                className="w-full pl-10 pr-10 py-2.5 h-10 rounded-xl bg-white dark:bg-[#1D1F23] border border-gray-300 dark:border-transparent text-gray-700 dark:text-gray-200 focus:ring-1 focus:ring-primary-500 focus:border-primary-500 outline-none appearance-none cursor-pointer transition-all text-sm font-medium text-left"
              >
                <span className="truncate block">
                  {orden === 'mas_descargas' ? 'Más Descargas' : orden === 'mas_vistas' ? 'Más Vistas' : orden === 'az' ? 'Nombre (A-Z)' : orden === 'za' ? 'Nombre (Z-A)' : orden === 'recientes' ? 'Más Recientes' : orden === 'antiguos' ? 'Más Antiguos' : orden}
                </span>
              </button>
              <ChevronDown size={16} className={clsx("absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none transition-transform duration-200", isOrdenDropdownOpen && "rotate-180")} />

              {isOrdenDropdownOpen && (
                <div className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-[#1D1F23] border border-gray-300 dark:border-0 rounded-xl shadow-lg z-50 p-1">
                  <div className="flex flex-col gap-0.5">
                    {[{ val: 'mas_descargas', label: 'Más Descargas' }, { val: 'mas_vistas', label: 'Más Vistas' }, { val: 'az', label: 'Nombre (A-Z)' }, { val: 'za', label: 'Nombre (Z-A)' }, { val: 'recientes', label: 'Más Recientes' }, { val: 'antiguos', label: 'Más Antiguos' }].map((opt) => (
                      <button 
                        key={opt.val} 
                        type="button" 
                        onClick={() => { setOrden(opt.val); setIsOrdenDropdownOpen(false); }} 
                        className={clsx("w-full text-left px-3 py-2 rounded-lg text-sm font-medium transition-colors", orden === opt.val ? "text-gray-800 dark:text-white bg-gray-200 dark:bg-gray-700 font-semibold" : "text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700")}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
      </div>

      {/* SECCIÓN 3: CONTENIDO */}
      {activeTab === 'likes' && loadingLikes ? <CardGridSkeleton /> : filteredContent.length > 0 ? (
        <div className={profileCardGrid}>
          {filteredContent.map((item) => (
              <Card key={item.id} {...item} />
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-20 text-gray-400 dark:text-gray-600">
          {activeTab === 'likes' ? (
            <>
              <Heart size={48} className="mb-4 opacity-20" />
              <p className="text-lg font-medium">
                {likedContent.length === 0 ? 'Aún no has dado like a ningún mod' : 'No se encontraron resultados'}
              </p>
              <p className="text-sm">
                {likedContent.length === 0 ? 'Explora el contenido y dale like a tus mods favoritos.' : 'Intenta con otro término de búsqueda.'}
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
              {[
                { val: 'recientes', label: 'Más Recientes' },
                { val: 'antiguos', label: 'Más Antiguos' },
                { val: 'az', label: 'Nombre (A-Z)' },
                { val: 'za', label: 'Nombre (Z-A)' },
                { val: 'mas_vistas', label: 'Más Vistas' },
                { val: 'mas_descargas', label: 'Más Descargas' }
              ].map((opt) => (
                <button
                  key={opt.val}
                  type="button"
                  onClick={() => setTempOrden(opt.val)}
                  className={clsx(
                    "px-3 py-2 rounded-xl text-xs font-semibold transition-all text-left border",
                    tempOrden === opt.val
                      ? "bg-primary-500/10 border-primary-500 text-primary-600 dark:text-primary-400 font-bold"
                      : "border-gray-200 dark:border-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Sección: Filtrar por tipo */}
          {availableTypes.length > 0 && (
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">
                Tipos de Contenido
              </label>
              <div className="flex flex-col gap-1.5">
                <button
                  type="button"
                  onClick={() => setTempSelectedTypes([])}
                  className={clsx(
                    "flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium transition-colors text-left border",
                    tempSelectedTypes.length === 0
                      ? "bg-primary-500/10 border-primary-500 text-primary-600 dark:text-primary-400 font-bold"
                      : "border-gray-200 dark:border-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
                  )}
                >
                  <div className={clsx("w-4 h-4 rounded border flex items-center justify-center transition-colors shrink-0", tempSelectedTypes.length === 0 ? "bg-primary-500 border-primary-500" : "border-gray-300 dark:border-gray-600")}>
                    {tempSelectedTypes.length === 0 && <Check size={12} className="text-white" />}
                  </div>
                  <span>Todos los tipos</span>
                </button>

                {availableTypes.map((type) => {
                  const isSelected = tempSelectedTypes.includes(type);
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => {
                        setTempSelectedTypes(prev =>
                          prev.includes(type) ? prev.filter(t => t !== type) : [...prev, type]
                        );
                      }}
                      className={clsx(
                        "flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium transition-colors text-left border",
                        isSelected
                          ? "bg-primary-500/10 border-primary-500 text-primary-600 dark:text-primary-400 font-bold"
                          : "border-gray-200 dark:border-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
                      )}
                    >
                      <div className={clsx("w-4 h-4 rounded border flex items-center justify-center transition-colors shrink-0", isSelected ? "bg-primary-500 border-primary-500" : "border-gray-300 dark:border-gray-600")}>
                        {isSelected && <Check size={12} className="text-white" />}
                      </div>
                      <span className="text-ellipsis overflow-hidden shrink">{capitalizeText(type)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </MobileFilterSheet>
      )}
    </div>
  );
};

export default PublicProfile;
