import React, { useState, useRef, useEffect, useMemo, useCallback, useSyncExternalStore, lazy, Suspense } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Download, ChevronDown, AlertCircle, Eye, User, ShieldCheck, ExternalLink, Heart, Wrench, Map, Gamepad2, Boxes, Package, MoreVertical, Share2, Edit3, Trash2, FolderPlus, Flag } from 'lucide-react';
import { clsx } from 'clsx';
import AvatarRenderer from './AvatarRenderer';
import PlaceholderImage from './PlaceholderImage';
import { InlinePlaceholder } from './Placeholder';
import { cardLayout, cardOptionsIconSize, catalogCardSizes } from './cardLayout';
import LikeButton from './LikeButton';
import { useAuth } from '../context/AuthContext';
import { useOpenLogin } from '../context/LoginDialogContext';
import { registerDownload, getUserPublicProfile, deleteContent } from '../services/api';
import { getTranslationState, subscribeTranslation } from '../services/siteTranslation';
import { imageSources, thumbSrcSet } from '../utils/image';
import { canManageContent } from '../utils/contentPermissions';
import { getDownloadCount, getTotalDownloads } from '../utils/downloadCount';
import CreatorsModal from './CreatorsModal';
import { useToast } from '../hooks/useToast';
import Modal from './Modal';
import { ModalSkeleton } from './LoadingSkeletons';

const AddToCollectionDialog = lazy(() => import('./AddToCollectionDialog'));
const ReportContentDialog = lazy(() => import('./ReportContentDialog'));

const COOLDOWN_TIME = 3600000;
const EMPTY_DOWNLOADS = [];

function DownloadButtonLabel() {
  const { language } = useSyncExternalStore(subscribeTranslation, getTranslationState);
  const isEnglish = language === 'en';

  return (
    <span key={language} className={clsx('truncate', isEnglish && 'notranslate')}
      translate={isEnglish ? 'no' : undefined} lang={isEnglish ? 'en' : undefined}>
      {isEnglish ? 'Download' : 'Descargar'}
    </span>
  );
}

// Configuración de categorías con soporte de iconos y colores adaptados a Light/Dark
const CATEGORIAS = {
  complemento: { 
    nombre: 'Complemento', 
    icon: Wrench, 
    badgeColor: 'text-blue-300',
    borderColor: 'border-blue-500/80' 
  },
  mapa: { 
    nombre: 'Mapa', 
    icon: Map, 
    badgeColor: 'text-emerald-300',
    borderColor: 'border-emerald-500/80' 
  },
  minijuego: { 
    nombre: 'Minijuego', 
    icon: Gamepad2, 
    badgeColor: 'text-amber-300',
    borderColor: 'border-amber-500/80' 
  },
  modpack: { 
    nombre: 'Modpack', 
    icon: Boxes, 
    badgeColor: 'text-rose-300',
    borderColor: 'border-red-500/80' 
  },
  paquete: { 
    nombre: 'Paquete', 
    icon: Package, 
    badgeColor: 'text-cyan-300',
    borderColor: 'border-cyan-500/80' 
  },
  personaje: { 
    nombre: 'Personaje', 
    icon: User, 
    badgeColor: 'text-purple-300',
    borderColor: 'border-purple-500/80' 
  }
}; 

