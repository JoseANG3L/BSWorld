import { supabase } from './supabaseClient';
import { PUBLIC_USER_COLUMNS } from '../config/publicUserFields';

function getProfileRow(client, userId) {
  return client.from('users').select(PUBLIC_USER_COLUMNS).eq('id', userId).maybeSingle();
}

function getOAuthUsername(authUser, metadata, provider) {
  let name;
  if (provider === 'github') {
    name = metadata.preferred_username || metadata.user_name || metadata.name;
  } else if (provider === 'discord') {
    name = metadata.custom_claims?.username || metadata.preferred_username || metadata.user_name || metadata.name || metadata.full_name;
  } else {
    name = metadata.full_name || metadata.name || metadata.preferred_username;
  }

  // El nombre público nunca se deriva del correo del proveedor.
  const safeName = typeof name === 'string' && !name.includes('@') ? name : '';
  const base = safeName.normalize('NFKD').replace(/\p{M}/gu, '')
    .toLowerCase().replace(/[^a-z0-9_]/g, '') || 'usuario';
  const suffix = authUser.id.replace(/-/g, '').slice(0, 8);
  return `${base.slice(0, 20 - suffix.length - 1)}_${suffix}`;
}

export async function fetchUserProfile(authUser, client = supabase) {
  let { data, error } = await getProfileRow(client, authUser.id);
  if (error) throw error;

  if (!data) {
    const metadata = authUser.user_metadata || {};
    const provider = authUser.app_metadata?.provider || 'oauth';
    const requestedUsername = provider === 'email' && typeof metadata.username === 'string'
      ? metadata.username.trim()
      : '';

    const username = requestedUsername || getOAuthUsername(authUser, metadata, provider);
    const avatar = (provider === 'email' ? metadata.avatar : null)
      || metadata.avatar_url || metadata.picture
      || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(username)}`;

    const { data: inserted, error: insertError } = await client
      .from('users')
      .insert({
        id: authUser.id,
        username,
        email: authUser.email || `${authUser.id}@example.invalid`,
        avatar,
        role: 'user',
        verificado: false,
        createdat: new Date().toISOString(),
        descripcion: null
      })
      .select(PUBLIC_USER_COLUMNS)
      .single();

    if (insertError?.code === '23505') {
      // El evento SIGNED_IN y el registro pueden crear el mismo perfil a la vez.
      // Una colisión de nombre con otra cuenta sigue siendo un error de registro.
      const existing = await getProfileRow(client, authUser.id);
      if (existing.error) throw existing.error;
      if (!existing.data) throw insertError;
      data = existing.data;
    } else {
      if (insertError) throw insertError;
      data = inserted;
    }
  }

  return { ...authUser, ...data, email: authUser.email, role: data?.role || 'user' };
}

export async function registerUser(email, password, username, avatarUrl, client = supabase) {
  const name = username.trim();
  if (!name) throw { code: 'custom/username-required' };
  if (name.length > 20) throw { code: 'custom/username-too-long' };

  const { data: existingUser, error: lookupError } = await client
    .from('users')
    .select('username')
    .ilike('username', name)
    .maybeSingle();
  if (lookupError) throw lookupError;
  if (existingUser) throw { code: 'custom/username-taken' };

  const { data: authData, error: authError } = await client.auth.signUp({
    email,
    password,
    options: { data: { username: name, avatar: avatarUrl } }
  });
  if (authError) throw authError;

  // Si se exige confirmación de correo, el primer inicio de sesión creará el perfil.
  if (authData.session && authData.user) {
    try {
      await fetchUserProfile(authData.user, client);
    } catch (error) {
      if (error.code === '23505') throw { code: 'custom/username-taken' };
      throw error;
    }
  }

  return authData;
}
