import { IMGBB_MEDIUM_WIDTH, imgbbImages } from '../config/imgbbImages.js';

/** Versiones WebP y miniaturas nativas de ImgBB como respaldo. */

const PROXY = 'https://wsrv.nl';

// Las portadas antiguas también pueden apuntar al dominio de cookies de YouTube.
export const thumbnailImageSrc = (url) => url?.replace(
  /^https?:\/\/img\.youtube\.com\/(?=vi(?:_webp)?\/)/i, 'https://i.ytimg.com/'
);

const getYouTubeThumbnailUrl = (url) => {
  try {
    const normalized = thumbnailImageSrc(url);
    const parsedUrl = new URL(normalized);
    if (!/(^|\.)ytimg\.com$/i.test(parsedUrl.hostname)) return null;

    const animatedThumbnailMatch = parsedUrl.pathname.match(/^\/an_webp\/([a-zA-Z0-9_-]+)\//);
    if (animatedThumbnailMatch) {
      return `https://i.ytimg.com/vi/${animatedThumbnailMatch[1]}/mqdefault.jpg`;
    }

    return normalized;
  } catch {
    return null;
  }
};

/** ¿Es una URL remota que vale la pena proxear? */
export const isProxeable = (url) => {
  if (!url || typeof url !== 'string') return false;
  if (url.startsWith('/') || url.startsWith('data:') || url.startsWith('blob:')) return false;
  if (/\.svg(\?|#|$)/i.test(url)) return false; // los SVG ya pesan poco
  if (getYouTubeThumbnailUrl(url)) return false;
  return /^https?:\/\//i.test(url);
};

const getProxyUrl = (url, width) => {
  const isHttps = /^https:/i.test(url);
  const host = url.replace(/^https?:\/\//i, '');
  const src = isHttps ? `ssl:${host}` : host;
  return `${PROXY}/?url=${encodeURIComponent(src)}&w=${width}&q=70&output=webp&we&il`;
};

const getImgBBSource = (url) => {
  const match = url.match(/^(https?:\/\/i\.ibb\.co\/)([a-z\d]+)(\/.+)$/i);
  const image = match && imgbbImages.get(match[2]);
  if (!image) return null;

  return {
    image,
    id: match[2],
    versionUrl: (id) => `https://i.ibb.co/${id}${match[3]}`,
  };
};

const getCandidate = (url, width, source) => {
  if (source) {
    const { image, id, versionUrl } = source;
    if (id === image.thumbnail) return { src: url };
    const maxWidth = id === image.medium ? IMGBB_MEDIUM_WIDTH : image.originalWidth;
    const targetWidth = Math.min(width, maxWidth);
    // El proxy acepta los originales de ImgBB. El WebP reduce el peso de la
    // descarga y el ancho se limita al de la versión suministrada.
    return { src: getProxyUrl(versionUrl(image.original), targetWidth), width: targetWidth };
  }

  return { src: getProxyUrl(url, width), width };
};

export const thumbUrl = (url, width = 640) => {
  const youtubeThumbnailUrl = getYouTubeThumbnailUrl(url);
  if (youtubeThumbnailUrl) return youtubeThumbnailUrl;
  if (!isProxeable(url)) return url;

  return getCandidate(url, width, getImgBBSource(url)).src;
};

export const thumbSrcSet = (url, widths) => {
  if (!isProxeable(url)) return undefined;

  const source = getImgBBSource(url);
  const candidates = new Map();
  for (const width of widths) {
    const candidate = getCandidate(url, width, source);
    if (candidate.width) candidates.set(candidate.src, candidate.width);
  }

  // Una versión puede cubrir varios anchos solicitados. El descriptor debe
  // corresponder al ancho real de la imagen y aparecer una sola vez.
  return [...candidates]
    .sort((a, b) => a[1] - b[1])
    .map(([src, width]) => `${src} ${width}w`)
    .join(', ') || undefined;
};

export const imageSources = (url, width = 640) => {
  if (typeof url !== 'string' || !url) return ['/default.jpg'];
  const sources = [thumbUrl(url, width)];
  const source = isProxeable(url) ? getImgBBSource(url) : null;
  if (source && source.id !== source.image.thumbnail) {
    if (width <= 80) sources.push(source.versionUrl(source.image.thumbnail));
    sources.push(source.versionUrl(source.image.medium));
  }
  sources.push(thumbnailImageSrc(url), '/default.jpg');
  return [...new Set(sources.filter(Boolean))];
};

export const fallbackToOriginalImage = (event, url, width = 640) => {
  const image = event.currentTarget;
  const current = image.getAttribute('src');
  if (current === '/default.jpg') return;

  const sources = imageSources(url, width);
  image.src = sources[sources.indexOf(current) + 1] || '/default.jpg';
};
