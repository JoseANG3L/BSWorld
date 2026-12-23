import React, { useState } from 'react';
import { ChevronDown, Trash2, Image as ImageIcon, PlayCircle } from 'lucide-react';
import clsx from 'clsx';
import PlaceholderImage from './PlaceholderImage';
import { fallbackToOriginalImage, thumbnailImageSrc, thumbUrl } from '../utils/image';

function moveToPosition(items, from, to) {
  const reordered = [...items];
  const [item] = reordered.splice(from, 1);
  reordered.splice(to, 0, item);
  return reordered;
}

const getYoutubeId = (url) => {
  if (!url) return null;
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
  const match = url.match(regExp);
  return match && match[2].length === 11 ? match[2] : null;
};

const detectMediaType = (url) => {
  if (!url || !url.trim()) return 'empty';
  if (/^(https?:\/\/)?(www\.)?(youtube\.com|youtu\.be)\/.+/.test(url)) return 'youtube';

  const videoExtensions = ['.mp4', '.webm', '.ogg', '.mov', '.avi', '.mkv', '.m4v', '.wmv', '.flv'];
  return videoExtensions.some(ext => url.toLowerCase().endsWith(ext)) ? 'video' : 'image';
};

export const GallerySummary = ({ urls, cover = false }) => (
  <ul className={clsx('grid min-w-0 gap-3', !cover && 'lg:grid-cols-2')}>
    {urls.map((url, index) => {
      const type = detectMediaType(url);
      const youtubeId = type === 'youtube' ? getYoutubeId(url) : null;
      const preview = type === 'image' ? url : youtubeId ? `https://i.ytimg.com/vi/${youtubeId}/mqdefault.jpg` : null;
      const width = cover ? 640 : 320;
      const caption = cover ? 'Imagen de portada' : `Elemento ${index + 1} de la galería`;

      return (
        <li key={`${index}-${url}`} className={clsx('flex min-w-0 items-start gap-3', cover && 'flex-col sm:flex-row')}>
          <div className={clsx('relative flex aspect-video shrink-0 items-center justify-center overflow-hidden rounded-lg bg-gray-100 dark:bg-[#252629]', cover ? 'w-full max-w-xs sm:w-64' : 'w-24 sm:w-28')}>
            {preview ? (
              <PlaceholderImage
                src={thumbUrl(preview, width)}
                alt={caption}
                className="h-full w-full object-cover"
                loading="lazy"
                decoding="async"
                onError={event => fallbackToOriginalImage(event, preview, width)}
              />
            ) : (
              <span className="flex flex-col items-center gap-1 text-xs text-gray-500 dark:text-gray-400">
                {type === 'empty' ? <ImageIcon size={18} /> : <PlayCircle size={20} />}
                {type === 'empty' ? 'Sin imagen' : type === 'youtube' ? 'YouTube' : 'Video'}
              </span>
            )}
            {youtubeId && <PlayCircle size={22} className="pointer-events-none absolute text-white drop-shadow-md" />}
          </div>
          <div className="min-w-0 flex-1 space-y-0.5">
            {!cover && <p className="text-xs font-semibold text-gray-800 dark:text-gray-200">{caption}</p>}
            <p className="select-text text-xs leading-relaxed text-gray-600 [overflow-wrap:anywhere] dark:text-gray-400">{url}</p>
          </div>
        </li>
      );
    })}
  </ul>
);

export const CoverImageInput = ({
  mainImage = '',
  onMainImageChange,
  mainImageError = false
}) => {
  return (
    <div className="space-y-2">
      <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
        Imagen de Portada *
      </label>

      <div className="w-full max-w-xl mx-auto aspect-video rounded-2xl overflow-hidden border border-gray-200 dark:border-transparent bg-gray-100 dark:bg-[#1D1F23] relative shadow-sm flex items-center justify-center">
        {mainImage && mainImage.trim() ? (
          <PlaceholderImage
            key={`main-cover-${mainImage}`}
            src={thumbnailImageSrc(mainImage)}
            alt="Portada"
            className="w-full h-full object-cover"
            loading="lazy"
            onError={(e) => {
              e.target.style.opacity = '0';
            }}
          />
        ) : (
          <div className="flex flex-col items-center justify-center text-gray-400 text-xs font-medium gap-1.5">
            <ImageIcon size={24} className="opacity-40" />
            <span>URL de portada vacía</span>
          </div>
        )}
      </div>

      <input
        type="url"
        name="imagen"
        aria-label="URL de la imagen de portada"
        aria-invalid={Boolean(mainImageError)}
        value={mainImage}
        onChange={(e) => onMainImageChange && onMainImageChange(e)}
        placeholder="https://i.imgur.com/tu-imagen.png"
        className={clsx(
          "w-full px-4 py-2.5 text-sm bg-white dark:bg-[#222529] border rounded-xl outline-none dark:text-white transition-colors",
          mainImageError ? "border-red-500" : "border-gray-300 dark:border-transparent"
        )}
      />
    </div>
  );
};

