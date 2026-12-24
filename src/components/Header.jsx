import React, { useState, useRef, useEffect, useLayoutEffect, lazy, Suspense } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { 
  Search, Sun, Moon, User, LogOut, ShieldCheck, Settings, Upload,
  LayoutGrid, Gamepad2, ChevronDown, Home, MessagesSquare, Bell, Info, Mail, Earth, Server, LibraryBig, ShoppingBag
} from 'lucide-react';
import { clsx } from 'clsx';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../hooks/useToast';
import AvatarRenderer from './AvatarRenderer';
import ContentListLink from './ContentListLink';
import LanguageSelector from './LanguageSelector';
import { InlinePlaceholder } from './Placeholder';
import { ModalSkeleton } from './LoadingSkeletons';
import logoLight from '../assets/logo-light.webp?no-inline';
import logoDark from '../assets/logo-dark.webp?no-inline';
const NotificationBell = lazy(() => import('./NotificationBell'));
import { FEATURES } from '../config/features';
// Modales en lazy: evitan arrastrar react-markdown al bundle inicial
const SubirMod = lazy(() => import('../pages/SubirMod'));

const menuItems = [
  { to: "/", icon: Home, label: "Inicio" },
  { to: "/mods", icon: Gamepad2, label: "Mods" },
  { to: "/colecciones", icon: LibraryBig, label: "Colecciones" },
  { to: "/servidores", icon: Server, label: "Servidores" },
  { to: "/foro", icon: MessagesSquare, label: "Foro" },
].filter((item) => item.to !== "/foro" || FEATURES.comunidad);

