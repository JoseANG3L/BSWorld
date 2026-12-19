import React, { useCallback, useEffect, useRef, useState } from "react";
import { AuthContext, NotificationsContext } from "./AuthContext";
import { supabase } from "../services/supabaseClient";
import { getUnreadNotificationsCount, invalidateNotificationsCache } from "../services/api";
import { fetchUserProfile, registerUser } from '../services/authProfile';

const oauthReturnKey = 'bsworld.oauthReturnTo';

function readOAuthReturn() {
  const saved = sessionStorage.getItem(oauthReturnKey);
  sessionStorage.removeItem(oauthReturnKey);
  if (!saved) return null;
  const target = new URL(saved, window.location.origin);
  return target.origin === window.location.origin ? target : null;
}

const limpiarHashUrl = () => {
  if (window.location.hash.includes('access_token')) {
    window.history.replaceState(window.history.state, document.title, window.location.pathname + window.location.search);
  }
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const pendingProfile = useRef(null);
  const [loading, setLoading] = useState(true);
  
  // Estado global de notificaciones para evitar duplicados
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState([]);
  const refreshUnread = useRef(() => {});

  const signInWithProvider = async (provider, returnTo) => {
    const target = returnTo ? new URL(returnTo, window.location.origin) : null;
    const redirectUrl = target?.origin === window.location.origin ? target : new URL(window.location.origin);
    sessionStorage.removeItem(oauthReturnKey);
    if (target?.origin === window.location.origin) sessionStorage.setItem(oauthReturnKey, target.href);

    try {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo: redirectUrl.origin + redirectUrl.pathname + redirectUrl.search }
      });
      if (error) throw error;
      return data;
    } catch (error) {
      sessionStorage.removeItem(oauthReturnKey);
      throw error;
    }
  };

  // --- FUNCIÓN SIGNUP (Registro tradicional por Email/Password) ---
  const signup = async (email, password, username, avatarUrl) => {
    sessionStorage.removeItem(oauthReturnKey);
    return registerUser(email, password, username, avatarUrl);
  };

  // --- LOGIN / LOGOUT ---
  const login = async (email, password) => {
    sessionStorage.removeItem(oauthReturnKey);
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return data;
  };

  const logout = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  };

  const updateUserProfile = async (updates) => {
    if (!user) return;
    if (pendingProfile.current?.id === user.id) Object.assign(pendingProfile.current.edits, updates);
    setUser(prev => prev?.id === user.id ? { ...prev, ...updates } : prev);
  };

  // INITIAL_SESSION cubre la carga inicial. SIGNED_IN también se emite al volver a la pestaña.
  useEffect(() => {
    let mounted = true;
    let sessionUser = null;
    let retryProfile = false;
    const safetyTimeout = setTimeout(() => setLoading(false), 8000);

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      clearTimeout(safetyTimeout);
      const authUser = session?.user;
      const oauthReturn = event === 'INITIAL_SESSION' ? readOAuthReturn() : null;
      if (!authUser) {
        sessionUser = null;
        retryProfile = false;
        pendingProfile.current = null;
        setUser(null);
        setLoading(false);
        return;
      }

      if (event === 'SIGNED_IN' || event === 'INITIAL_SESSION') limpiarHashUrl();
      if (oauthReturn && oauthReturn.href !== window.location.href) {
        window.location.replace(oauthReturn.href);
        return;
      }
      const changedAccount = authUser.id !== sessionUser?.id;
      const newSignIn = authUser.last_sign_in_at !== sessionUser?.last_sign_in_at;
      if (!changedAccount && !newSignIn && event !== 'USER_UPDATED' && !retryProfile) return;

      sessionUser = authUser;
      retryProfile = false;
      const request = { id: authUser.id, edits: {} };
      pendingProfile.current = request;
      if (changedAccount) setUser({ ...authUser, role: 'user' });
      setLoading(false);
      fetchUserProfile(authUser).then(profile => {
        if (!mounted || pendingProfile.current !== request) return;
        pendingProfile.current = null;
        setUser({ ...profile, ...request.edits });
      }).catch(error => {
        if (!mounted || pendingProfile.current !== request) return;
        console.error("Error cargando perfil:", error);
        pendingProfile.current = null;
        retryProfile = true;
      });
    });

    return () => {
      mounted = false;
      clearTimeout(safetyTimeout);
      subscription.unsubscribe();
    };
  }, []);

  // --- NOTIFICACIONES GLOBALES ---

  // Funciones de notificaciones globales
  const userId = user?.id;
  const refreshNotifications = useCallback(() => {
    refreshUnread.current();
  }, []);

  // Mantener el conteo global sincronizado con los cambios de la tabla.
  useEffect(() => {
    if (!userId) return undefined;

    let active = true;
    let timer;
    let inFlight = false;
    let needsRefresh = false;
    const scheduleRefresh = () => {
      if (!active) return;
      invalidateNotificationsCache(userId);
      if (timer) return;
      timer = setTimeout(async () => {
        timer = undefined;
        if (inFlight) {
          needsRefresh = true;
          return;
        }
        inFlight = true;
        try {
          const count = await getUnreadNotificationsCount(userId, true);
          if (active) setUnreadCount(count);
        } catch (error) {
          console.error('Error cargando conteo de notificaciones:', error);
        } finally {
          inFlight = false;
          if (needsRefresh) {
            needsRefresh = false;
            scheduleRefresh();
          }
        }
      }, 250);
    };
    refreshUnread.current = scheduleRefresh;
    scheduleRefresh();

    const channel = supabase
      .channel(`notifications-count-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "notifications",
          filter: `userid=eq.${userId}`
        },
        scheduleRefresh
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          scheduleRefresh();
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          console.error(`Error en la suscripción al conteo de notificaciones: ${status}`);
        }
      });

    return () => {
      active = false;
      clearTimeout(timer);
      refreshUnread.current = () => {};
      setUnreadCount(0);
      supabase.removeChannel(channel);
    };
  }, [userId]);

  return (
    <AuthContext.Provider value={{ user, login, signup, logout, loading, signInWithProvider, updateUserProfile }}>
      <NotificationsContext.Provider value={{ unreadCount, notifications, setNotifications, refreshNotifications }}>
        {children}
      </NotificationsContext.Provider>
    </AuthContext.Provider>
  );
};
