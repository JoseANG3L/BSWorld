import { supabase } from './supabaseClient';
import { v4 as uuidv4 } from 'uuid';
import { CARD_COLUMNS, catalogStamp, isCatalogVersionCurrent, clearCatalogPages, isMissingView, literalPattern, readPublicRows } from './catalog';
import { withDownloadId } from '../utils/downloadId';
import { getDownloadCount, getTotalDownloads } from '../utils/downloadCount';
import { PUBLIC_USER_COLUMNS } from '../config/publicUserFields';
import { rememberAvatarFrame } from './avatarFrames';

// --- SISTEMA DE CACHÉ ---
const userCache = Object.create(null);
const userCacheExpiry = Object.create(null);
const usernameMap = Object.create(null);
const profileInvalidatedAt = new Map();
let profileInvalidationVersion = 0;
const notificationsCache = new Map(); // Cache para notificaciones
const CACHE_TTL = 5 * 60 * 1000; // 5 minutos de TTL para cache

// ---------------------------------------------------------
// 1-3. CONTENIDO (Obtención)
// ---------------------------------------------------------

// Caché en memoria con TTL: evita refetchear la tabla completa al navegar
const contentCache = { data: null, timestamp: 0 };
const statsCache = { data: null, timestamp: 0 };
let statsRequest;
const CONTENT_TTL = 2 * 60 * 1000; // 2 minutos
export const getContentByType = async (tipo) => {
  const { data, error } = await supabase
    .from('content')
    .select(CARD_COLUMNS)
    .eq('tipo', tipo)
    .eq('estado', 'aceptado')
    .eq('visibilidad', 'publico')
    .is('parent_id', null)
    .order('creado', { ascending: false });
  if (error) throw error;
  return data;
};

export const getPublicContent = async (forceRefresh = false) => {
  if (!forceRefresh && contentCache.data && Date.now() - contentCache.timestamp < CONTENT_TTL) {
    return contentCache.data;
  }
  const stamp = catalogStamp();
  const { data, error } = await supabase
    .from('content')
    .select(CARD_COLUMNS)
    .eq('estado', 'aceptado')
    .eq('visibilidad', 'publico')
    .is('parent_id', null)
    .order('creado', { ascending: false });
  if (error) return contentCache.data || [];
  if (isCatalogVersionCurrent(stamp)) {
    contentCache.data = data;
    contentCache.timestamp = Date.now();
  }
  return data;
};

export const invalidateContentCache = () => {
  clearCatalogPages();
  contentCache.data = null;
  contentCache.timestamp = 0;
  statsCache.data = null;
  statsCache.timestamp = 0;
};

export const getAdminContent = async () => {
  const { data, error } = await supabase
    .from('content')
    .select('*, comment_totals:comments(count)')
    .order('creado', { ascending: false });
  if (error) throw error;
  return data.map(({ comment_totals, ...item }) => ({ ...item, comments_count: comment_totals?.[0]?.count ?? 0 }));
};

export const getContentById = async (id, userId = null, userRole = null) => {
  const { data, error } = await supabase.from('content').select('*').eq('id', id).single();
  if (error) return null;
  
  // Control de acceso por visibilidad y estado
  if (data) {
    const visibilidad = data.visibilidad || 'publico';
    const estado = data.estado || data.status;
    const ownerId = data.aporte?.uid || data.aporte?.id || data.aporte;
    const isRevision = data.parent_id !== null;
    
    // Admin puede ver todo el contenido incluyendo revisiones
    if (userRole === 'admin') {
      return data;
    }
    
    // Si es una revisión, solo el dueño o admin pueden verla
    if (isRevision) {
      if (userId !== ownerId) return null;
      return data; // El dueño puede ver su propia revisión
    }
    
    // Si es privado, solo el dueño puede verlo
    if (visibilidad === 'privado') {
      if (userId !== ownerId) return null;
    }
    
    // Si está en borrador, solo el dueño puede verlo
    if (estado === 'borrador' || estado === 'draft') {
      if (userId !== ownerId) return null;
    }
    
    // Si está en revisión, solo el dueño puede verlo
    if (estado === 'revision' || estado === 'pending' || estado === 'en_revision') {
      if (userId !== ownerId) return null;
    }
    
    // Si es no-listado o publico, cualquiera puede verlo
  }
  
  return data;
};

export const getUserContent = async (uid) => {
  const { data, error } = await supabase
    .from('content')
    .select('*, comment_totals:comments(count)')
    .eq('aporte', uid)
    .order('creado', { ascending: false });
  if (error) throw error;
  return data.map(({ comment_totals, ...item }) => ({ ...item, comments_count: comment_totals?.[0]?.count ?? 0 }));
};

// ---------------------------------------------------------
// 4. GESTIÓN DE CONTENIDO (UPDATE/DELETE/CREATE)
// ---------------------------------------------------------
const preserveDownloadCounts = (downloads, currentDownloads) => {
  const currentById = new Map();
  const currentByUrl = new Map();
  const referencedIds = new Set(downloads.map(download => download.id));
  for (const download of currentDownloads.map(withDownloadId)) {
    currentById.set(download.id, download);
    if (referencedIds.has(download.id)) continue;
    const url = download.url?.trim();
    if (!currentByUrl.has(url)) currentByUrl.set(url, []);
    currentByUrl.get(url).push(download);
  }

  return downloads.map(download => {
    const current = download.id
      ? currentById.get(download.id)
      : currentByUrl.get(download.url?.trim())?.shift();
    return {
      ...download,
      id: download.id || current?.id || uuidv4(),
      count: getDownloadCount(current ? current.count : download.count)
    };
  });
};

// La columna descargas también se actualiza al descargar. Comprobar su valor
// anterior en el UPDATE evita sobrescribir una descarga registrada tras la lectura.
async function updateDownloadsSafely(id, getChanges, columns) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const { data: current, error: readError } = await supabase
      .from('content').select('descargas').eq('id', id).single();
    if (readError) throw readError;

    const currentDownloads = Array.isArray(current.descargas) ? current.descargas : [];
    let query = supabase.from('content').update(getChanges(currentDownloads)).eq('id', id);
    query = current.descargas == null
      ? query.is('descargas', null)
      : query.eq('descargas', JSON.stringify(current.descargas));

    const { data: saved, error } = await query.select(columns).maybeSingle();
    if (error) throw error;
    if (saved) return saved;
  }

  throw new Error('No se pudieron guardar las descargas. Verifica tus permisos o vuelve a intentarlo.');
}