// --- SUB-COMPONENTE INTELIGENTE ---
const SmartUserDisplay = ({ initialUser, type = 'list', extraCount = 0, onClick }) => {
  const [resolvedProfile, setResolvedProfile] = useState(null);
  const creator = Array.isArray(initialUser) ? initialUser[0] : initialUser;
  const isStack = type === 'card-avatar-stack';
  const targetUid = typeof creator === 'string' ? creator : creator?.uid || creator?.id;
  const fallbackName = 'Desconocido';
  const userData = resolvedProfile && resolvedProfile.targetUid === targetUid
    ? resolvedProfile.profile
    : {
        nombre: typeof creator === 'string' && isStack ? creator : creator?.nombre || creator?.username || fallbackName,
        imagen: creator?.imagen || creator?.avatar || null,
        verificado: creator?.verificado || false
      };

  useEffect(() => {
    if (!targetUid) return;
    let active = true;
    getUserPublicProfile(targetUid).then(profile => {
      if (active && profile) setResolvedProfile({ targetUid, profile });
    }).catch(error => console.error('Error actualizando usuario tarjeta', error));
    return () => { active = false; };
  }, [targetUid]);

  const esVerificado = userData.verificado;
  const frameName = userData.nombre !== fallbackName ? userData.nombre : null;

  // Variante específica para el avatar circular principal del card
  if (type === 'card-avatar') {
    if (onClick) {
      return (
        <button
          onClick={(e) => {
            e.stopPropagation();
            onClick();
          }}
          className="relative block group/avatar shrink-0 cursor-pointer"
          title={userData.nombre}
        >
          <div className="w-5 h-5 md:w-6 md:h-6 rounded-full overflow-hidden">
            <AvatarRenderer avatar={userData.imagen} name={userData.nombre} userId={targetUid} lookupName={frameName} />
          </div>
          {esVerificado && (
            <div className="absolute -bottom-0.5 -right-0.5 bg-white dark:bg-gray-900 rounded-full p-0.5 shadow-sm">
              <ShieldCheck size={10} className="text-blue-500" />
            </div>
          )}
        </button>
      );
    }
    return (
      <Link 
        to={`/u/${userData.nombre}`} 
        onClick={(e) => e.stopPropagation()}
        className="relative block group/avatar shrink-0"
        title={userData.nombre}
      >
        <div className="w-5 h-5 md:w-6 md:h-6 rounded-full overflow-hidden">
          <AvatarRenderer avatar={userData.imagen} name={userData.nombre} userId={targetUid} lookupName={frameName} />
        </div>
        {esVerificado && (
          <div className="absolute -bottom-0.5 -right-0.5 bg-white dark:bg-gray-900 rounded-full p-0.5 shadow-sm">
            <ShieldCheck size={10} className="text-blue-500" />
          </div>
        )}
      </Link>
    );
  }

  // Variante para mostrar múltiples avatares (avatar stack estilo DetalleContenido)
  if (isStack) {
    return (
      <div className="flex shrink-0 relative">
        {onClick ? (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onClick();
            }}
            className="relative block group/avatar cursor-pointer"
            title={userData.nombre}
          >
            <div className="w-5 h-5 md:w-6 md:h-6 rounded-full relative shrink-0">
              <AvatarRenderer avatar={userData.imagen} name={userData.nombre} userId={targetUid} lookupName={frameName} />
            </div>
            {userData.verificado && (
              <div className="absolute -bottom-0.5 -right-0.5 bg-white dark:bg-gray-900 rounded-full p-0.5 shadow-sm">
                <ShieldCheck size={10} className="text-blue-500" />
              </div>
            )}
          </button>
        ) : (
          <Link
            to={`/u/${userData.nombre}`}
            onClick={(e) => e.stopPropagation()}
            className="relative block group/avatar"
            title={userData.nombre}
          >
            <div className="w-5 h-5 md:w-6 md:h-6 rounded-full relative shrink-0">
              <AvatarRenderer avatar={userData.imagen} name={userData.nombre} userId={targetUid} lookupName={frameName} />
            </div>
            {userData.verificado && (
              <div className="absolute -bottom-0.5 -right-0.5 bg-white dark:bg-gray-900 rounded-full p-0.5 shadow-sm">
                <ShieldCheck size={10} className="text-blue-500" />
              </div>
            )}
          </Link>
        )}
      </div>
    );
  }

  // Variante para mostrar el nombre con verificación al lado del título
  if (type === 'card-byline') {
    return (
      <Link 
        to={`/u/${userData.nombre}`}
        onClick={(e) => e.stopPropagation()}
        title={userData.nombre}
        className="inline-flex min-w-0 items-center gap-1 text-xs text-gray-600 transition-colors hover:text-primary-600 dark:text-gray-400 dark:hover:text-primary-400"
      >
        <span className="truncate" translate={userData.nombre === 'Desconocido' ? undefined : 'no'}>{userData.nombre}</span>
        {esVerificado && <ShieldCheck size={11} className="text-blue-500 shrink-0" />}
      </Link>
    );
  }

  if (type === 'list') {
    return (
      <Link to={`/u/${userData.nombre}`} className="flex items-center gap-3 px-2 py-1.5 hover:bg-primary-300 dark:hover:bg-gray-700 transition-colors group">
        <div className="w-6 h-6 rounded-full shrink-0 relative">
          <AvatarRenderer avatar={userData.imagen} name={userData.nombre} userId={targetUid} lookupName={frameName} />
        </div>
        <div className="flex items-center gap-1 min-w-0">
          <span className="text-sm font-bold text-gray-700 dark:text-gray-200 truncate" translate={userData.nombre === 'Desconocido' ? undefined : 'no'}>
            {userData.nombre}
          </span>
          {esVerificado && <ShieldCheck size={10} className="text-blue-500 shrink-0" />}
        </div>
      </Link>
    );
  }

  if (type === 'footer') {
    return (
      <div className="mt-auto pt-3 border-t border-gray-100 dark:border-gray-800/65 flex items-center justify-between">
        <span className="text-[10px] text-gray-500 dark:text-gray-400 font-bold uppercase tracking-wide flex items-center gap-1">
          <User size={10} /> Aporte
        </span>
        <Link 
          to={`/u/${userData.nombre}`} 
          onClick={(e) => e.stopPropagation()} 
          className="flex items-center gap-1.5 group/aporte"
        >
          <div className="w-6 h-6 rounded-full overflow-hidden border border-gray-200 dark:border-gray-600">
            <AvatarRenderer avatar={userData.imagen} name={userData.nombre} userId={targetUid} lookupName={frameName} />
          </div>
          <span className="text-xs font-bold text-gray-600 dark:text-gray-400 group-hover/aporte:text-primary-600 transition-colors max-w-[90px] truncate flex items-center gap-1" translate={userData.nombre === 'Desconocido' ? undefined : 'no'}>
            {userData.nombre}
            {esVerificado && <ShieldCheck size={10} className="text-blue-500" />}
          </span>
        </Link>
      </div>
    );
  }

  if (type === 'header') {
    return (
      <>
        <div className="relative shrink-0">
          <div className="w-6 h-6 rounded-full">
            <AvatarRenderer avatar={userData.imagen} name={userData.nombre} userId={targetUid} lookupName={frameName} />
          </div>
        </div>
        <div className="flex items-center gap-1 min-w-0">
          <span className="text-sm font-semibold text-gray-700 dark:text-gray-100 truncate transition-colors group-hover/creator:text-primary-600 dark:group-hover/creator:text-primary-400" translate={userData.nombre === 'Desconocido' ? undefined : 'no'}>
            {userData.nombre}
          </span>
          {esVerificado && <ShieldCheck size={12} className="text-blue-500 shrink-0" />}
          {extraCount > 0 && (
            <span className="shrink-0 w-5 h-5 text-gray-500 dark:text-gray-400 flex items-center justify-center text-[9px] font-bold">
              +{extraCount}
            </span>
          )}
        </div>
      </>
    );
  }

  return null;
};