const Header = ({ toggleTheme, isDarkMode, isHidden, onPinnedChange, onOpenLogin, headerRef }) => {
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const viewingCollectionMod = location.pathname.startsWith('/view/') && location.state?.contentList?.pathname?.startsWith('/colecciones/');

  const [isFocused, setIsFocused] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isLanguageOpen, setIsLanguageOpen] = useState(false);
  
  // ESTADOS DE MODALES
  const [isSubirModOpen, setIsSubirModOpen] = useState(false);

  const profileRef = useRef(null);
  const pinned = isFocused || isSubirModOpen || isLanguageOpen;

  useLayoutEffect(() => {
    onPinnedChange(pinned);
  }, [onPinnedChange, pinned]);

  // --- LÓGICA DE BÚSQUEDA ---
  const handleSearch = (e) => {
    if (e.key === 'Enter') {
      const term = e.target.value.trim();
      if (term) {
        navigate(`/buscar?q=${encodeURIComponent(term)}`);
        e.target.blur();
        setIsFocused(false);
      }
    }
  };

  // Cerrar los menús al hacer clic fuera
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (profileRef.current && !profileRef.current.contains(event.target)) {
        setIsProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSubirModClick = () => {
    if (user) {
      setIsSubirModOpen(true);
    } else {
      onOpenLogin();
    }
  };

  const handleProfileClick = () => {
    if (user) {
      setIsProfileOpen(open => !open);
    } else {
      setIsProfileOpen(false);
      onOpenLogin();
    }
  };

  return (
    <>
    <header ref={headerRef} className={clsx(
      'flex items-center gap-1.5 md:gap-4 lg:gap-5 sticky top-0 z-40 px-1.5 md:px-3 lg:px-5 py-1.5 md:py-2 bg-white dark:bg-dark-bg transition-colors duration-300 border-b border-gray-200 dark:border-gray-800 shadow-sm',
      'motion-safe:max-lg:transition-[transform,opacity,background-color,border-color,color] max-lg:duration-200 max-lg:ease-out motion-reduce:transition-none',
      isHidden && 'max-lg:-translate-y-full max-lg:opacity-0 max-lg:pointer-events-none max-lg:has-[:focus-visible]:translate-y-0 max-lg:has-[:focus-visible]:opacity-100 max-lg:has-[:focus-visible]:pointer-events-auto'
    )}>

      {/* SEARCH EXPANDIDO (Solo móvil cuando está enfocado) */}
      {isFocused && (
        <div className="absolute inset-0 left-0 right-0 top-0 bottom-0 bg-white dark:bg-dark-bg z-50 flex items-center gap-2 pl-2 pr-3 md:hidden animate-fade-in-up" style={{ animationDuration: '200ms' }}>
          <button className="p-1.5" onClick={() => setIsFocused(false)}>
            <Search size={22} className="text-gray-600 dark:text-gray-400" />
          </button>
          <input
            type="text"
            placeholder="Buscar contenido"
            autoFocus
            onBlur={() => setIsFocused(false)}
            onKeyDown={handleSearch}
            className={clsx(
              "search-field flex-1 py-2 px-4 text-sm font-medium",
              "bg-white dark:bg-[#222529] text-gray-700 dark:text-gray-200 placeholder-gray-400"
            )}
          />
        </div>
      )}

      {/* LOGO BSWorld */}
      <ContentListLink to="/" className="flex items-center pb-1 shrink-0 group">
        <img 
          src={isDarkMode ? logoDark : logoLight}
          width={2161} height={555}
          alt="BombSquad World" 
          className="h-6 w-auto ps-0.5 md:ps-0 opacity-90 dark:opacity-100"
        />
      </ContentListLink>

      {/* MENÚ DE NAVEGACIÓN (DESKTOP) */}
      <div className="hidden lg:flex items-center gap-1">
        {menuItems.map((item) => {
          const isActive = location.pathname === item.to || (item.to === '/foro' && location.pathname.startsWith('/foro/')) || (item.to === '/servidores' && location.pathname.startsWith('/servidor/')) ||
            (item.to === '/colecciones' && (location.pathname.startsWith('/colecciones/') || viewingCollectionMod));
          return (
            <ContentListLink
              key={item.to}
              to={item.to}
              className={clsx(
                "flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-medium transition-all duration-300 relative group",
                isActive
                  ? "text-primary-600 dark:text-primary-400 font-semibold"
                  : "text-gray-700 dark:text-gray-300 hover:text-primary-600 dark:hover:text-primary-400"
              )}
            >
              <div className={clsx(
                "absolute bottom-0 left-1/2 -translate-x-1/2 w-8 h-0.5 bg-primary-600 dark:bg-primary-400 rounded-full transition-opacity duration-300",
                isActive ? "opacity-100" : "opacity-0 group-hover:opacity-100"
              )}></div>
              <item.icon size={16} strokeWidth={isActive ? 2.5 : 2} fill={isActive ? "currentColor" : "none"} />
              <span>{item.label}</span>
            </ContentListLink>
          );
        })}
      </div>

      {/* SEARCH BAR (Desktop) */}
      <div className="hidden md:block relative transition-all duration-300 ease-out min-w-0 flex-1 max-w-2xl">
        <div className="absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none">
          <Search size={18} className={clsx("transition-colors duration-300", isFocused ? "text-primary-600 dark:text-primary-400" : "text-gray-400")} />
        </div>
        <input
          type="text"
          placeholder="Buscar contenido"
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          onKeyDown={handleSearch}
          className={clsx(
            "search-field w-full py-2 pl-11 pr-4 text-sm font-medium",
            "bg-white dark:bg-[#222529] text-gray-700 dark:text-gray-200 placeholder-gray-400"
          )}
        />
      </div>

      {/* ACCIONES (Desktop) */}
      <div className="flex items-center ml-auto gap-1.5 md:gap-2 lg:gap-3 shrink-0">

        {/* SUBIR MOD */}
        <button 
          onClick={handleSubirModClick}
          className="hidden lg:flex items-center justify-center w-9 h-9 xl:w-auto xl:h-auto px-0 py-0 xl:px-4 xl:py-2 bg-primary-600 hover:bg-primary-700 dark:bg-primary-700 dark:hover:bg-primary-800 text-white rounded-full xl:rounded-lg text-sm font-semibold transition-colors shadow-sm gap-2"
          aria-label="Subir contenido"
        >
          <Upload size={16} strokeWidth={3} />
          <span className="hidden xl:flex">Subir</span>
        </button>

        <LanguageSelector onOpenChange={setIsLanguageOpen} />

        {/* THEME TOGGLE (solo escritorio grande; en móvil/tablet vive en el menú) */}
        <button
          type="button"
          onClick={toggleTheme}
          className={clsx("w-9 h-9 hidden lg:flex items-center justify-center rounded-full bg-white dark:bg-[#252525] border border-gray-300 dark:border-gray-700 text-gray-500 dark:text-gray-400 transition-all shadow-sm", "hover:bg-primary-50 dark:hover:bg-primary-900/20 hover:text-primary-600 dark:hover:text-primary-400")}
          title={isDarkMode ? "Modo Claro" : "Modo Oscuro"}
          aria-label={isDarkMode ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
        >
          {isDarkMode ? <Sun size={18} strokeWidth={2.5} /> : <Moon size={18} strokeWidth={2.5} />}
        </button>

        <button
          type="button"
          onClick={toggleTheme}
          className="flex lg:hidden w-9 h-9 items-center justify-center rounded-lg text-gray-600 dark:text-gray-400 transition-colors hover:bg-gray-100 dark:hover:bg-gray-700"
          title={isDarkMode ? "Modo Claro" : "Modo Oscuro"}
          aria-label={isDarkMode ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
        >
          {isDarkMode ? <Sun size={22} strokeWidth={2} /> : <Moon size={22} strokeWidth={2} />}
        </button>

        {/* BÚSQUEDA (Móvil) */}
        <button
          type="button"
          onClick={() => setIsFocused(true)}
          aria-label="Buscar contenido"
          className="flex h-9 w-9 items-center justify-center rounded-lg text-gray-600 transition-colors hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-700 md:hidden"
        >
          <Search size={22} strokeWidth={2} />
        </button>

        {/* En móvil, las notificaciones están en la navegación inferior. */}
        {user && (
          <>
            <div className="hidden lg:block">
              <Suspense fallback={<InlinePlaceholder size={28} width={36} label="Cargando notificaciones" />}><NotificationBell /></Suspense>
            </div>
            <div className="h-6 w-px hidden lg:block bg-gray-400 dark:bg-gray-600 mx-1" />
          </>
        )}

        {/* DROPDOWN PERFIL CON USERNAME VISIBLE */}
        <div className="relative hidden lg:block" ref={profileRef}>
          <button 
            type="button"
            onClick={handleProfileClick}
            aria-label={user ? 'Menú de cuenta' : 'Iniciar sesión'}
            aria-expanded={user ? isProfileOpen : undefined}
            aria-haspopup={user ? undefined : 'dialog'}
            className="relative group flex items-center transition-colors rounded-full"
          >
            {user ? (
              // CONECTADO: Avatar + Username + Flecha
              <div className="flex gap-2">
                <div className="relative w-9 h-9 rounded-full bg-gradient-to-tr from-primary-600 to-primary-900 shadow-sm shrink-0">
                  <div className="w-full h-full rounded-full overflow-hidden bg-white dark:bg-[#1D1F23]">
                    <AvatarRenderer avatar={user.avatar} name={user.username} userId={user.id} />
                  </div>
                </div>
                
                <div className="hidden xl:flex items-center gap-1 max-w-[120px]">
                  <span className="notranslate text-sm font-bold text-gray-900 dark:text-gray-200 truncate select-none" translate="no">
                    {user.username}
                  </span>
                  <ChevronDown size={14} className={clsx("text-gray-900 dark:text-gray-500 transition-transform duration-300 flex-shrink-0", isProfileOpen && "rotate-180")} />
                </div>

              </div>
            ) : (
              // DESCONECTADO: Icono gris
              <div className="w-9 h-9 rounded-full bg-white dark:bg-[#252525] border border-gray-300 dark:border-gray-700 flex items-center justify-center shadow-sm hover:bg-primary-50 dark:hover:bg-primary-900/20 hover:text-primary-600 dark:hover:text-primary-400 transition-all">
                <User size={20} className="text-gray-500 dark:text-gray-400 group-hover:text-primary-600 dark:group-hover:text-primary-400" />
              </div>
            )}
          </button>

          {/* MENÚ DESPLEGABLE */}
          {user && isProfileOpen && (
            <div className="absolute right-0 mt-1.5 md:mt-3 w-56 bg-white dark:bg-[#1e1e1e] rounded-xl shadow-xl border border-gray-300 dark:border-0 py-2 z-50 origin-top-right overflow-hidden animate-fade-in-up" style={{ animationDuration: '200ms' }}>
              {/* Información del Usuario */}
              <div className="px-4 pb-3 pt-1 border-b border-gray-100 dark:border-gray-800 mb-1">
                <p className="notranslate text-sm font-bold text-gray-900 dark:text-white truncate" translate="no">{user.username}</p>
                <p className="notranslate text-xs text-gray-500 dark:text-gray-400 truncate" translate="no">{user.email}</p>
              </div>

              {/* Enlaces de Navegación del Usuario */}
              {[
                { to: `/u/${encodeURIComponent(user.username)}`, icon: User, label: 'Mi Perfil' },
                { to: '/mis-mods', icon: LayoutGrid, label: 'Mis Mods' },
                { to: '/colecciones?mias=1', icon: LibraryBig, label: 'Mis colecciones' },
                { to: '/tienda', icon: ShoppingBag, label: 'Tienda' },
                ...(user?.role === 'admin' ? [{ to: '/admin', icon: ShieldCheck, label: 'Panel Admin' }] : [])
              ].map((item) => (
                <ContentListLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setIsProfileOpen(false)}
                  className="flex items-center gap-2.5 px-4 py-2 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700/60 transition-colors"
                >
                  <item.icon size={16} />
                  <span>{item.label}</span>
                </ContentListLink>
              ))}

              <div className="h-px bg-gray-100 dark:bg-gray-800 my-1"></div>

              {/* Botón Cerrar Sesión */}
              <button
                onClick={() => {
                  logout();
                  setIsProfileOpen(false);
                  showToast('Sesión cerrada. ¡Hasta pronto!', 'info');
                }}
                className="w-full flex items-center gap-2.5 px-4 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
              >
                <LogOut size={16} />
                <span>Cerrar Sesión</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>

    {/* MODALES (carga diferida) */}
    <Suspense fallback={<ModalSkeleton />}>
      {isSubirModOpen && <SubirMod isOpen onClose={() => setIsSubirModOpen(false)} />}

    </Suspense>
    </>
  );
};

export default Header;
