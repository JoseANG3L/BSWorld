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
  const hideNavigation = useHideOnScroll(location.key, headerPinned || bottomNavPinned || loginMode !== null);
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
    <div className="flex flex-col min-h-screen transition-colors duration-300 relative">
      <Header 
        toggleTheme={toggleTheme} 
        isDarkMode={isDarkMode} 
        isHidden={hideNavigation}
        onPinnedChange={setHeaderPinned}
        onOpenLogin={openLogin}
      />
      
      <main className="relative z-0 flex-1 pb-[calc(5rem+env(safe-area-inset-bottom))] transition-colors duration-300 lg:pb-0">
        <LoginDialogContext.Provider value={openLogin}>
          <VisitContext.Provider key={formRoute ? location.key : key} value={visit}><Outlet /></VisitContext.Provider>
        </LoginDialogContext.Provider>
        
        <Footer />
      </main>
      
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
