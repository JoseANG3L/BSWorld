import { supabase } from './supabaseClient';

const BUCKET = 'content-images';
const MAX_BYTES = 6 * 1024 * 1024;
const RETRY_DELAYS_MS = [500, 1000, 2000];
const EXISTING_OBJECT_CODES = new Set(['ResourceAlreadyExists', 'KeyAlreadyExists', 'Duplicate', 'already_exists']);
const TEMPORARY_STORAGE_CODES = new Set(['InternalError', 'DatabaseError', 'DatabaseTimeout', 'SlowDown', 'LockTimeout', 'ResourceLocked']);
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

function storageStatus(error) {
  const status = Number(error.status);
  // Storage también puede devolver el estado real en el cuerpo de un HTTP 400.
  return !status || status === 400 ? Number(error.statusCode) || status : status;
}

function isExistingObject(error) {
  return EXISTING_OBJECT_CODES.has(error.statusCode) ||
    ([400, 409].includes(storageStatus(error)) && /\balready exists\b|\bduplicate\b/i.test(error.message));
}

function isNetworkFailure(error) {
  const cause = error.originalError ?? error;
  return ['AbortError', 'NetworkError', 'TimeoutError'].includes(cause.name) ||
    /fetch|network|load failed|connection|timeout|timed out/i.test(cause.message);
}

function canRetryUpload(error) {
  const status = storageStatus(error);
  if ([408, 423, 429].includes(status) || (status >= 500 && status < 600)) return true;
  if (TEMPORARY_STORAGE_CODES.has(error.statusCode)) return true;
  // Un corte puede dejar una respuesta vacía o incompleta después de guardar el objeto.
  return !status && (isNetworkFailure(error) || error.originalError?.name === 'SyntaxError');
}

function uploadError(file, error, retried) {
  const status = storageStatus(error);
  let reason = 'Inténtalo de nuevo.';
  if (status === 401 || status === 403 || /row.level security/i.test(error.message)) {
    reason = 'Comprueba que tu sesión siga activa y vuelve a intentarlo.';
  } else if (status === 404 || error.statusCode === 'NoSuchBucket' || /bucket not found/i.test(error.message)) {
    reason = 'El almacenamiento de imágenes todavía no está habilitado.';
  } else if (status === 413) {
    reason = 'La imagen supera el tamaño permitido.';
  } else if (status === 415 || error.statusCode === 'InvalidMimeType') {
    reason = 'El formato de la imagen no es compatible.';
  } else if (isNetworkFailure(error)) {
    reason = 'Comprueba tu conexión y vuelve a guardar.';
  } else if (retried) {
    reason = 'La subida sigue fallando después de varios intentos. Vuelve a guardar para continuar.';
  }
  return new Error(`No se pudo subir «${file.name}». ${reason}`, { cause: error });
}

export async function uploadContentImage(userId, id, file, { onRetry, isDiscarded = () => false } = {}) {
  const path = `${userId}/${id}.${IMAGE_EXTENSIONS[file.type]}`;
  const bucket = supabase.storage.from(BUCKET);
  const options = {
    contentType: file.type,
    cacheControl: '31536000',
    upsert: false,
  };
  for (let attempt = 0; ; attempt++) {
    let error;
    try {
      ({ error } = await bucket.upload(path, file, options));
    } catch (cause) {
      error = cause;
    }

    // La ruta pertenece a esta selección. Un duplicado confirma que un intento anterior llegó a Storage.
    if (!error || isExistingObject(error)) {
      return { path, url: bucket.getPublicUrl(path).data.publicUrl, userId };
    }

    const delay = RETRY_DELAYS_MS[attempt];
    if (!delay || !canRetryUpload(error) || isDiscarded()) throw uploadError(file, error, attempt > 0);

    onRetry?.();
    await new Promise(resolve => setTimeout(resolve, delay + Math.random() * delay * 0.25));
    if (isDiscarded()) throw uploadError(file, error, true);
  }
}

export async function removeUncommittedContentImages(paths) {
  const { error } = await supabase.storage.from(BUCKET).remove(paths);
  if (error) throw error;
}