async function saveContentRow(id, changes, columns) {
  if (Array.isArray(changes.descargas)) {
    return updateDownloadsSafely(id, currentDownloads => ({
      ...changes,
      descargas: preserveDownloadCounts(changes.descargas, currentDownloads)
    }), columns);
  }

  const { data: saved, error } = await supabase
    .from('content').update(changes).eq('id', id).select(columns).maybeSingle();
  if (error) throw error;
  return saved;
}

export const updateContent = async (id, data) => {
  const { creado: _created, ...changes } = data;
  const { data: currentData } = await supabase
    .from('content')
    .select('estado, visibilidad, aporte, titulo, tipo, imagen')
    .eq('id', id)
    .single();

  // Guardamos primero. Así una notificación fallida nunca impide actualizar el contenido.
  const saveTimestamp = new Date().toISOString();
  const columns = Array.isArray(changes.descargas) ? 'id, creado, actualizado, descargas' : 'id, creado, actualizado';
  const saved = await saveContentRow(id, { ...changes, actualizado: saveTimestamp }, columns);

  // Confirmar la fila modificada en la misma operación. Un trigger o una edición
  // simultánea pueden cambiar actualizado sin que el guardado haya fallado.
  if (!saved) {
    throw new Error('No se pudo guardar el contenido. Verifica tus permisos o que siga existiendo.');
  }

  invalidateContentCache();

  // Notificaciones: best-effort, no bloquean el guardado.
  try {
    if (data.estado && currentData?.estado !== data.estado && (data.estado === 'published' || data.estado === 'aceptado' || data.estado === 'rejected' || data.estado === 'rechazado' || data.estado === 'pending' || data.estado === 'revision')) {
      const uploaderUid = currentData.aporte?.uid || currentData.aporte;
      if (uploaderUid) {
        await createStatusNotification(
          uploaderUid,
          id,
          data.titulo || currentData.titulo,
          data.imagen || currentData.imagen,
          data.tipo || currentData.tipo,
          data.estado
        );

        if (data.estado === 'pending' || data.estado === 'revision') {
          await createAdminReviewNotification(
            id,
            data.titulo || currentData.titulo,
            data.imagen || currentData.imagen,
            data.tipo || currentData.tipo,
            uploaderUid
          );
        }
      }
    }

    if (data.visibilidad && currentData?.visibilidad !== data.visibilidad) {
      const uploaderUid = currentData.aporte?.uid || currentData.aporte;
      if (uploaderUid) {
        await createVisibilityNotification(
          uploaderUid,
          id,
          data.titulo || currentData.titulo,
          data.imagen || currentData.imagen,
          data.tipo || currentData.tipo,
          data.visibilidad
        );
      }
    }
  } catch (notificationError) {
    console.error('El contenido se guardó, pero no se pudo crear la notificación:', notificationError);
  }

  return saved;
};

// --- SISTEMA DE VERSIONES/REVISIONES ---

// Crear una revisión de contenido existente
export const createRevision = async (originalId, data, userId) => {
  try {
    // Obtener el contenido original
    const { data: original, error: fetchError } = await supabase
      .from('content')
      .select('*')
      .eq('id', originalId)
      .single();
    
    if (fetchError || !original) {
      throw new Error('No se encontró el contenido original');
    }
    
    // Verificar que el usuario es el dueño
    const ownerId = original.aporte?.uid || original.aporte;
    if (userId !== ownerId) {
      throw new Error('No tienes permiso para editar este contenido');
    }
    
    // Crear la revisión con los cambios
    const revisionId = uuidv4();
    const revisionData = {
      ...original,
      ...data,
      id: revisionId,
      parent_id: originalId,
      estado: 'revision',
      creado: new Date().toISOString(),
      actualizado: new Date().toISOString(),
      vistas: 0, // Reset stats for revision
      likes_count: 0
    };
    
    const { error: insertError } = await supabase
      .from('content')
      .insert(revisionData);
    
    if (insertError) throw insertError;
    
    // Notificar a administradores sobre la revisión
    try {
      await createAdminReviewNotification(
        revisionId,
        data.titulo || original.titulo,
        data.imagen || original.imagen,
        data.tipo || original.tipo,
        userId
      );
    } catch (notificationError) {
      console.error('Error creando notificación de revisión:', notificationError);
      // No fallar la revisión si la notificación falla
    }
    
    return revisionId;
  } catch (error) {
    console.error('Error creando revisión:', error);
    throw error;
  }
};

// Aprobar una revisión y fusionarla con el original
export const approveRevision = async (revisionId) => {
  try {
    // Obtener la revisión
    const { data: revision, error: revisionError } = await supabase
      .from('content')
      .select('*')
      .eq('id', revisionId)
      .single();
    
    if (revisionError || !revision) {
      throw new Error('No se encontró la revisión');
    }
    
    if (!revision.parent_id) {
      throw new Error('Esta no es una revisión');
    }
    
    const originalId = revision.parent_id;
    
    // Actualizar el contenido original con los datos de la revisión
    const updatedOriginal = await saveContentRow(originalId, {
      titulo: revision.titulo,
      descripcion: revision.descripcion,
      tipo: revision.tipo,
      imagen: revision.imagen,
      galeria: revision.galeria,
      creadores: revision.creadores,
      tags: revision.tags,
      descargas: revision.descargas,
      visibilidad: revision.visibilidad,
      estado: 'aceptado',
      actualizado: new Date().toISOString()
    }, 'id');
    if (!updatedOriginal) throw new Error('No se pudo actualizar el contenido original.');
    
    // Eliminar la revisión
    const { error: deleteError } = await supabase
      .from('content')
      .delete()
      .eq('id', revisionId);

    if (deleteError) throw deleteError;
    invalidateContentCache();
    
    // Notificar al creador que la revisión fue aprobada
    const ownerId = revision.aporte?.uid || revision.aporte;
    if (ownerId) {
      await createStatusNotification(
        ownerId,
        originalId,
        revision.titulo,
        revision.imagen,
        revision.tipo,
        'aceptado'
      );
    }
    
    return true;
  } catch (error) {
    console.error('Error aprobando revisión:', error);
    throw error;
  }
};

