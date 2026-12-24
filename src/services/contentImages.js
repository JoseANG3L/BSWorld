import { supabase } from './supabaseClient';

const BUCKET = 'content-images';
const MAX_BYTES = 6 * 1024 * 1024;
const IMAGE_EXTENSIONS = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
};

export const CONTENT_IMAGE_ACCEPT = Object.keys(IMAGE_EXTENSIONS).join(',');

export function validateContentImage(file) {
  if (!Object.hasOwn(IMAGE_EXTENSIONS, file.type)) return 'Usa una imagen JPG, PNG, WebP, GIF o AVIF.';
  if (!file.size) return 'La imagen está vacía.';
  if (file.size > MAX_BYTES) return 'La imagen supera el límite de 6 MB.';
  return '';
}

export function isContentImageLink(value) {
  try {
    const { protocol } = new URL(value);
    return protocol === 'http:' || protocol === 'https:';
  } catch {
    return false;
  }
}

export async function uploadContentImage(userId, id, file) {
  const path = `${userId}/${id}.${IMAGE_EXTENSIONS[file.type]}`;
  const bucket = supabase.storage.from(BUCKET);
  const { error } = await bucket.upload(path, file, {
    contentType: file.type,
    cacheControl: '31536000',
    upsert: false,
  });
  // Un reintento reutiliza la ruta única de esta selección si la primera subida llegó al servidor.
  const alreadyUploaded = error?.statusCode === 'ResourceAlreadyExists' ||
    (Number(error?.status) === 409 && /exists|duplicate/i.test(error.message));
  if (error && !alreadyUploaded) {
    const status = Number(error.status);
    let reason = 'Inténtalo de nuevo.';
    if (status === 401 || status === 403 || /row.level security/i.test(error.message)) {
      reason = 'Comprueba que tu sesión siga activa y vuelve a intentarlo.';
    } else if (status === 404 || error.statusCode === 'NoSuchBucket' || /bucket not found/i.test(error.message)) {
      reason = 'El almacenamiento de imágenes todavía no está habilitado.';
    } else if (status === 413) {
      reason = 'La imagen supera el tamaño permitido.';
    } else if (/fetch|network|connection|timeout/i.test(error.message)) {
      reason = 'Comprueba tu conexión y vuelve a intentarlo.';
    }
    throw new Error(`No se pudo subir «${file.name}». ${reason}`, { cause: error });
  }

  return { path, url: bucket.getPublicUrl(path).data.publicUrl, userId };
}

export async function removeUncommittedContentImages(paths) {
  const { error } = await supabase.storage.from(BUCKET).remove(paths);
  if (error) throw error;
}