// --- SUB-COMPONENTE: FILA DE USUARIO INTELIGENTE ---
const SmartUserRow = ({ user }) => {
  const [profile, setProfile] = useState(() => {
    if (typeof user === 'string') {
      return { uid: user, nombre: null, imagen: null, verificado: false };
    }
    return {
      uid: user?.uid || user?.id || null,
      nombre: user?.nombre || user?.username || 'Creador',
      imagen: user?.imagen || user?.avatar || null,
      verificado: user?.verificado || false
    };
  });

  useEffect(() => {
    let isMounted = true;
    const targetUid = typeof user === 'string' ? user : (user?.uid || user?.id);

    if (targetUid) {
      const fetchFreshProfile = async () => {
        try {
          const freshData = await getUserPublicProfile(targetUid);
          if (freshData && isMounted) {
            setProfile({
              uid: freshData.uid,
              nombre: freshData.nombre,
              imagen: freshData.imagen,
              verificado: freshData.verificado
            });
          } else if (isMounted) {
            setProfile(previous => ({ ...previous, nombre: previous.nombre || 'Creador' }));
          }
        } catch (error) {
          console.error("Error fetching user profile", error);
          if (isMounted) setProfile(previous => ({ ...previous, nombre: previous.nombre || 'Creador' }));
        }
      };
      fetchFreshProfile();
    }
    return () => { isMounted = false; };
  }, [user]);

  return (
    <Link 
      to={profile.nombre ? `/u/${profile.nombre}` : '#'} 
      className="flex items-center gap-3 group p-2 -mx-2 rounded-xl hover:bg-gray-300 dark:hover:bg-gray-700 transition-all"
    >
      <div className="w-10 h-10 shrink-0 rounded-full overflow-hidden relative">
        <AvatarRenderer avatar={profile.imagen} name={profile.nombre} userId={profile.uid} lookupName={typeof user === 'string' ? user : user?.nombre || user?.username} />
      </div>

      <div className="flex flex-col">
        <div className="flex items-center gap-1.5">
          <p className="text-sm font-bold text-gray-900 dark:text-white transition-colors line-clamp-1" translate={profile.nombre ? 'no' : undefined}>
            {profile.nombre || <InlinePlaceholder size={12} width={92} label="Cargando creador" />}
          </p>
          {profile.verificado && (
            <ShieldCheck size={14} className="text-blue-500 shrink-0" title="Verificado" />
          )}
        </div>
      </div>
    </Link>
  );
};