// Rechazar una revisión
export const rejectRevision = async (revisionId) => {
  try {
    // Obtener la revisión
    const { data: revision, error: revisionError } = await supabase
      .from('content')
      .select('*')
      .eq('id', revisionId)
      .single();
    
    if (revisionError || !revision) {
      throw new Error('No se encontró la revisión');
    }
    
    if (!revision.parent_id) {
      throw new Error('Esta no es una revisión');
    }
    
    const originalId = revision.parent_id;
    
    // Eliminar la revisión
    const { error: deleteError } = await supabase
      .from('content')
      .delete()
      .eq('id', revisionId);

    if (deleteError) throw deleteError;
    invalidateContentCache();
    
    // Notificar al creador que la revisión fue rechazada
    const ownerId = revision.aporte?.uid || revision.aporte;
    if (ownerId) {
      await createStatusNotification(
        ownerId,
        originalId,
        revision.titulo,
        revision.imagen,
        revision.tipo,
        'rechazado'
      );
    }
    
    return true;
  } catch (error) {
    console.error('Error rechazando revisión:', error);
    throw error;
  }
};

// Obtener revisiones pendientes para administradores
export const getPendingRevisions = async () => {
  try {
    const { data, error } = await supabase
      .from('content')
      .select('*')
      .eq('estado', 'revision')
      .not('parent_id', 'is', null)
      .order('creado', { ascending: false });
    
    if (error) throw error;
    return data || [];
  } catch (error) {
    console.error('Error obteniendo revisiones pendientes:', error);
    return [];
  }
};

// Obtener revisiones de un contenido específico
export const getContentRevisions = async (originalId) => {
  try {
    const { data, error } = await supabase
      .from('content')
      .select('*')
      .eq('parent_id', originalId)
      .order('creado', { ascending: false });
    
    if (error) throw error;
    return data || [];
  } catch (error) {
    console.error('Error obteniendo revisiones del contenido:', error);
    return [];
  }
};

export const deleteContent = async (id) => {
  const { error } = await supabase.from('content').delete().eq('id', id).select('id').single();
  if (error) throw error;
  invalidateContentCache();
  return true;
};

export const createContent = async (data, isUserSubmission = false) => {
  const finalStatus = isUserSubmission ? 'revision' : (data.estado || 'aceptado');
  const newId = uuidv4();

  const payload = { ...data, id: newId, creado: data.creado || new Date().toISOString(), estado: finalStatus, vistas: 0 };
  if (Array.isArray(payload.descargas)) {
    payload.descargas = payload.descargas.map(download => ({ ...download, id: download.id || uuidv4() }));
  }
  const { error } = await supabase.from('content').insert(payload);
  if (error) throw error;
  invalidateContentCache();
  
  // Notificar al usuario que subió el contenido si está en revisión
  if (finalStatus === 'revision' || finalStatus === 'pending') {
    const uploaderUid = data.aporte?.uid || data.aporte;
    if (uploaderUid) {
      // El mod ya está guardado. Un fallo en los avisos no debe provocar otro envío.
      const notifications = await Promise.allSettled([
        createStatusNotification(uploaderUid, newId, data.titulo, data.imagen, data.tipo, finalStatus),
        createAdminReviewNotification(newId, data.titulo, data.imagen, data.tipo, uploaderUid)
      ]);
      for (const notification of notifications) {
        if (notification.status === 'rejected') {
          console.error('No se pudo enviar una notificación del mod guardado:', notification.reason);
        }
      }
    }
  }
  
  return newId;
};

// ---------------------------------------------------------
// 5. ESTADÍSTICAS (Vistas y Descargas)
// ---------------------------------------------------------
export const registerView = async (contentId) => {
  const { error } = await supabase.rpc('register_view', { p_content_id: contentId });
  if (error) throw error;
};

export const registerDownload = async (contentId, downloadUrl, userId = null) => {
  const { error } = await supabase.rpc('register_download_count', { p_content_id: contentId, p_url: downloadUrl });
  if (error) throw error;
  
  invalidateContentCache();

  // Crear notificación de descarga si hay un usuario autenticado
  if (userId) {
    const { data } = await supabase.from('content').select('aporte, titulo, imagen, tipo').eq('id', contentId).single();
    if (data) await createDownloadNotificationForContent(userId, contentId, data);
  }
};

// Función auxiliar para crear notificación de descarga
const createDownloadNotificationForContent = async (actorId, contentId, content) => {
  try {
    const contentOwnerId = content.aporte?.uid || content.aporte;
    
    // No notificar al usuario si descarga su propio contenido
    if (contentOwnerId === actorId) return;
    
    // Crear notificación (solo con actorId)
    await createDownloadNotification(
      contentOwnerId,
      contentId,
      content.titulo,
      content.imagen,
      content.tipo,
      actorId
    );
  } catch (error) {
    console.error("Error creando notificación de descarga:", error);
  }
};

async function readGlobalStats(stamp) {
  const { data, error } = await supabase.from('public_mod_stats').select('users,downloads,mods').single();
  let stats = data;
  if (isMissingView(error)) {
    const [users, content] = await Promise.all([
      supabase.from('users').select('id', { count: 'exact', head: true }),
      readPublicRows('descargas')
    ]);
    if (users.error) throw users.error;
    const downloads = content.reduce((sum, row) => sum + getTotalDownloads(row.descargas), 0);
    stats = { users: users.count, mods: content.length, downloads };
  } else if (error) {
    throw error;
  }
  if (isCatalogVersionCurrent(stamp)) {
    statsCache.data = stats;
    statsCache.timestamp = Date.now();
  }
  return stats;
}

export const getGlobalStats = async (forceRefresh = false) => {
  if (!forceRefresh && statsCache.data && Date.now() - statsCache.timestamp < CONTENT_TTL) {
    return statsCache.data;
  }
  if (statsRequest && isCatalogVersionCurrent(statsRequest.stamp)) return statsRequest.promise;
  const stamp = catalogStamp();
  const request = { stamp, promise: readGlobalStats(stamp) };
  statsRequest = request;
  try {
    return await request.promise;
  } finally {
    if (statsRequest === request) statsRequest = undefined;
  }
};

// ---------------------------------------------------------
// 6. USUARIOS Y CACHÉ
// ---------------------------------------------------------

function cacheProfile(data) {
  const previousName = userCache[data.id]?.nombre?.toLowerCase();
  if (previousName && usernameMap[previousName] === data.id) delete usernameMap[previousName];
  const profile = {
    uid: data.id, nombre: data.username, imagen: data.avatar || null,
    banner: data.banner || null, verificado: !!data.verificado, role: data.role,
    createdat: data.createdat || null, descripcion: data.descripcion || null,
    youtube: data.youtube || null, twitter: data.twitter || null, instagram: data.instagram || null,
    linkedin: data.linkedin || null, github: data.github || null, discord: data.discord || null,
    website: data.website || null,
    frame: Object.hasOwn(data, 'frame') ? data.frame : userCache[data.id]?.frame ?? null
  };
  userCache[data.id] = profile;
  userCacheExpiry[data.id] = Date.now() + CACHE_TTL;
  if (profile.nombre) usernameMap[profile.nombre.toLowerCase()] = data.id;
  return profile;
}

