import { useState } from 'react';
import { ImageOff } from 'lucide-react';
import { getTypeFilterProps } from '../config/filterIcons';
import RichText from './RichText';

export function ForumImage({ src, draft, thumbnail, preview, fallback = null }) {
  const [failedImage, setFailedImage] = useState(null);
  if (src === failedImage || !(/^https:\/\//i.test(src) || (draft && /^blob:/.test(src)))) return fallback;

  return (
    <img src={src} onError={() => setFailedImage(src)} alt={thumbnail ? '' : 'Imagen de la publicación'}
      loading={preview || thumbnail ? 'lazy' : 'eager'} decoding="async" referrerPolicy="no-referrer"
      className={thumbnail ? 'h-20 w-20 shrink-0 rounded-xl object-cover' : preview
        ? 'aspect-[auto_16/9] max-h-[min(72dvh,34rem)] min-h-24 w-full rounded-2xl bg-gray-100 object-contain dark:bg-white/10'
        : 'w-full rounded-2xl object-contain ' + (draft ? 'max-h-60' : 'max-h-[70dvh]')} />
  );
}

export default function ForumTopicContent({ post, draft = false }) {
  const { title, category, content, image_url: image } = post;
  const Heading = draft ? 'h3' : 'h1';
  const { icon: Icon } = getTypeFilterProps(category);
  return (
    <div className="min-w-0 space-y-3 [overflow-wrap:anywhere]">
      {(title || draft) && (
        <Heading className={'font-bold leading-tight tracking-tight ' + (draft ? 'text-xl' : 'text-[1.4rem] sm:text-[1.65rem] xl:text-3xl')}>
          {title || 'Sin título'}
        </Heading>
      )}
      {category && !post.parent_id && (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-50 px-2.5 py-1 text-xs font-semibold text-primary-700 dark:bg-primary-500/15 dark:text-primary-300">
          <Icon size={14} aria-hidden="true" />{category}
        </span>
      )}
      {image && <ForumImage src={image} draft={draft} fallback={draft && (
        <p role="alert" className="flex items-center gap-2 text-sm text-amber-700 dark:text-amber-400">
          <ImageOff size={16} className="shrink-0" /> No se pudo cargar la imagen. Revisa el enlace en Redactar.
        </p>
      )} />}
      <div className={'whitespace-pre-wrap leading-relaxed text-gray-800 dark:text-gray-200 ' + (draft ? 'text-sm' : 'text-[15px] sm:text-base')}>
        {content ? <RichText text={content} /> : 'El mensaje aparecerá aquí.'}
      </div>
    </div>
  );
}