const Card = ({ 
  id, 
  imagen, 
  titulo, 
  descargas,
  creadores = [], 
  aporte,
  vistas = 0,
  likes_count = 0,
  tipo,
  estado,
  visibilidad,
  parent_id,
  priority = false,
  imageSizes = catalogCardSizes
}) => {
  const { user } = useAuth();
  const openLogin = useOpenLogin();
  const navigate = useNavigate();
  const { pathname, search, hash } = useLocation();
  const scrollAnchor = id ? `content-card-${id}` : undefined;
  const detailState = id ? { contentList: { pathname, search, hash } } : undefined;
  const { showToast } = useToast();
  const [isOpenDownload, setIsOpenDownload] = useState(false);
  const downloadRef = useRef(null);
  const optionsRef = useRef(null);
  const [imageError, setImageError] = useState(false);
  const [showCreatorsModal, setShowCreatorsModal] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isDeleted, setIsDeleted] = useState(false);
  const [isOptionsOpen, setIsOptionsOpen] = useState(false);
  const [isCollectionDialogOpen, setIsCollectionDialogOpen] = useState(false);
  const [isReportDialogOpen, setIsReportDialogOpen] = useState(false);
  const canManage = canManageContent(user, aporte);
  const canCollect = Boolean(id && estado === 'aceptado' && visibilidad === 'publico' && !parent_id);

  // WebP, miniatura nativa de ImgBB, imagen original y alternativa local.
  const coverSources = useMemo(() => imageSources(imagen, 640), [imagen]);
  const thumbSet = useMemo(() => thumbSrcSet(imagen, [320, 480, 640]), [imagen]);
  const [imgStage, setImgStage] = useState(0);
  useEffect(() => { setImgStage(0); setImageError(false); }, [imagen]);
  const imgSrc = coverSources[Math.min(imgStage, coverSources.length - 1)];

  const downloads = Array.isArray(descargas) ? descargas : EMPTY_DOWNLOADS;
  const [localDescargas, setLocalDescargas] = useState(downloads);
  const [isSpamming, setIsSpamming] = useState(false);

  // Estado del like compartido con el botón y la métrica de la card
  const [likeState, setLikeState] = useState({ liked: false, count: likes_count });
  const handleLikeChange = useCallback((liked, count) => {
    setLikeState({ liked, count });
  }, []);

  const calculatedTotal = getTotalDownloads(localDescargas);
  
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

  const handleDownloadClick = async (url) => {
    if (!id) return;
    const storageKey = `download_limit_${id}_${url}`;
    const lastDownloadTime = localStorage.getItem(storageKey);
    const now = Date.now();

    if (lastDownloadTime && (now - parseInt(lastDownloadTime)) < COOLDOWN_TIME) {
      setIsSpamming(true);
      setTimeout(() => setIsSpamming(false), 2000);
      return; 
    }
    localStorage.setItem(storageKey, now.toString());
    const nuevosDatos = localDescargas.map(d => d.url === url ? { ...d, count: getDownloadCount(d.count) + 1 } : d);
    setLocalDescargas(nuevosDatos);
    try {
      await registerDownload(id, url, user?.id);
    } catch (error) {
      setLocalDescargas(current => current.map(download => download.url === url
        ? { ...download, count: Math.max(0, getDownloadCount(download.count) - 1) }
        : download));
      console.error('Error registrando descarga:', error);
    }
  };

  const handleShare = async () => {
    if (!id) return;
    const shareUrl = `${window.location.origin}/view/${id}`;
    optionsRef.current?.removeAttribute('open');
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        showToast('Enlace copiado al portapapeles.', 'success');
        return;
      }
      if (navigator.share) {
        await navigator.share({ title: titulo || 'Contenido', url: shareUrl });
        return;
      }
      throw new Error('El navegador no permite compartir ni copiar enlaces.');
    } catch (error) {
      if (error?.name === 'AbortError') return;
      console.error('Error compartiendo contenido:', error);
      showToast('No se pudo compartir el enlace.', 'error');
    }
  };

  const handleAddToCollection = () => {
    optionsRef.current?.removeAttribute('open');
    optionsRef.current?.querySelector('summary')?.focus({ preventScroll: true });
    if (!user) { openLogin(); return; }
    setIsCollectionDialogOpen(true);
  };

  const handleReport = () => {
    optionsRef.current?.removeAttribute('open');
    optionsRef.current?.querySelector('summary')?.focus({ preventScroll: true });
    if (!user) { openLogin(); return; }
    setIsReportDialogOpen(true);
  };

  const handleDelete = async () => {
    if (!canManage || !id || isDeleting) return;
    setIsDeleting(true);
    try {
      await deleteContent(id);
      setIsDeleteModalOpen(false);
      setIsDeleted(true);
      showToast('El contenido se eliminó correctamente.', 'success');
    } catch (error) {
      console.error('Error eliminando contenido:', error);
      showToast('No se pudo eliminar el contenido.', 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (downloadRef.current && !downloadRef.current.contains(event.target)) setIsOpenDownload(false);
      if (optionsRef.current && !optionsRef.current.contains(event.target)) optionsRef.current.removeAttribute('open');
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    setLocalDescargas(downloads);
  }, [downloads]);

  const listaCreditos = useMemo(() => {
    return (Array.isArray(creadores) ? creadores : [creadores]).map(creador => {
      if (typeof creador === 'object' && creador !== null) {
        return {
          nombre: creador.nombre || creador.username || 'Desconocido',
          imagen: creador.imagen || creador.avatar || null,
          uid: creador.uid || creador.id || null
        };
      }
      return { nombre: creador, imagen: null, uid: null };
    });
  }, [creadores]);

  const primerCredito = useMemo(() => {
    return listaCreditos[0] || { nombre: 'Desconocido', imagen: null, uid: null };
  }, [listaCreditos]);

  const categoriaInfo = CATEGORIAS[tipo] || { 
    nombre: tipo || 'Sin categoría', 
    icon: null, 
    badgeColor: 'text-gray-200', 
    borderColor: 'border-gray-300' 
  };
  const CategoriaIcon = categoriaInfo.icon;

  if (isDeleted) return null;

  return (
    <>
    <div 
      data-scroll-anchor={scrollAnchor}
      data-scroll-stable={scrollAnchor ? '' : undefined}
      className={clsx(cardLayout.root, 'group relative rounded-xl transition-all duration-300', isOptionsOpen ? 'z-50' : 'z-0')}
    >
      {/* 1. IMAGEN */}
      <div className={clsx(cardLayout.cover, 'bg-gray-100 dark:bg-[#1D1F23]')}>
        <Link
          to={id ? `/view/${id}` : "#"}
          state={detailState}
          data-return-anchor={scrollAnchor}
          className="absolute inset-0 block cursor-pointer"
        >
          <PlaceholderImage
            src={imgSrc}
            srcSet={imgStage === 0 ? thumbSet : undefined}
            sizes={imgStage === 0 && thumbSet ? `${priority ? '' : 'auto, '}${imageSizes}` : undefined}
            alt={titulo || 'Imagen del contenido'}
            loading={priority ? 'eager' : 'lazy'}
            fetchPriority={priority ? 'high' : 'auto'}
            decoding="async"
            className="h-full w-full object-cover"
            onError={() => {
              if (imgStage < coverSources.length - 1) {
                setImgStage(imgStage + 1);
              } else if (!imageError) {
                console.warn('Error loading image:', imagen);
                setImageError(true);
              }
            }}
          />

          {/* Badge de Categoría: Oscuro para Light, Claro para Dark + Ícono */}
          <div className="absolute top-2 left-2 z-10">
            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs font-bold ${categoriaInfo.badgeColor} bg-black/75 backdrop-blur-sm shadow-md`}>
              {CategoriaIcon && <CategoriaIcon size={12} strokeWidth={2.5} className="shrink-0" />}
              <span>{categoriaInfo.nombre}</span>
            </span>
          </div>
        </Link>

        {isSpamming && (
          <div className="absolute top-2 right-14 z-20 flex items-center gap-1.5 rounded-xl bg-red-600 px-2.5 py-1 text-xs font-bold text-white shadow-sm animate-pulse">
            <AlertCircle size={12} /> Límite excedido
          </div>
        )}
        <LikeButton contentId={id} initialLikes={likes_count} variant="overlay" onChange={handleLikeChange} />
      </div>

      <div className={cardLayout.body}>

        {/* 2. TÍTULO EN UNA LÍNEA Y CREADOR DEBAJO */}
        <div className={cardLayout.identity}>
          <div className={cardLayout.title}>
            <Link
              to={id ? `/view/${id}` : "#"}
              state={detailState}
              data-return-anchor={scrollAnchor}
              className="block min-w-0 flex-1 hover:text-primary-600 dark:hover:text-primary-400 transition-colors"
            >
              <h3 className="text-base font-bold text-black dark:text-white truncate hover:text-primary-600 dark:hover:text-primary-400 transition-colors" title={titulo}>
                {titulo}
              </h3>
            </Link>
            <details
              ref={optionsRef}
              onToggle={(event) => setIsOptionsOpen(event.currentTarget.open)}
              className="group/options relative shrink-0"
            >
              <summary
                aria-label={`Opciones de ${titulo || 'contenido'}`}
                className={cardLayout.optionsTrigger}
              >
                <MoreVertical size={cardOptionsIconSize} />
              </summary>
              <div
                role="menu"
                aria-label={`Opciones de ${titulo || 'contenido'}`}
                className={clsx('absolute right-0 top-full z-[60] mt-1.5', cardLayout.optionsMenu)}
                style={{ animationDuration: '200ms' }}
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleShare}
                  className={clsx(cardLayout.optionsMenuItem, cardLayout.optionsMenuNormal)}
                >
                  <Share2 size={16} /> Compartir
                </button>
                {canCollect && (
                  <button type="button" role="menuitem" onClick={handleAddToCollection}
                    className={clsx(cardLayout.optionsMenuItem, cardLayout.optionsMenuNormal)}>
                    <FolderPlus size={16} className="shrink-0" aria-hidden="true" /> Añadir a colección
                  </button>
                )}
                {canCollect && (
                  <button type="button" role="menuitem" onClick={handleReport}
                    className={clsx(cardLayout.optionsMenuItem, cardLayout.optionsMenuNormal)}>
                    <Flag size={16} className="shrink-0" aria-hidden="true" /> Reportar
                  </button>
                )}
                {canManage && (
                  <>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        optionsRef.current?.removeAttribute('open');
                        navigate(`/edit/${id}`);
                      }}
                      className={clsx(cardLayout.optionsMenuItem, cardLayout.optionsMenuNormal)}
                    >
                      <Edit3 size={16} /> Editar
                    </button>
                    <div className="my-0.5 h-px bg-gray-100 dark:bg-gray-800" />
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        optionsRef.current?.removeAttribute('open');
                        setIsDeleteModalOpen(true);
                      }}
                      className={clsx(cardLayout.optionsMenuItem, cardLayout.optionsMenuDanger)}
                    >
                      <Trash2 size={16} /> Eliminar
                    </button>
                  </>
                )}
              </div>
            </details>
          </div>

          <div className={cardLayout.author}>
            {listaCreditos.length > 1 ? (
              <SmartUserDisplay
                initialUser={listaCreditos}
                type="card-avatar-stack"
                onClick={() => setShowCreatorsModal(true)}
              />
            ) : (
              <SmartUserDisplay initialUser={primerCredito} type="card-avatar" />
            )}

            {listaCreditos.length > 1 ? (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setShowCreatorsModal(true);
                }}
                className="text-xs text-gray-600 dark:text-gray-400 hover:text-primary-600 dark:hover:text-primary-400 transition-colors text-left truncate"
              >
                <span translate="no">{listaCreditos[0].nombre}</span> ({listaCreditos.length - 1})
              </button>
            ) : (
              <SmartUserDisplay initialUser={primerCredito} type="card-byline" />
            )}
          </div>
        </div>

        {/* 4. MÉTRICAS GENERALES DE LA CARD */}
        <div className={clsx(cardLayout.metrics, 'text-xs font-semibold text-gray-500 dark:text-gray-400')}>
          <div className="flex gap-2.5">
            <div className="flex items-center gap-1 group/metric" title="Total de visualizaciones">
              <Eye size={16} className="text-gray-400 dark:text-gray-500 group-hover/metric:text-blue-500 transition-colors" />
              <span className="group-hover/metric:text-blue-600 dark:group-hover/metric:text-blue-400 transition-colors">{formatNumber(vistas)}</span>
            </div>
            
            <div className="flex items-center gap-1 group/metric" title="Total de valoraciones">
              <Heart
                size={16}
                className={clsx(
                  'transition-colors duration-200',
                  likeState.liked
                    ? 'fill-rose-500 text-rose-500'
                    : 'text-red-400/80 dark:text-red-500/80 group-hover/metric:text-red-500 group-hover/metric:fill-red-500/30'
                )}
              />
              <span className={clsx('transition-colors', likeState.liked ? 'text-rose-600 dark:text-rose-400' : 'group-hover/metric:text-red-600 dark:group-hover/metric:text-red-400')}>{formatNumber(likeState.count)}</span>
            </div>

            <div className="flex items-center gap-1 group/metric" title="Total de descargas globales">
              <Download size={16} className="text-primary-400/80 dark:text-primary-500/80 group-hover/metric:text-primary-500 transition-colors" />
              <span className="group-hover/metric:text-primary-600 dark:group-hover/metric:text-primary-400 transition-colors">{formatNumber(calculatedTotal)}</span>
            </div>
          </div>
        </div>

        {/* Reserva el alto del botón también en las tarjetas sin descargas. */}
        <div className={cardLayout.downloads} ref={downloadRef}>
          {localDescargas.length > 0 && (
            localDescargas.length === 1 ? (
              <a 
                href={localDescargas[0].url} 
                target="_blank" 
                rel="noopener noreferrer" 
                onClick={() => handleDownloadClick(localDescargas[0].url)}
                className="flex h-full w-full min-w-0 items-center justify-center gap-1.5 rounded-lg bg-primary-600 px-2.5 text-sm font-bold text-white shadow-md transition-all duration-200 hover:bg-primary-700 hover:shadow-lg active:scale-95 sm:px-3"
              >
                <Download size={16} strokeWidth={2.5} className="shrink-0" />
                <DownloadButtonLabel />
              </a>
            ) : (
              <>
                <button 
                  type="button"
                  aria-expanded={isOpenDownload}
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsOpenDownload(!isOpenDownload);
                  }}
                  className="flex h-full w-full min-w-0 items-center justify-between gap-1.5 rounded-lg bg-primary-600 px-2.5 text-sm font-bold text-white shadow-md transition-all duration-200 hover:bg-primary-700 hover:shadow-lg active:scale-95 sm:px-3"
                >
                  <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
                    <Download size={16} strokeWidth={2.5} className="shrink-0" />
                    <DownloadButtonLabel />
                    <span className="shrink-0 px-1.5 py-0.5 bg-white/20 rounded text-xs">{localDescargas.length}</span>
                  </div>
                  <ChevronDown size={16} className={clsx("shrink-0 transition-transform duration-200", isOpenDownload && "rotate-180")} />
                </button>

                {isOpenDownload && (
                  <div className="absolute bottom-full left-0 right-0 mb-2 bg-white dark:bg-[#252525] border border-gray-300 dark:border-0 rounded-xl shadow-xl z-50 overflow-hidden animate-fade-in-up origin-bottom" style={{ animationDuration: '200ms' }}>
                    <div className="py-1 max-h-48 overflow-y-auto">
                      {localDescargas.map((option, index) => (
                        <a 
                          key={index} 
                          href={option.url} 
                          target="_blank" 
                          rel="noopener noreferrer" 
                          onClick={() => handleDownloadClick(option.url)} 
                          className="flex min-h-11 sm:min-h-0 items-center justify-between px-3 sm:px-4 py-3 sm:py-2.5 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors border-b border-gray-50 dark:border-gray-800 last:border-0 group/item cursor-pointer"
                        >
                          <div className="flex flex-col truncate pr-2">
                            <span className="truncate font-bold group-hover/item:text-primary-600 dark:group-hover/item:text-primary-400 transition-colors">{option.label}</span>
                          </div>
                          <Download size={16} className="shrink-0 text-gray-400 group-hover/item:text-primary-500 transition-colors" />
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )
          )}
        </div>

      </div>

      {/* MODAL DE CREADORES */}
      {showCreatorsModal && (
        <CreatorsModal onClose={() => setShowCreatorsModal(false)}>
          {listaCreditos.map((creador, idx) => (
            <SmartUserRow key={idx} user={creador} />
          ))}
        </CreatorsModal>
      )}
    </div>
    <Modal
      isOpen={isDeleteModalOpen}
      onClose={() => !isDeleting && setIsDeleteModalOpen(false)}
      onConfirm={handleDelete}
      title="Eliminar contenido"
      message={`¿Seguro que deseas eliminar "${titulo || 'este contenido'}"? Esta acción no se puede deshacer.`}
      type="warning"
      showCancel
      confirmText={isDeleting ? 'Eliminando...' : 'Eliminar'}
      confirming={isDeleting}
    />
    {isCollectionDialogOpen && canCollect && user && (
      <Suspense fallback={<ModalSkeleton topLayer onClose={() => setIsCollectionDialogOpen(false)} />}>
        <AddToCollectionDialog mod={{ id, titulo, imagen }} userId={user.id} onClose={() => setIsCollectionDialogOpen(false)} />
      </Suspense>
    )}
    {isReportDialogOpen && canCollect && user && (
      <Suspense fallback={<ModalSkeleton topLayer onClose={() => setIsReportDialogOpen(false)} />}>
        <ReportContentDialog contentId={id} title={titulo} onClose={() => setIsReportDialogOpen(false)} />
      </Suspense>
    )}
    </>
  );
};

export default Card;