export function invalidateUserProfile(uid) {
  profileInvalidatedAt.set(uid, ++profileInvalidationVersion);
  delete userCache[uid];
  delete userCacheExpiry[uid];
  for (const [name, id] of Object.entries(usernameMap)) {
    if (id === uid) delete usernameMap[name];
  }
  invalidateContentCache();
}

// Las tarjetas montadas juntas comparten la consulta de sus avatares.
const pendingProfiles = new Map();
const queuedProfiles = new Map();
async function flushProfiles() {
  const entries = [...queuedProfiles];
  queuedProfiles.clear();
  for (let start = 0; start < entries.length; start += 50) {
    const batch = entries.slice(start, start + 50);
    const ids = batch.map(([id]) => id);
    const requestVersion = profileInvalidationVersion;
    try {
      const response = await supabase.from('users').select(PUBLIC_USER_COLUMNS).in('id', ids);
      if (response.error) throw response.error;
      response.data?.forEach(profile => {
        if ((profileInvalidatedAt.get(profile.id) ?? 0) <= requestVersion) cacheProfile(profile);
      });
    } catch (error) {
      console.error('Error cargando perfiles:', error);
    } finally {
      for (const [id, resolve] of batch) {
        pendingProfiles.delete(id);
        if ((profileInvalidatedAt.get(id) ?? 0) > requestVersion) getUserPublicProfile(id).then(resolve);
        else resolve(userCache[id] || null);
      }
    }
  }
}

export function getUserPublicProfile(uid) {
  if (!uid || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(uid)) return Promise.resolve(null);
  if (userCache[uid] && userCacheExpiry[uid] > Date.now()) return Promise.resolve(userCache[uid]);
  if (!pendingProfiles.has(uid)) {
    if (!queuedProfiles.size) queueMicrotask(flushProfiles);
    pendingProfiles.set(uid, new Promise(resolve => queuedProfiles.set(uid, resolve)));
  }
  return pendingProfiles.get(uid);
}

export const prefetchUserProfiles = uids => Promise.all((uids || []).map(getUserPublicProfile));

export const getUserByUsername = async (username, { refresh = false } = {}) => {
  const lowerUser = username.trim().toLowerCase();
  const cachedId = usernameMap[lowerUser];
  if (!refresh && cachedId && userCacheExpiry[cachedId] > Date.now() && userCache[cachedId]?.nombre?.toLowerCase() === lowerUser) {
    return userCache[cachedId];
  }

  const requestVersion = profileInvalidationVersion;
  const startedAt = Date.now();
  const { data, error } = await supabase.rpc('get_profile_by_username', { p_username: username });
  if (error && refresh) throw error;

  if (data && !error) {
    if ((profileInvalidatedAt.get(data.id) ?? 0) > requestVersion) return getUserByUsername(username, { refresh: true });
    if (Object.hasOwn(data, 'frame')) rememberAvatarFrame(data.id, data.username, data.frame, startedAt);
    return cacheProfile(data);
  }
  return null;
};

export const getAllUsers = async () => {
  const { data, error } = await supabase.from('users').select('id,username,avatar,role,createdat').order('createdat', { ascending: false });
  return error ? [] : data;
};

// 1. BUSCAR USUARIOS (Para el autocompletado en el formulario)
export const searchUsers = async (searchTerm) => {
  if (!searchTerm || searchTerm.length < 2) return [];
  const term = searchTerm.toLowerCase();

  // Buscamos usuarios cuyo nombre_lower contenga el término
  const { data, error } = await supabase
    .from('users')
    .select('id, username, avatar')
    .ilike('username', `%${term}%`)
    .limit(5);

  if (error) return [];
  
  return data.map(u => ({
    uid: u.id,
    nombre: u.username,
    imagen: u.avatar
  }));
};

// 2. BUSCADOR GLOBAL (Para que SubirMod o el Header tengan funcionalidad de búsqueda)
export const searchGlobalContent = async (searchTerm) => {
  const term = searchTerm.toLowerCase();
  
  const { data, error } = await supabase
    .from('content')
    .select('*')
    .eq('estado', 'aceptado')
    .eq('visibilidad', 'publico')
    .is('parent_id', null)
    .or(`titulo.ilike.%${term}%,tags.cs.{${term}}`);

  if (error) return [];
  return data;
};

// --- NOTIFICACIONES ---

// ÍNDICES RECOMENDADOS PARA SUPABASE (ejecutar en SQL Editor):
/*
-- Índice compuesto para consultas principales de notificaciones
CREATE INDEX IF NOT EXISTS idx_notifications_user_creado 
ON notifications(userId, creado DESC);

-- Índice para filtrar por leída/no leída
CREATE INDEX IF NOT EXISTS idx_notifications_user_leida 
ON notifications(userId, leida, creado DESC);

-- Índice para consultas por tipo
CREATE INDEX IF NOT EXISTS idx_notifications_type 
ON notifications(type, creado DESC);

-- Índice para contenido específico
CREATE INDEX IF NOT EXISTS idx_notifications_mod 
ON notifications(modId, creado DESC);

-- Índice para actor (usuario que realizó la acción)
CREATE INDEX IF NOT EXISTS idx_notifications_actor 
ON notifications(actorId, creado DESC);
*/

// Función auxiliar para crear notificaciones de diferentes tipos
export const createNotification = async (notificationData) => {
  const dbData = {
    userid: notificationData.userId,
    modid: notificationData.modId,
    modtitle: notificationData.modTitle,
    modimage: notificationData.modImage,
    modtype: notificationData.modType,
    type: notificationData.type,
    estado: notificationData.estado,
    actorid: notificationData.actorId,
    commenttext: notificationData.commentText,
    parentid: notificationData.parentId,
    visibilidad: notificationData.visibilidad,
    creado: new Date().toISOString(),
    leida: false
  };

  const { error } = await supabase.from('notifications').insert(dbData);
  if (error) throw error;
  return true;
};

