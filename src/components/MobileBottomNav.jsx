import React, { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Home, Gamepad2, Server, MessagesSquare, Upload, Bell, User, LayoutGrid, ShieldCheck, LogOut, Check, LibraryBig, ShoppingBag } from 'lucide-react';
import { clsx } from 'clsx';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../hooks/useToast';
import AvatarRenderer from './AvatarRenderer';
import ContentListLink from './ContentListLink';
import { InlinePlaceholder } from './Placeholder';
import { ModalSkeleton } from './LoadingSkeletons';

const NotificationBell = lazy(() => import('./NotificationBell'));
const SubirMod = lazy(() => import('../pages/SubirMod'));

const MobileBottomNav = ({ isHidden, onPinnedChange, onOpenLogin }) => {
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const location = useLocation();
  const [isSubirModOpen, setIsSubirModOpen] = useState(false);
  const [isAccountMenuOpen, setIsAccountMenuOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [catalogMenuRoute, setCatalogMenuRoute] = useState(null);
  const accountMenuRef = useRef(null);
  const catalogMenuRef = useRef(null);
  const catalogButtonRef = useRef(null);
  const isCatalogMenuOpen = catalogMenuRoute === location.key;
  const isHome = location.pathname === '/';
  const catalogPath = location.pathname.startsWith('/view/') && location.state?.contentList?.pathname?.startsWith('/colecciones/')
    ? location.state.contentList.pathname : location.pathname;
  const isMods = /^\/(?:mods|mapas|personajes|minijuegos|modpacks|paquetes|view|buscar)(?:\/|$)/.test(catalogPath);
  const isCollections = catalogPath === '/colecciones' || catalogPath.startsWith('/colecciones/');
  const isServers = location.pathname === '/servidores' || location.pathname.startsWith('/servidor/');
  const isForum = location.pathname === '/foro' || location.pathname.startsWith('/foro/');
  const isCatalogActive = isMods || isCollections || isServers || isForum;
  const pinned = isCatalogMenuOpen || Boolean(user && (isSubirModOpen || isAccountMenuOpen || isNotificationsOpen));

  useLayoutEffect(() => {
    onPinnedChange(pinned);
  }, [onPinnedChange, pinned]);

  useEffect(() => {
    const handlePointerDown = (event) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(event.target)) {
        setIsAccountMenuOpen(false);
      }
      if (catalogMenuRef.current && !catalogMenuRef.current.contains(event.target)) {
        setCatalogMenuRoute(null);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      setIsAccountMenuOpen(false);
      if (isCatalogMenuOpen) {
        setCatalogMenuRoute(null);
        catalogButtonRef.current?.focus({ preventScroll: true });
      }
    };
    const closeCatalog = () => setCatalogMenuRoute(null);

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('popstate', closeCatalog);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('popstate', closeCatalog);
    };
  }, [isCatalogMenuOpen]);

  const catalogItems = [
    { to: '/mods', icon: Gamepad2, label: 'Mods', active: isMods },
    { to: '/colecciones', icon: LibraryBig, label: 'Colecciones', active: isCollections },
    { to: '/servidores', icon: Server, label: 'Servidores', active: isServers },
    { to: '/foro', icon: MessagesSquare, label: 'Foro', active: isForum },
  ];

  // Tamaño de iconos
  const iconSize = 21;
  const strokeWidth = 2.5;

  return (
    <>
    <div className={clsx(
      'fixed inset-x-3 z-40 mx-auto max-w-md transition-[bottom,opacity] duration-200 ease-out motion-reduce:transition-none lg:hidden',
      isHidden
        ? 'pointer-events-none -bottom-24 opacity-0 has-[:focus-visible]:pointer-events-auto has-[:focus-visible]:bottom-[calc(0.5rem+env(safe-area-inset-bottom))] has-[:focus-visible]:opacity-100'
        : 'bottom-[calc(0.5rem+env(safe-area-inset-bottom))]'
    )}>
    <nav aria-label="Navegación móvil" className="rounded-3xl border border-gray-200 bg-white shadow-lg shadow-black/20 dark:border-transparent dark:bg-[#1e1e1e] dark:shadow-black/50 lg:hidden">
      <div className="grid h-14 grid-cols-[minmax(0,1fr)_44px_minmax(0,1fr)] items-center gap-x-2 px-2 min-[360px]:gap-x-3 min-[360px]:px-3 sm:px-4">
        <div className="grid h-full min-w-0 grid-cols-2 items-center">
          <ContentListLink to="/" aria-label="Inicio" aria-current={isHome ? 'page' : undefined}
            className={clsx(
              'flex h-full w-full items-center justify-center transition-all duration-200',
              isHome ? 'text-primary-600 dark:text-primary-400' : 'text-gray-500 dark:text-gray-400'
            )}>
            <Home size={iconSize} strokeWidth={isHome ? strokeWidth : 2} className={clsx('transition-all', isHome && 'scale-110')} />
          </ContentListLink>

          <div ref={catalogMenuRef} className="relative flex h-full w-full items-center justify-center"
            onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setCatalogMenuRoute(null); }}>
            <button ref={catalogButtonRef} type="button" title="Catálogo" aria-label="Catálogo" aria-expanded={isCatalogMenuOpen} aria-controls="mobile-catalog-menu"
              onClick={() => setCatalogMenuRoute(isCatalogMenuOpen ? null : location.key)}
              className={clsx(
                'flex h-full w-full items-center justify-center transition-all duration-200',
                isCatalogActive || isCatalogMenuOpen ? 'text-primary-600 dark:text-primary-400' : 'text-gray-500 dark:text-gray-400'
              )}>
              <LayoutGrid size={iconSize} strokeWidth={isCatalogActive || isCatalogMenuOpen ? strokeWidth : 2}
                className={clsx('transition-all', (isCatalogActive || isCatalogMenuOpen) && 'scale-110')} aria-hidden="true" />
            </button>

            {isCatalogMenuOpen && (
              <div id="mobile-catalog-menu" role="group" aria-label="Catálogo"
                className="absolute bottom-full left-1/2 z-50 mb-3 w-44 -translate-x-1/2">
                <div className="rounded-2xl border border-gray-300 bg-white p-1 shadow-xl motion-safe:animate-[fadeInUp_150ms_ease-out_forwards] dark:border-transparent dark:bg-[#1e1e1e]">
                  {catalogItems.map(item => (
                    <ContentListLink key={item.to} to={item.to} aria-current={location.pathname === item.to ? 'page' : undefined}
                      onClick={() => setCatalogMenuRoute(null)}
                      className={clsx(
                        'flex min-h-11 items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                        item.active
                          ? 'bg-primary-50 text-primary-700 dark:bg-primary-500/15 dark:text-primary-300'
                          : 'text-gray-700 hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-gray-700/60'
                      )}>
                      <item.icon size={iconSize} strokeWidth={item.active ? strokeWidth : 2} className="shrink-0" aria-hidden="true" />
                      <span className="flex-1">{item.label}</span>
                      {item.active && <Check size={15} strokeWidth={strokeWidth} aria-hidden="true" />}
                    </ContentListLink>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <button type="button" aria-label="Subir" onClick={() => user ? setIsSubirModOpen(true) : onOpenLogin()}
          className="flex h-full w-full items-center justify-center transition-all duration-300">
          <span className="relative rounded-full bg-gradient-to-br from-primary-600 to-primary-700 p-2 shadow-md shadow-primary-600/40 transition-all hover:shadow-xl hover:shadow-primary-600/50">
            <Upload size={iconSize} strokeWidth={strokeWidth} className="text-white" />
          </span>
        </button>

        <div className="grid h-full min-w-0 grid-cols-2 items-center">
        {/* Notificaciones */}
        <div className="flex h-full w-full items-center justify-center">
          {user ? (
            <Suspense fallback={<InlinePlaceholder size={28} width={36} label="Cargando notificaciones" />}>
              <NotificationBell variant="plain" onOpenChange={setIsNotificationsOpen} />
            </Suspense>
          ) : (
            <button
              type="button"
              onClick={() => onOpenLogin()}
              aria-label="Iniciar sesión para ver notificaciones"
              className={clsx(
                "flex h-9 w-9 items-center justify-center rounded-full transition-all duration-200",
                location.pathname === "/notificaciones"
                  ? "text-primary-600 dark:text-primary-400"
                  : "text-gray-500 dark:text-gray-400"
              )}
            >
              <Bell size={iconSize} strokeWidth={location.pathname === "/notificaciones" ? strokeWidth : 2} />
            </button>
          )}
        </div>

        {/* Cuenta */}
        <div className="relative flex h-full w-full items-center justify-center" ref={accountMenuRef}>
          {user ? (
            <>
              <button
                type="button"
                aria-label="Menú de cuenta"
                aria-haspopup="menu"
                aria-expanded={isAccountMenuOpen}
                onClick={() => setIsAccountMenuOpen((open) => !open)}
                className={clsx(
                  "flex h-full w-full items-center justify-center transition-all duration-200",
                  (location.pathname.startsWith("/u/") || isAccountMenuOpen)
                    ? "text-primary-600 dark:text-primary-400"
                    : "text-gray-500 dark:text-gray-400"
                )}
              >
                <span className="h-8 w-8 overflow-hidden rounded-full">
                  <AvatarRenderer avatar={user.avatar} name={user.username} userId={user.id} />
                </span>
              </button>
              {isAccountMenuOpen && (
                <div
                  role="menu"
                  aria-label="Menú de cuenta"
                  className="absolute bottom-full right-0 mb-2 w-44 overflow-hidden rounded-xl border border-gray-200 bg-white py-1 shadow-xl dark:border-0 dark:bg-[#1e1e1e]"
                >
                  <div className="mb-1 border-b border-gray-100 px-3 pb-2 pt-1 dark:border-gray-800">
                    <p className="notranslate truncate text-sm font-bold text-gray-900 dark:text-white" translate="no">{user.username}</p>
                    <p className="notranslate truncate text-xs text-gray-500 dark:text-gray-400" translate="no">{user.email}</p>
                  </div>
                  {[
                    { to: `/u/${encodeURIComponent(user.username)}`, icon: User, label: "Mi perfil" },
                    { to: "/mis-mods", icon: LayoutGrid, label: "Mis mods" },
                    { to: "/colecciones?mias=1", icon: LibraryBig, label: "Mis colecciones" },
                    { to: "/tienda", icon: ShoppingBag, label: "Tienda" },
                    ...(user.role === "admin" ? [{ to: "/admin", icon: ShieldCheck, label: "Panel admin" }] : []),
                  ].map((item) => (
                    <ContentListLink
                      key={item.to}
                      to={item.to}
                      role="menuitem"
                      onClick={() => setIsAccountMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-gray-700/60"
                    >
                      <item.icon size={iconSize} />
                      <span>{item.label}</span>
                    </ContentListLink>
                  ))}
                  <div className="my-0.5 h-px bg-gray-100 dark:bg-gray-800" />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      logout();
                      setIsAccountMenuOpen(false);
                      showToast('Sesión cerrada. ¡Hasta pronto!', 'info');
                    }}
                    className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left text-sm font-medium text-red-600 transition-colors hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30"
                  >
                    <LogOut size={iconSize} />
                    <span>Cerrar sesión</span>
                  </button>
                </div>
              )}
            </>
          ) : (
            <button
              type="button"
              onClick={() => onOpenLogin()}
              aria-label="Iniciar sesión"
              className="flex h-full w-full items-center justify-center text-gray-500 transition-all duration-200 dark:text-gray-400"
            >
              <User
                size={iconSize}
                strokeWidth={2}
              />
            </button>
          )}
        </div>
        </div>
      </div>
    </nav>
    </div>
    {user && isSubirModOpen && (
      <Suspense fallback={<ModalSkeleton />}>
        <SubirMod isOpen onClose={() => setIsSubirModOpen(false)} />
      </Suspense>
    )}
    </>
  );
};

export default MobileBottomNav;
