import { useCallback, useEffect, useRef, useState } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { removeUncommittedContentImages, uploadContentImage, validateContentImage } from '../services/contentImages';

function removeUploads(paths) {
  if (paths.length) {
    removeUncommittedContentImages(paths).catch(error => console.error('Error al quitar imágenes sin guardar:', error));
  }
}

function releasePreviews(entries) {
  const pendingPaths = [];
  for (const [preview, entry] of entries) {
    URL.revokeObjectURL(preview);
    entry.discarded = true;
    // Después de intentar guardar, la publicación puede haber recibido la URL.
    if (entry.upload && !entry.usedInSave) pendingPaths.push(entry.upload.path);
  }
  removeUploads(pendingPaths);
}

export function useContentImageDraft() {
  const selections = useRef(new Map());
  const [files, setFiles] = useState(() => new Map());
  const [uploadMessage, setUploadMessage] = useState('');

  const clear = useCallback(() => {
    const entries = selections.current;
    if (!entries.size) return;
    releasePreviews(entries);
    entries.clear();
    setFiles(new Map());
  }, []);

  useEffect(() => {
    const entries = selections.current;
    return () => {
      releasePreviews(entries);
      entries.clear();
    };
  }, []);

  const selectFiles = (pickedFiles) => {
    const urls = [];
    const errors = [];
    for (const file of pickedFiles) {
      const error = validateContentImage(file);
      if (error) {
        errors.push(`«${file.name}»: ${error}`);
        continue;
      }
      const preview = URL.createObjectURL(file);
      selections.current.set(preview, { file, id: uuidv4() });
      urls.push(preview);
    }
    if (urls.length) setFiles(new Map(selections.current));
    return { urls, errors };
  };

  const discard = (preview) => {
    const entry = selections.current.get(preview);
    if (!entry) return;
    releasePreviews([[preview, entry]]);
    selections.current.delete(preview);
    setFiles(new Map(selections.current));
  };

  const resolveForSave = async (values, userId) => {
    const localUrls = [...new Set(values.filter(value => /^blob:/i.test(value)))];
    if (!localUrls.length) return values;
    if (!userId) throw new Error('Inicia sesión para subir imágenes.');

    const entries = localUrls.map(url => selections.current.get(url));
    if (entries.some(entry => !entry)) throw new Error('Vuelve a seleccionar las imágenes desde tu dispositivo.');
    try {
      const resolved = new Map();
      for (const [index, entry] of entries.entries()) {
        if (entry.discarded) throw new Error('Vuelve a seleccionar las imágenes desde tu dispositivo.');
        if (!entry.upload || entry.upload.userId !== userId) {
          setUploadMessage('Subiendo imágenes…');
          entry.upload = await uploadContentImage(userId, entry.id, entry.file, {
            isDiscarded: () => entry.discarded,
            onRetry: () => setUploadMessage('Reintentando la subida…'),
          });
          if (entry.discarded) {
            removeUploads([entry.upload.path]);
            throw new Error('Vuelve a seleccionar las imágenes desde tu dispositivo.');
          }
        }
        resolved.set(localUrls[index], entry.upload.url);
      }
      if (entries.some(entry => entry.discarded)) throw new Error('Vuelve a seleccionar las imágenes desde tu dispositivo.');
      for (const entry of entries) entry.usedInSave = true;
      return values.map(url => resolved.get(url) ?? url);
    } finally {
      setUploadMessage('');
    }
  };

  return { files, selectFiles, discard, clear, resolveForSave, uploadMessage };
}