// Crear notificación de like
export const createLikeNotification = async (contentOwnerId, contentId, contentTitle, contentImage, contentType, actorId) => {
  return createNotification({
    userId: contentOwnerId,
    modId: contentId,
    modTitle: contentTitle,
    modImage: contentImage,
    modType: contentType,
    type: 'like',
    actorId
  });
};

// Crear notificación de comentario
export const createCommentNotification = async (contentOwnerId, contentId, contentTitle, contentImage, contentType, actorId, commentText, parentId = null) => {
  
  const result = await createNotification({
    userId: contentOwnerId,
    modId: contentId,
    modTitle: contentTitle,
    modImage: contentImage,
    modType: contentType,
    type: 'comment',
    actorId,
    commentText,
    parentId
  });
  
  return result;
};

// Crear notificación de descarga
export const createDownloadNotification = async (contentOwnerId, contentId, contentTitle, contentImage, contentType, actorId) => {
  return createNotification({
    userId: contentOwnerId,
    modId: contentId,
    modTitle: contentTitle,
    modImage: contentImage,
    modType: contentType,
    type: 'download',
    actorId
  });
};

// Crear notificación de cambio de estado (revisión, aceptado, rechazado)
export const createStatusNotification = async (contentOwnerId, contentId, contentTitle, contentImage, contentType, newStatus) => {
  return createNotification({
    userId: contentOwnerId,
    modId: contentId,
    modTitle: contentTitle,
    modImage: contentImage,
    modType: contentType,
    type: 'status',
    estado: newStatus
  });
};

// Crear notificación para administradores sobre contenido pendiente de revisión
export const createAdminReviewNotification = async (contentId, contentTitle, contentImage, contentType, contentOwnerId) => {
  try {
    console.log("DEBUG: Creando notificación de revisión para admins", { contentId, contentTitle, contentOwnerId });
    
    // Obtener usuarios con rol de administrador
    const { data: admins, error } = await supabase
      .from('users')
      .select('id')
      .eq('role', 'admin');
    
    if (error) {
      console.error("Error obteniendo administradores:", error);
      return;
    }
    
    console.log("DEBUG: Administradores encontrados:", admins?.length || 0);
    
    // Si no hay administradores, no hacer nada
    if (!admins || admins.length === 0) {
      console.log("No hay administradores configurados para notificaciones de revisión");
      return;
    }
    
    // Notificar a cada administrador
    for (const admin of admins) {
      console.log("DEBUG: Enviando notificación a admin:", admin.id);
      await createNotification({
        userId: admin.id,
        modId: contentId,
        modTitle: contentTitle,
        modImage: contentImage,
        modType: contentType,
        type: 'status',
        estado: 'pending',
        actorId: contentOwnerId // Para saber quién envió el contenido
      });
    }
    
    // Invalidar cache de los administradores
    for (const admin of admins) {
      invalidateNotificationsCache(admin.id);
    }
    
    console.log("DEBUG: Notificaciones de revisión enviadas exitosamente");
  } catch (error) {
    console.error("Error creando notificaciones de revisión para administradores:", error);
  }
};

// Crear notificación de cambio de visibilidad
export const createVisibilityNotification = async (contentOwnerId, contentId, contentTitle, contentImage, contentType, newVisibility) => {
  return createNotification({
    userId: contentOwnerId,
    modId: contentId,
    modTitle: contentTitle,
    modImage: contentImage,
    modType: contentType,
    type: 'visibility',
    visibilidad: newVisibility
  });
};

export const getUserNotifications = async (userId, onlyUnread = false, limit = 50, offset = 0, forceRefresh = false, { dateRange = null, readFilter = 'all' } = {}) => {
  try {
    
    // Generar clave de cache
    const cacheKey = `${userId}_${onlyUnread}_${limit}_${offset}_${readFilter}_${dateRange?.from || ''}_${dateRange?.to || ''}`;
    
    // Verificar cache si no es forzado
    if (!forceRefresh) {
      const cached = notificationsCache.get(cacheKey);
      if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
        return cached.data;
      }
    }
    
    let query = supabase
      .from('notifications')
      .select('*')
      .eq('userid', userId)
      .order('creado', { ascending: false })
      .order('id', { ascending: false })
      .range(offset, offset + limit - 1);

    if (onlyUnread || readFilter === 'unread') {
      query = query.eq('leida', false);
    } else if (readFilter === 'read') {
      query = query.eq('leida', true);
    }

    if (dateRange) query = query.gte('creado', dateRange.from).lte('creado', dateRange.to);

    const { data, error } = await query;

    if (error) {
      throw error;
    }
    
    // Guardar en cache
    notificationsCache.set(cacheKey, {
      data: data || [],
      timestamp: Date.now()
    });
    
    return data || [];
  } catch (error) {
    console.error('Error al obtener notificaciones:', error);
    throw error;
  }
};

export const getUnreadNotificationsCount = async (userId, forceRefresh = false) => {
  try {
    // Generar clave de cache
    const cacheKey = `count_${userId}`;
    
    // Verificar cache si no es forzado
    if (!forceRefresh) {
      const cached = notificationsCache.get(cacheKey);
      if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
        return cached.data;
      }
    }
    
    const { count, error } = await supabase
      .from('notifications')
      .select('*', { count: 'exact', head: true })
      .eq('userid', userId)
      .eq('leida', false);

    if (error) throw error;
    
    const result = count || 0;
    
    // Guardar en cache
    notificationsCache.set(cacheKey, {
      data: result,
      timestamp: Date.now()
    });
    
    return result;
  } catch (error) {
    console.error("Error al obtener conteo de notificaciones no leídas:", error);
    return 0;
  }
};

// Invalidar cache de notificaciones para un usuario específico
export const invalidateNotificationsCache = (userId) => {
  notificationsCache.delete(`count_${userId}`);
  const keysToDelete = [];
  for (const key of notificationsCache.keys()) {
    if (key.startsWith(`${userId}_`)) {
      keysToDelete.push(key);
    }
  }
  keysToDelete.forEach(key => notificationsCache.delete(key));
};

export const markNotificationAsRead = async (notificationId, userId) => {
  try {
    const { error } = await supabase
      .from('notifications')
      .update({ leida: true })
      .eq('id', notificationId);
      
    if (error) throw error;
    
    // Invalidar cache si se proporciona userId
    if (userId) {
      invalidateNotificationsCache(userId);
    }
    
    return true;
  } catch (error) {
    console.error("Error marcando notificación como leída:", error);
    throw error;
  }
};

