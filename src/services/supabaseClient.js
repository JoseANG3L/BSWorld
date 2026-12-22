import { createClient } from '@supabase/supabase-js';
import { PASSWORD_RECOVERY_PATH } from '../config/authRoutes';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

const callbackUrl = new URL(window.location.href);
const callbackHash = new URLSearchParams(callbackUrl.hash.slice(1));
const callbackQuery = callbackUrl.searchParams;
export const initialRecoveryLink = callbackHash.get('type') === 'recovery' || callbackQuery.get('type') === 'recovery';
export const initialRecoveryCallback = initialRecoveryLink || (callbackUrl.pathname === PASSWORD_RECOVERY_PATH &&
  (callbackHash.has('error') || callbackHash.has('error_code') || callbackHash.has('access_token') ||
    callbackQuery.has('code') || callbackQuery.has('error') || callbackQuery.has('error_code')));

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// El SDK puede procesar el enlace antes de que React monte AuthProvider.
let recoveryUser;
let recoverySubscription;
if (initialRecoveryCallback) {
  const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
    if (event === 'PASSWORD_RECOVERY' && session?.user) recoveryUser = session.user;
  });
  recoverySubscription = subscription;
}

export function takeInitialRecoveryUser() {
  recoverySubscription?.unsubscribe();
  recoverySubscription = null;
  const user = recoveryUser;
  recoveryUser = null;
  return user;
}
