import React, { useCallback, useEffect, useRef, useState } from "react";
import { AuthContext, NotificationsContext } from "./AuthContext";
import { initialRecoveryCallback, initialRecoveryLink, supabase, takeInitialRecoveryUser } from "../services/supabaseClient";
import { getUnreadNotificationsCount, invalidateNotificationsCache } from "../services/api";
import { fetchUserProfile, registerUser } from '../services/authProfile';
import { PASSWORD_RECOVERY_PATH } from '../config/authRoutes';

const oauthReturnKey = 'bsworld.oauthReturnTo';
const recoveryKey = 'bsworld.passwordRecovery';
let openedRecoveryLink = initialRecoveryLink;

function readPasswordRecovery() {
  try {
    if (initialRecoveryCallback) {
      sessionStorage.removeItem(recoveryKey);
      return null;
    }
    return JSON.parse(sessionStorage.getItem(recoveryKey) || 'null');
  } catch {
    return null;
  }
}

function storePasswordRecovery(recovery) {
  try {
    if (recovery) sessionStorage.setItem(recoveryKey, JSON.stringify(recovery));
    else sessionStorage.removeItem(recoveryKey);
  } catch { /* A recovery session can still be used until the tab is reloaded. */ }
}

function matchesRecovery(recovery, authUser) {
  return Boolean(recovery && authUser && recovery.id === authUser.id && recovery.signedInAt === (authUser.last_sign_in_at ?? null));
}

function recoveryFor(authUser) {
  return { id: authUser.id, signedInAt: authUser.last_sign_in_at ?? null };
}

let recoveryBeforeMount = readPasswordRecovery();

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
  const [passwordRecovery, setPasswordRecovery] = useState(false);
  const recoveryRef = useRef(recoveryBeforeMount);

  const clearPasswordRecovery = useCallback(() => {
    recoveryBeforeMount = null;
    recoveryRef.current = null;
    storePasswordRecovery(null);
    setPasswordRecovery(false);
  }, []);

  const requestPasswordReset = async (email) => {
    sessionStorage.removeItem(oauthReturnKey);
    const redirectTo = new URL(PASSWORD_RECOVERY_PATH, window.location.origin).href;
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo });
    if (error) throw error;
  };

  const resetPassword = async password => {
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();
    if (sessionError || !matchesRecovery(recoveryRef.current, session?.user)) {
      throw new Error('El enlace de recuperación ha caducado. Solicita uno nuevo.');
    }
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw error;
    clearPasswordRecovery();
  };

  const cancelPasswordRecovery = async () => {
    const { error } = await supabase.auth.signOut({ scope: 'local' });
    if (error) throw error;
    clearPasswordRecovery();
  };
  
  // Estado global de notificaciones para evitar duplicados
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState([]);
  const [achievementRevision, setAchievementRevision] = useState(0);
  const refreshUnread = useRef(() => {});

  const signInWithProvider = async (provider, returnTo) => {
    clearPasswordRecovery();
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
    clearPasswordRecovery();
    sessionStorage.removeItem(oauthReturnKey);
    return registerUser(email, password, username, avatarUrl);
  };

  // --- LOGIN / LOGOUT ---
  const login = async (email, password) => {
    clearPasswordRecovery();
    sessionStorage.removeItem(oauthReturnKey);
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return data;
  };

  const logout = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    clearPasswordRecovery();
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

    const earlyRecoveryUser = takeInitialRecoveryUser();
    if (earlyRecoveryUser) {
      openedRecoveryLink = false;
      recoveryBeforeMount = recoveryFor(earlyRecoveryUser);
      recoveryRef.current = recoveryBeforeMount;
      storePasswordRecovery(recoveryBeforeMount);
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      clearTimeout(safetyTimeout);
      const authUser = session?.user;
      const oauthReturn = event === 'INITIAL_SESSION' ? readOAuthReturn() : null;
      const recoveryPage = window.location.pathname === PASSWORD_RECOVERY_PATH || openedRecoveryLink;
      if (event === 'PASSWORD_RECOVERY' && authUser && recoveryPage) {
        openedRecoveryLink = false;
        recoveryBeforeMount = recoveryFor(authUser);
        recoveryRef.current = recoveryBeforeMount;
        storePasswordRecovery(recoveryRef.current);
        sessionStorage.removeItem(oauthReturnKey);
      }
      const recovering = matchesRecovery(recoveryRef.current, authUser);
      if (recovering) setPasswordRecovery(true);
      else clearPasswordRecovery();
      if (!authUser) {
        sessionUser = null;
        retryProfile = false;
        pendingProfile.current = null;
        setUser(null);
        setLoading(false);
        return;
      }

      if (event === 'SIGNED_IN' || event === 'INITIAL_SESSION' || event === 'PASSWORD_RECOVERY') limpiarHashUrl();
      if (oauthReturn && !recoveryPage && !recovering && oauthReturn.href !== window.location.href) {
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
  }, [clearPasswordRecovery]);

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
        (payload) => {
          scheduleRefresh();
          if (active && payload.eventType === 'INSERT' && payload.new?.type === 'achievement') {
            setAchievementRevision(previous => previous + 1);
          }
        }
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          scheduleRefresh();
          if (active) setAchievementRevision(previous => previous + 1);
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
    <AuthContext.Provider value={{ user, login, signup, logout, loading, signInWithProvider, updateUserProfile, passwordRecovery, requestPasswordReset, resetPassword, cancelPasswordRecovery }}>
      <NotificationsContext.Provider value={{ unreadCount, notifications, setNotifications, refreshNotifications, achievementRevision }}>
        {children}
      </NotificationsContext.Provider>
    </AuthContext.Provider>
  );
};