export const markNotificationAsUnread = async (notificationId, userId) => {
  try {
    const { error } = await supabase
      .from('notifications')
      .update({ leida: false })
      .eq('id', notificationId);
      
    if (error) throw error;
    
    // Invalidar cache si se proporciona userId
    if (userId) {
      invalidateNotificationsCache(userId);
    }
    
    return true;
  } catch (error) {
    console.error("Error marcando notificación como no leída:", error);
    throw error;
  }
};

// Marca de una sola vez TODAS las notificaciones del usuario como leídas.
export const markAllNotificationsAsRead = async (userId) => {
  if (!userId) return false;
  try {
    const { error } = await supabase
      .from('notifications')
      .update({ leida: true })
      .eq('userid', userId)
      .eq('leida', false);

    if (error) throw error;
    invalidateNotificationsCache(userId);
    return true;
  } catch (error) {
    console.error("Error marcando todas las notificaciones como leídas:", error);
    throw error;
  }
};

// Buscar créditos vinculados por ID y créditos externos por nombre.
export const getContentByCreator = async (creatorName) => {
  try {
    const items = [];
    const pageSize = 500;
    while (true) {
      const { data, error } = await supabase
        .rpc('get_content_by_creator', { p_creator_name: creatorName })
        .select(CARD_COLUMNS)
        .order('id')
        .range(items.length, items.length + pageSize - 1);
      if (error?.code === 'PGRST103' && items.length) break;
      if (error) throw error;
      items.push(...data);
      if (data.length < pageSize) break;
    }
    return items;
  } catch (error) {
    console.error("Error buscando por creador:", error);
    return [];
  }
};

// --- ALIAS PARA COMPATIBILIDAD ---
export const getAllContent = getPublicContent;

// --- ELIMINAR NOTIFICACIÓN ---
export const deleteNotification = async (notificationId) => {
  try {
    const { error } = await supabase
      .from('notifications')
      .delete()
      .eq('id', notificationId);
      
    if (error) throw error;
    return true;
  } catch (error) {
    console.error("Error eliminando notificación:", error);
    throw error;
  }
};



// --- SISTEMA DE FOLLOWS (SEGUIDORES/SIGUIENDO) ---
export const getFollowCounts = async (userId) => {
  const [followers, following] = await Promise.all([
    supabase.from('follows').select('follower_id', { count: 'exact', head: true }).eq('following_id', userId),
    supabase.from('follows').select('following_id', { count: 'exact', head: true }).eq('follower_id', userId)
  ]);

  if (followers.error) throw followers.error;
  if (following.error) throw following.error;
  return { followers: followers.count ?? 0, following: following.count ?? 0 };
};

export const followUser = async (followerId, followingId) => {
  try {
    const { error } = await supabase
      .from('follows')
      .insert({
        follower_id: followerId,
        following_id: followingId,
        created_at: new Date().toISOString()
      });
    
    if (error?.code === '23505' && await isFollowing(followerId, followingId)) return true;
    if (error) throw error;
    
    // Mantener los contadores anteriores sin bloquear un seguimiento ya guardado.
    await Promise.allSettled([
      supabase.rpc('increment_followers', { user_id: followingId }),
      supabase.rpc('increment_following', { user_id: followerId })
    ]);
    
    return true;
  } catch (error) {
    console.error("Error siguiendo usuario:", error);
    throw error;
  }
};

export const unfollowUser = async (followerId, followingId) => {
  try {
    const { data, error } = await supabase
      .from('follows')
      .delete()
      .eq('follower_id', followerId)
      .eq('following_id', followingId)
      .select('follower_id');
    
    if (error) throw error;
    
    if (data?.length) {
      await Promise.allSettled([
        supabase.rpc('decrement_followers', { user_id: followingId }),
        supabase.rpc('decrement_following', { user_id: followerId })
      ]);
    }
    
    return true;
  } catch (error) {
    console.error("Error dejando de seguir usuario:", error);
    throw error;
  }
};

// Compartir las consultas de los botones Seguir que se montan juntos.
const pendingFollows = new Map();

async function readFollowBatch(followerId, batch) {
  pendingFollows.delete(followerId);
  const ids = [...batch.keys()];
  for (let start = 0; start < ids.length; start += 50) {
    const group = ids.slice(start, start + 50);
    let followed = new Set();
    try {
      const { data, error } = await supabase.from('follows')
        .select('following_id').eq('follower_id', followerId).in('following_id', group);
      if (error) throw error;
      followed = new Set(data.map(row => String(row.following_id)));
    } catch (error) {
      console.error('Error verificando seguimientos:', error);
    }
    for (const id of group) {
      for (const resolve of batch.get(id)) resolve(followed.has(id));
    }
  }
}

export function isFollowing(followerId, followingId) {
  if (!followerId || !followingId) return Promise.resolve(false);
  let batch = pendingFollows.get(followerId);
  if (!batch) {
    batch = new Map();
    pendingFollows.set(followerId, batch);
    queueMicrotask(() => readFollowBatch(followerId, batch));
  }
  const id = String(followingId);
  if (!batch.has(id)) batch.set(id, []);
  return new Promise(resolve => batch.get(id).push(resolve));
}