export const SecondaryGalleryInput = ({
  gallery = [],
  onChange,
  placeholder = 'URL de imagen, video o YouTube...'
}) => {
  // Las claves siguen a cada elemento aunque su URL cambie, esté vacía o se repita.
  const [itemKeys, setItemKeys] = useState([]);
  const nextKey = itemKeys.reduce((next, key) => Math.max(next, key + 1), 0);
  const keys = gallery.map((_, index) => itemKeys[index] ?? nextKey + index);

  const isValidUrl = (url) => {
    if (!url) return true;
    try {
      const urlObj = new URL(url);
      return urlObj.protocol === 'http:' || urlObj.protocol === 'https:';
    } catch {
      return false;
    }
  };

  const handleAddImage = () => {
    onChange([...gallery, '']);
  };

  const handleImageChange = (index, value) => {
    const newGallery = [...gallery];
    newGallery[index] = value;
    onChange(newGallery);
  };

  const handleRemoveImage = (index) => {
    setItemKeys(keys.filter((_, i) => i !== index));
    onChange(gallery.filter((_, i) => i !== index));
  };

  const moveItem = (from, to) => {
    if (from === to) return;
    setItemKeys(moveToPosition(keys, from, to));
    onChange(moveToPosition(gallery, from, to));
  };

  return (
    <div className="secondary-gallery-input space-y-3">
      <div className="flex justify-between items-center">
        <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
          Galería Secundaria
        </label>
        <button
          type="button"
          onClick={handleAddImage}
          className="text-xs font-bold text-primary-600 dark:text-primary-400 hover:underline"
        >
          + Agregar
        </button>
      </div>

      <div className="divide-y divide-gray-300 dark:divide-gray-700">
        {gallery.map((url, index) => {
          const mediaType = detectMediaType(url);
          const invalid = !!url.trim() && !isValidUrl(url);
          const position = index + 1;

          return (
            <div key={keys[index]} role="group" aria-label={`Elemento ${position} de la galería`}
              className="flex min-w-0 items-center gap-2 bg-transparent px-2 py-3">
              <div className="relative flex aspect-video w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-gray-100 dark:bg-gray-800 sm:w-32">
                {mediaType === 'empty' && <span className="text-xs text-gray-400">URL vacía</span>}
                {mediaType === 'image' && (
                  <PlaceholderImage key={url} src={thumbnailImageSrc(url)} alt={`Galería ${position}`} loading="lazy"
                    className="h-full w-full object-cover" onError={(e) => { e.currentTarget.style.opacity = '0'; }} />
                )}
                {(mediaType === 'youtube' || mediaType === 'video') && (
                  <span className={clsx("flex h-full w-full items-center justify-center text-xs font-bold", mediaType === 'youtube'
                    ? "bg-red-100 text-red-600 dark:bg-red-900/20 dark:text-red-400"
                    : "bg-blue-100 text-blue-600 dark:bg-blue-900/20 dark:text-blue-400")}>
                    {mediaType === 'youtube' ? 'YouTube' : 'Video'}
                  </span>
                )}
              </div>

              <div className="min-w-0 flex-1 space-y-1">
                <input
                  type="url"
                  value={url}
                  aria-label={`URL del elemento ${position} de la galería`}
                  aria-invalid={invalid}
                  onChange={(e) => handleImageChange(index, e.target.value)}
                  placeholder={placeholder}
                  className="w-full min-w-0 bg-white px-3 py-2 text-xs dark:bg-[#222529] dark:text-white"
                />
                <div className="flex items-center justify-between gap-1">
                  <div className="relative min-w-0">
                    <select
                      aria-label={`Posición del elemento ${position}`}
                      value={index}
                      disabled={gallery.length < 2}
                      onChange={(event) => moveItem(index, Number(event.target.value))}
                      className="h-9 max-w-full cursor-pointer appearance-none bg-transparent pl-2 pr-6 text-xs font-medium text-gray-600 hover:bg-gray-100 disabled:cursor-default dark:bg-[#222529] dark:text-gray-300 dark:hover:bg-white/5 dark:[color-scheme:dark]"
                    >
                      {gallery.map((_, i) => <option key={i} value={i}>Posición {i + 1}</option>)}
                    </select>
                    <ChevronDown size={13} aria-hidden="true" className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-gray-400" />
                  </div>
                  <button type="button" onClick={() => handleRemoveImage(index)}
                    aria-label={`Eliminar elemento ${position} de la galería`}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-red-500 transition-colors hover:bg-red-50 dark:hover:bg-red-900/20">
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
