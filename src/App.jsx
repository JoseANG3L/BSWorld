import React, { useState, useEffect, lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthProvider';
import { useAuth } from './context/AuthContext';

// Componentes
import Layout from './components/Layout';
import HistoryScroll from './components/HistoryScroll';
import { ProtectedRoute } from './components/ProtectedRoute';
import { ToastProvider } from './components/Toast';
import AchievementToasts from './components/AchievementToasts';
import { FEATURES } from './config/features';
import { PASSWORD_RECOVERY_PATH } from './config/authRoutes';
import { restoreSavedTranslation } from './services/siteTranslation';

// Componente de carga único de la app
import { PageSkeleton } from './components/LoadingSkeletons';

// Lazy loading de páginas
const Inicio = lazy(() => import('./pages/Inicio'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const RecuperarContrasena = lazy(() => import('./pages/RecuperarContrasena'));
const AcercaDe = lazy(() => import('./pages/AcercaDe'));
const Contacto = lazy(() => import('./pages/Contacto'));
const Mods = lazy(() => import('./pages/Mods'));
const Colecciones = lazy(() => import('./pages/Colecciones'));
const DetalleColeccion = lazy(() => import('./pages/DetalleColeccion'));
const EditarColeccion = lazy(() => import('./pages/EditarColeccion'));
const Servidores = lazy(() => import('./pages/Servidores'));
const DetalleServidor = lazy(() => import('./pages/DetalleServidor'));
const Mapas = lazy(() => import('./pages/Mapas'));
const Minijuegos = lazy(() => import('./pages/Minijuegos'));
const Modpacks = lazy(() => import('./pages/Modpacks'));
const Paquetes = lazy(() => import('./pages/Paquetes'));
const Personajes = lazy(() => import('./pages/Personajes'));
const MisMods = lazy(() => import('./pages/MisMods'));
const AdminPanel = lazy(() => import('./pages/AdminPanel'));
const Configuracion = lazy(() => import('./pages/Configuracion'));
const Comunidad = lazy(() => import('./pages/Comunidad'));
const ForoDetalle = lazy(() => import('./pages/ForoDetalle'));
const PublicProfile = lazy(() => import('./pages/PublicProfile'));
const Tienda = lazy(() => import('./pages/Tienda'));
const ComprarPuntos = lazy(() => import('./pages/ComprarPuntos'));
const Resultados = lazy(() => import('./pages/Resultados')); 
const DetalleContenido = lazy(() => import('./pages/DetalleContenido'));
const SubirModPage = lazy(() => import('./pages/SubirModPage'));
const EditContent = lazy(() => import('./pages/EditContent'));
const Notificaciones = lazy(() => import('./pages/Notificaciones'));
const Ayuda = lazy(() => import('./pages/Ayuda'));
const Terminos = lazy(() => import('./pages/Terminos'));
const Privacidad = lazy(() => import('./pages/Privacidad'));
const Cookies = lazy(() => import('./pages/Cookies'));
const Licencias = lazy(() => import('./pages/Licencias'));

function PasswordRecoveryRedirect() {
  const { passwordRecovery } = useAuth();
  const { pathname } = useLocation();
  return passwordRecovery && pathname !== PASSWORD_RECOVERY_PATH
    ? <Navigate to={PASSWORD_RECOVERY_PATH} replace /> : null;
}

function App() {
  useEffect(restoreSavedTranslation, []);

  // Lógica del Tema Oscuro (Persistencia)
  const [isDarkMode, setIsDarkMode] = useState(() => {
    try {
      const savedTheme = localStorage.getItem('theme');
      return savedTheme === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      if (isDarkMode) {
        document.documentElement.classList.add('dark');
        localStorage.setItem('theme', 'dark');
      } else {
        document.documentElement.classList.remove('dark');
        localStorage.setItem('theme', 'light');
      }
    } catch {
      document.documentElement.classList.toggle('dark', isDarkMode);
    }
  }, [isDarkMode]);

  const toggleTheme = () => setIsDarkMode(!isDarkMode);

  return (
    <ToastProvider>
    <AuthProvider>
      <BrowserRouter>
        <AchievementToasts />
        <Suspense fallback={<PageSkeleton fullscreen label="Cargando página" />}>
          <HistoryScroll />
          <PasswordRecoveryRedirect />
          <Routes>
            {/* RUTAS INDEPENDIENTES: Fuera del Layout principal */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/login-page" element={<LoginPage />} />
            <Route path={PASSWORD_RECOVERY_PATH} element={<RecuperarContrasena />} />
            <Route path="/subir" element={<ProtectedRoute><SubirModPage /></ProtectedRoute>} />

            {/* RUTAS ENVUELTAS EN EL LAYOUT (Llevan Sidebar y Header) */}
            <Route path="/" element={<Layout toggleTheme={toggleTheme} isDarkMode={isDarkMode} />}>
              
              {/* --- RUTAS PRINCIPALES --- */}
              <Route index element={<Inicio />} />
              
              {/* --- CATEGORÍAS --- */}
              <Route path="mods" element={<Mods />} />
              <Route path="colecciones" element={<Colecciones />} />
              <Route path="colecciones/nueva" element={<EditarColeccion />} />
              <Route path="colecciones/:id" element={<DetalleColeccion />} />
              <Route path="colecciones/:id/editar" element={<EditarColeccion />} />
              <Route path="servidores" element={<Servidores />} />
              <Route path="servidor/:id" element={<DetalleServidor />} />
              <Route path="mapas" element={<Mapas />} />
              <Route path="minijuegos" element={<Minijuegos />} />
              <Route path="modpacks" element={<Modpacks />} />
              <Route path="paquetes" element={<Paquetes />} />
              <Route path="personajes" element={<Personajes />} />

              {/* --- BUSCADOR --- */}
              <Route path="buscar" element={<Resultados />} /> 

              {/* --- COMUNIDAD --- */}
              {FEATURES.comunidad && (
                <>
                  <Route path="comunidad" element={<Navigate to="/foro" replace />} />
                  <Route path="foro" element={<Comunidad />} />
                  <Route path="foro/:id" element={<ForoDetalle />} />
                </>
              )}
              <Route path="u/:username" element={<PublicProfile />} />
              
              {/* --- OTROS --- */}
              <Route path="acerca-de" element={<AcercaDe />} />
              <Route path="contacto" element={<Contacto />} />
              <Route path="ayuda" element={<Ayuda />} />
              <Route path="terminos" element={<Terminos />} />
              <Route path="privacidad" element={<Privacidad />} />
              <Route path="cookies" element={<Cookies />} />
              <Route path="licencias" element={<Licencias />} />
              <Route path="/view/:id" element={<DetalleContenido />} />

              {/* --- RUTAS PROTEGIDAS --- */}
              <Route path="tienda" element={<ProtectedRoute><Tienda /></ProtectedRoute>} />
              <Route path="tienda/puntos" element={<ProtectedRoute><ComprarPuntos /></ProtectedRoute>} />
              <Route path="admin" element={
                  <ProtectedRoute requireAdmin={true}>
                    <AdminPanel />
                  </ProtectedRoute>
                } 
              />
              <Route path="configuracion" element={
                  <ProtectedRoute>
                    <Configuracion />
                  </ProtectedRoute>
                } 
              />
              <Route path="mis-mods" element={
                  <ProtectedRoute>
                    <MisMods />
                  </ProtectedRoute>
                } 
              />
              <Route path="edit/:id" element={
                  <ProtectedRoute>
                    <EditContent />
                  </ProtectedRoute>
                } 
              />
              <Route path="notificaciones" element={
                  <ProtectedRoute>
                    <Notificaciones />
                  </ProtectedRoute>
                } 
              />

              {/* 404 - Redirección */}
              <Route path="*" element={<Navigate to="/" />} />
            </Route>
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AuthProvider>
    </ToastProvider>
  );
}

export default App;