async function readFollowList(userId, ownerColumn, userColumn, offset, limit, search) {
  const term = search.trim();
  const userRelation = `users!follows_${userColumn}_fkey${term ? '!inner' : ''}(username, avatar)`;
  let query = supabase.from('follows')
    .select(`${userColumn}, ${userRelation}`)
    .eq(ownerColumn, userId)
    .order('created_at', { ascending: false })
    .order(userColumn, { ascending: true });

  if (term) query = query.filter('users.username', 'imatch', literalPattern([term]));
  if (limit != null) query = query.range(offset, offset + limit - 1);
  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

export const getFollowers = (userId, offset = 0, limit, search = '') =>
  readFollowList(userId, 'following_id', 'follower_id', offset, limit, search);

export const getFollowing = (userId, offset = 0, limit, search = '') =>
  readFollowList(userId, 'follower_id', 'following_id', offset, limit, search);

// --- SISTEMA DE LIKES PARA MODS ---
export const toggleLike = async (userId, contentId) => {
  try {
    // Verificar si ya existe el like
    const { data: existingLike } = await supabase
      .from('likes')
      .select('*')
      .eq('user_id', userId)
      .eq('content_id', contentId)
      .maybeSingle();

    if (existingLike) {
      // Si existe, eliminar (unlike)
      // Los triggers manejarán automáticamente los contadores
      const { error } = await supabase
        .from('likes')
        .delete()
        .eq('user_id', userId)
        .eq('content_id', contentId);

      if (error) throw error;
      clearCatalogPages();
      return false; // Unlike
    } else {
      // Si no existe, crear (like)
      // Los triggers manejarán automáticamente los contadores
      const { error } = await supabase
        .from('likes')
        .insert({
          user_id: userId,
          content_id: contentId,
          created_at: new Date().toISOString()
        });

      if (error) throw error;
      
      clearCatalogPages();
      // Crear notificación al creador del contenido
      await createLikeNotificationForContent(userId, contentId);
      
      return true; // Like
    }
  } catch (error) {
    console.error("Error toggling like:", error);
    throw error;
  }
};

// Función auxiliar para crear notificación de like
const createLikeNotificationForContent = async (actorId, contentId) => {
  try {
    // Obtener información del contenido
    const { data: content } = await supabase
      .from('content')
      .select('aporte, titulo, imagen, tipo')
      .eq('id', contentId)
      .single();
    
    if (!content) return;
    
    const contentOwnerId = content.aporte?.uid || content.aporte;
    
    // No notificar al usuario si le da like a su propio contenido
    if (contentOwnerId === actorId) return;
    
    // Crear notificación (solo con actorId)
    await createLikeNotification(
      contentOwnerId,
      contentId,
      content.titulo,
      content.imagen,
      content.tipo,
      actorId
    );
  } catch (error) {
    console.error("Error creando notificación de like:", error);
  }
};

export const getContentLikes = async (contentId) => {
  try {
    const { data, error } = await supabase
      .from('likes')
      .select('*')
      .eq('content_id', contentId);
    
    if (error) throw error;
    return data || [];
  } catch (error) {
    console.error("Error obteniendo likes del contenido:", error);
    return [];
  }
};

export const getUserLikedContent = async (userId) => {
  try {
    const { data, error } = await supabase
      .from('likes')
      .select(`content_id, content(${CARD_COLUMNS})`)
      .eq('user_id', userId);
    
    
    if (error) throw error;
    return data || [];
  } catch (error) {
    console.error("Error obteniendo contenido liked:", error);
    return [];
  }
};

// Las tarjetas montadas en el mismo render comparten una consulta por usuario.
const pendingLikes = new Map();

async function readLikesBatch(userId, batch) {
  pendingLikes.delete(userId);
  const ids = [...batch.keys()];
  for (let start = 0; start < ids.length; start += 50) {
    const group = ids.slice(start, start + 50);
    let liked = new Set();
    try {
      const { data, error } = await supabase.from('likes')
        .select('content_id').eq('user_id', userId).in('content_id', group);
      if (error) throw error;
      liked = new Set(data.map(row => String(row.content_id)));
    } catch (error) {
      console.error('Error verificando likes:', error);
    }
    for (const id of group) {
      for (const resolve of batch.get(id)) resolve(liked.has(id));
    }
  }
}

export function isLikedByUser(userId, contentId) {
  if (!userId || !contentId) return Promise.resolve(false);
  let batch = pendingLikes.get(userId);
  if (!batch) {
    batch = new Map();
    pendingLikes.set(userId, batch);
    queueMicrotask(() => readLikesBatch(userId, batch));
  }
  const id = String(contentId);
  if (!batch.has(id)) batch.set(id, []);
  return new Promise(resolve => batch.get(id).push(resolve));
}

// --- SISTEMA DE COMENTARIOS PARA MODS ---
export const getCommentsByContent = async (contentId) => {
  try {
    const { data, error } = await supabase
      .from('comments')
      .select('*, users(username, avatar), reply_totals:comments(count)')
      .eq('content_id', contentId)
      .is('parent_id', null)
      .order('created_at', { ascending: false });
    
    if (error) throw error;
    
    // Agregar replies_count manualmente
    const commentsWithCount = (data || []).map(({ reply_totals, ...comment }) => ({
      ...comment,
      replies_count: reply_totals?.[0]?.count ?? 0
    }));
    
    return commentsWithCount;
  } catch (error) {
    console.error("Error obteniendo comentarios:", error);
    return [];
  }
};

export const getRepliesByComment = async (commentId) => {
  try {
    const { data, error } = await supabase
      .from('comments')
      .select('*, users(username, avatar)')
      .eq('parent_id', commentId)
      .order('created_at', { ascending: true });
    
    if (error) throw error;
    return data || [];
  } catch (error) {
    console.error("Error obteniendo respuestas:", error);
    return [];
  }
};

export const createComment = async (userId, contentId, text, parentId = null) => {
  try {
    
    const { data, error } = await supabase
      .from('comments')
      .insert({
        user_id: userId,
        content_id: contentId,
        parent_id: parentId,
        text: text
      })
      .select()
      .single();
    
    if (error) {
      throw error;
    }
    
    // Crear notificación de comentario
    await createCommentNotificationForContent(userId, contentId, text, parentId);
    
    return data;
  } catch (error) {
    console.error("Error creando comentario:", error);
    throw error;
  }
};

// Función auxiliar para crear notificación de comentario
const createCommentNotificationForContent = async (actorId, contentId, commentText, parentId = null) => {
  try {
    
    // Obtener información del contenido
    const { data: content } = await supabase
      .from('content')
      .select('aporte, titulo, imagen, tipo')
      .eq('id', contentId)
      .single();
    
    
    if (!content) {
      return;
    }
    
    const contentOwnerId = content.aporte?.uid || content.aporte;
    
    // No notificar al usuario si comenta su propio contenido
    if (contentOwnerId === actorId) {
      return;
    }
    
    // Si es una respuesta, notificar al dueño del comentario original
    if (parentId) {
      const { data: parentComment } = await supabase
        .from('comments')
        .select('user_id')
        .eq('id', parentId)
        .single();
      
      if (parentComment && parentComment.user_id !== actorId) {
        await createCommentNotification(
          parentComment.user_id,
          contentId,
          content.titulo,
          content.imagen,
          content.tipo,
          actorId,
          commentText,
          parentId // Pasar el parentId para respuestas
        );
        
        invalidateNotificationsCache(parentComment.user_id);
      }
    } else {
      // Notificar al dueño del contenido
      await createCommentNotification(
        contentOwnerId,
        contentId,
        content.titulo,
        content.imagen,
        content.tipo,
        actorId,
        commentText,
        null // parentId es null para comentarios directos
      );
      
      // Invalidar cache para que el usuario vea la notificación inmediatamente
      invalidateNotificationsCache(contentOwnerId);
    }
    
  } catch (error) {
    console.error("Error creando notificación de comentario:", error);
  }
};

export const updateComment = async (commentId, text) => {
  try {
    const { data, error } = await supabase
      .from('comments')
      .update({ 
        text: text,
        updated_at: new Date().toISOString()
      })
      .eq('id', commentId)
      .select()
      .single();
    
    if (error) throw error;
    return data;
  } catch (error) {
    console.error("Error actualizando comentario:", error);
    throw error;
  }
};

export const deleteComment = async (commentId) => {
  try {
    const { error } = await supabase
      .from('comments')
      .delete()
      .eq('id', commentId);
    
    if (error) throw error;
    return true;
  } catch (error) {
    console.error("Error eliminando comentario:", error);
    throw error;
  }
};

export const getUserComments = async (userId) => {
  try {
    const { data, error } = await supabase
      .from('comments')
      .select('*, content(titulo, tipo, imagen)')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data || [];
  } catch (error) {
    console.error("Error obteniendo comentarios del usuario:", error);
    return [];
  }
};

export const getCommentCountByContent = async (contentId) => {
  try {
    const { count, error } = await supabase
      .from('comments')
      .select('*', { count: 'exact', head: true })
      .eq('content_id', contentId);
    return error ? 0 : count || 0;
  } catch {
    return 0;
  }
};

// --- SISTEMA DE FORO DE COMUNIDAD ---
export const getForumPosts = async () => {
  try {
    const { data, error } = await supabase
      .from('forum_posts')
      .select('*, users(username, avatar), reply_totals:forum_posts(count), like_totals:forum_likes(count)')
      .is('parent_id', null)
      .order('created_at', { ascending: false });

    if (error) throw error;

    // Agregar replies_count manualmente
    const postsWithCount = (data || []).map(({ reply_totals, like_totals, ...post }) => ({
      ...post,
      replies_count: reply_totals?.[0]?.count ?? 0,
      likes_count: like_totals?.[0]?.count ?? 0
    }));

    return postsWithCount;
  } catch (error) {
    console.error("Error obteniendo posts del foro:", error);
    return [];
  }
};

export const getForumReplies = async (postId) => {
  try {
    const { data, error } = await supabase
      .from('forum_posts')
      .select('*, users(username, avatar), reply_totals:forum_posts(count), like_totals:forum_likes(count)')
      .eq('parent_id', postId)
      .order('created_at', { ascending: true });

    if (error) throw error;
    return (data || []).map(({ reply_totals, like_totals, ...post }) => ({
      ...post,
      replies_count: reply_totals?.[0]?.count ?? 0,
      likes_count: like_totals?.[0]?.count ?? 0
    }));
  } catch (error) {
    console.error("Error obteniendo respuestas del foro:", error);
    return [];
  }
};

export const createForumPost = async (userId, content, parentId = null, imageUrl = null, category = null, pollData = null, title = null) => {
  try {
    const postData = {
      user_id: userId,
      content: content,
      parent_id: parentId
    };

    if (imageUrl) postData.image_url = imageUrl;
    if (category) postData.category = category;
    if (pollData) postData.poll_data = pollData;
    if (title) postData.title = title;

    const { data, error } = await supabase
      .from('forum_posts')
      .insert(postData)
      .select()
      .maybeSingle();

    if (error) {
      console.error("Error Supabase:", error);
      throw error;
    }
    
    if (!data) {
      console.error("No se devolvieron datos después del insert");
      throw new Error("No se pudo crear el post");
    }
    
    return data;
  } catch (error) {
    console.error("Error creando post del foro:", error);
    throw error;
  }
};

export const updateForumPost = async (postId, content, title = null) => {
  try {
    const updateData = {
      content: content,
      updated_at: new Date().toISOString()
    };

    if (title !== null) updateData.title = title;

    const { data, error } = await supabase
      .from('forum_posts')
      .update(updateData)
      .eq('id', postId)
      .select()
      .single();

    if (error) throw error;
    return data;
  } catch (error) {
    console.error("Error actualizando post del foro:", error);
    throw error;
  }
};

export const deleteForumPost = async (postId) => {
  try {
    const { error } = await supabase
      .from('forum_posts')
      .delete()
      .eq('id', postId);

    if (error) throw error;
    return true;
  } catch (error) {
    console.error("Error eliminando post del foro:", error);
    throw error;
  }
};

export const getForumPostById = async (postId) => {
  try {
    const { data, error } = await supabase
      .from('forum_posts')
      .select('*, users(username, avatar)')
      .eq('id', postId)
      .single();

    if (error) throw error;
    return data;
  } catch (error) {
    console.error("Error obteniendo post del foro:", error);
    return null;
  }
};

export const likeForumPost = async (postId, userId) => {
  try {
    // Primero verificar si ya existe el like
    const { data: existingLike } = await supabase
      .from('forum_likes')
      .select('*')
      .eq('post_id', postId)
      .eq('user_id', userId)
      .single();

    if (existingLike) {
      // Si ya existe, eliminar el like
      const { error } = await supabase
        .from('forum_likes')
        .delete()
        .eq('id', existingLike.id);

      if (error) throw error;
      return { liked: false };
    } else {
      // Si no existe, crear el like
      const { error } = await supabase
        .from('forum_likes')
        .insert({
          post_id: postId,
          user_id: userId
        })
        .select()
        .single();

      if (error) throw error;
      return { liked: true };
    }
  } catch (error) {
    console.error("Error en like del foro:", error);
    throw error;
  }
};

export const getForumPostLikes = async (postId) => {
  try {
    const { count, error } = await supabase
      .from('forum_likes')
      .select('*', { count: 'exact', head: true })
      .eq('post_id', postId);
    return error ? 0 : count || 0;
  } catch {
    return 0;
  }
};

// --- MODS RECOMENDADOS ---
export const getRecommendedContent = async (currentId, limit = 5) => {
  try {
    const { data, error } = await supabase
      .from('content')
      .select(CARD_COLUMNS)
      .eq('estado', 'aceptado')
      .eq('visibilidad', 'publico')
      .is('parent_id', null)
      .neq('id', currentId)
      .order('likes_count', { ascending: false, nullsFirst: false })
      .order('id')
      .limit(limit);
    
    if (error) throw error;
    return data || [];
  } catch (error) {
    console.error("Error obteniendo contenido recomendado:", error);
    return [];
  }
};
