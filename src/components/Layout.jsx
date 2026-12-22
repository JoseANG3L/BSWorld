import React, { lazy, Suspense, useCallback, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { LoginDialogContext } from '../context/LoginDialogContext';
import { getVisit, VisitContext } from '../hooks/useVisitState';
import { useHideOnScroll } from '../hooks/useHideOnScroll';
import { leaveOverlayEntry } from '../hooks/useOverlayBack';
import Header from './Header';
import MobileBottomNav from './MobileBottomNav';
import Footer from './Footer';
import { ModalSkeleton } from './LoadingSkeletons';

const Login = lazy(() => import('../pages/Login'));

const Layout = ({ toggleTheme, isDarkMode }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const key = JSON.stringify([location.key, user?.id, user?.role]);
  const formRoute = /^\/(edit\/|configuracion(?:\/|$))/.test(location.pathname);
  const visit = React.useMemo(() => getVisit(key), [key]);
  const [headerPinned, setHeaderPinned] = useState(false);
  const [bottomNavPinned, setBottomNavPinned] = useState(false);
  const [loginMode, setLoginMode] = useState(null);
  const headerRef = React.useRef(null);
  const [headerHeight, setHeaderHeight] = useState(0);
  const hideNavigation = useHideOnScroll(location.key, headerPinned || bottomNavPinned || loginMode !== null);
  React.useLayoutEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    const measure = () => setHeaderHeight(header.offsetHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(header);
    return () => observer.disconnect();
  }, []);
  const openLogin = useCallback((register = false) => setLoginMode(register ? 'register' : 'login'), []);
  const closeLogin = () => setLoginMode(null);
  const handleLoginSuccess = () => {
    closeLogin();
    leaveOverlayEntry(() => navigate({ pathname: location.pathname, search: location.search, hash: location.hash }, {
      replace: true,
      state: location.state
    }));
  };
  return (
    <div className="relative flex min-h-screen flex-col transition-colors duration-300">
      <Header 
        headerRef={headerRef}
        toggleTheme={toggleTheme} 
        isDarkMode={isDarkMode} 
        isHidden={hideNavigation}
        onPinnedChange={setHeaderPinned}
        onOpenLogin={openLogin}
      />
      
      <main className={`relative z-0 flex-1 transition-colors duration-300 [--sticky-header-height:var(--header-height)] ${hideNavigation ? 'max-lg:[--sticky-header-height:0px]' : ''}`}
        style={{ '--header-height': `${headerHeight}px` }}>
        <LoginDialogContext.Provider value={openLogin}>
          <VisitContext.Provider key={formRoute ? location.key : key} value={visit}><Outlet /></VisitContext.Provider>
        </LoginDialogContext.Provider>
      </main>
      <Footer />
      
      <MobileBottomNav isHidden={hideNavigation} onPinnedChange={setBottomNavPinned} onOpenLogin={openLogin} />
      {loginMode !== null && (
        <Suspense fallback={<ModalSkeleton topLayer onClose={closeLogin} />}>
          <Login
            isOpen
            onClose={closeLogin}
            onSuccess={handleLoginSuccess}
            initialRegister={loginMode === 'register'}
            oauthReturnTo={location.pathname + location.search + location.hash}
          />
        </Suspense>
      )}
    </div>
  );
};

export default Layout;
