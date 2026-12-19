import React, { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Home, Crown, Gamepad2, Upload, Bell, User, LayoutGrid, ShieldCheck, LogOut } from 'lucide-react';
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
  const accountMenuRef = useRef(null);
  const pinned = Boolean(user && (isSubirModOpen || isAccountMenuOpen || isNotificationsOpen));

  useLayoutEffect(() => {
    onPinnedChange(pinned);
  }, [onPinnedChange, pinned]);

  useEffect(() => {
    const handlePointerDown = (event) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(event.target)) {
        setIsAccountMenuOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setIsAccountMenuOpen(false);
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const navItems = [
    { to: "/", icon: Home, label: "Inicio" },
    { to: "/mods", icon: Gamepad2, label: "Mods" },
    { to: "/subir", icon: Upload, label: "Subir", isCenter: true },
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
      <div className="grid h-14 grid-cols-5 items-center justify-items-center px-2">
        {navItems.map((item) => {
          const isActive = location.pathname === item.to;
          if (item.isCenter) {
            return (
              <button
                key={item.to}
                type="button"
                aria-label={item.label}
                onClick={() => user ? setIsSubirModOpen(true) : onOpenLogin()}
                className={clsx(
                  "flex h-full w-full items-center justify-center transition-all duration-300",
                  isActive && "scale-105",
                  !user && "cursor-pointer"
                )}
              >
                <div className="relative bg-gradient-to-br from-primary-600 to-primary-700 rounded-full p-2 shadow-md shadow-primary-600/40 hover:shadow-xl hover:shadow-primary-600/50 transition-all">
                  <item.icon size={iconSize} strokeWidth={strokeWidth} className="text-white" />
                </div>
              </button>
            );
          }
          return (
            <ContentListLink
              key={item.to}
              to={item.to}
              aria-label={item.label}
              className={clsx(
                "flex h-full w-full items-center justify-center transition-all duration-200",
                isActive
                  ? "text-primary-600 dark:text-primary-400"
                  : "text-gray-500 dark:text-gray-400"
              )}
            >
              <item.icon 
                size={iconSize}
                strokeWidth={isActive ? strokeWidth : 2}
                className={clsx("transition-all", isActive && "scale-110")}
              />
            </ContentListLink>
          );
        })}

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
                  <AvatarRenderer avatar={user.avatar} name={user.username} />
                </span>
              </button>
              {isAccountMenuOpen && (
                <div
                  role="menu"
                  aria-label="Menú de cuenta"
                  className="absolute bottom-full right-0 mb-2 w-44 overflow-hidden rounded-xl border border-gray-200 bg-white py-1 shadow-xl dark:border-0 dark:bg-[#1e1e1e]"
                >
                  <div className="mb-1 border-b border-gray-100 px-3 pb-2 pt-1 dark:border-gray-800">
                    <p className="truncate text-sm font-bold text-gray-900 dark:text-white">{user.username}</p>
                    <p className="truncate text-xs text-gray-500 dark:text-gray-400">{user.email}</p>
                  </div>
                  {[
                    { to: `/u/${user.username}`, icon: User, label: "Mi perfil" },
                    { to: "/mis-mods", icon: LayoutGrid, label: "Mis mods" },
                    ...(user.role === "admin" ? [{ to: "/admin", icon: ShieldCheck, label: "Panel admin" }] : []),
                  ].map((item) => (
                    <Link
                      key={item.to}
                      to={item.to}
                      role="menuitem"
                      onClick={() => setIsAccountMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-gray-700/60"
                    >
                      <item.icon size={iconSize} />
                      <span>{item.label}</span>
                    </Link>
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
