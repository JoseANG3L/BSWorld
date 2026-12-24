import { supabase } from './supabaseClient';

const endpoint = '/.netlify/functions/paypal-points';

export async function getPointCatalog(signal) {
  const response = await fetch(endpoint, { cache: 'no-store', signal });
  if (!response.ok) throw new Error('No se pudo cargar el catálogo de puntos.');
  const catalog = await response.json();
  if (!Array.isArray(catalog.packages) || !['sandbox', 'live'].includes(catalog.mode)) {
    throw new Error('El catálogo de puntos está en mantenimiento.');
  }
  return catalog;
}

export async function getPointOrders(mode, signal) {
  const { data, error } = await supabase.rpc('my_paypal_point_orders', { p_environment: mode }).abortSignal(signal);
  if (error) throw error;
  return data;
}

export async function requestCheckout(payload) {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error('Inicia sesión para continuar con PayPal.');
  const response = await fetch(endpoint, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + session.access_token },
    body: JSON.stringify(payload),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) throw new Error(result?.error || 'No se pudo verificar la compra. Revisa tu historial antes de volver a pagar.');
  return result;
}
