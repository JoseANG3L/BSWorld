import { Eye, Heart } from 'lucide-react';
import { clsx } from 'clsx';
import { InlinePlaceholder } from './Placeholder';

function formatCount(value) {
  const count = Number(value) || 0;
  if (count >= 1000000) return `${count < 10000000 ? (count / 1000000).toFixed(1) : Math.floor(count / 1000000)}M`;
  if (count >= 1000) return `${count < 10000 ? (count / 1000).toFixed(1) : Math.floor(count / 1000)}K`;
  return String(count);
}

export function CollectionViews({ views }) {
  return <span className="inline-flex items-center gap-1" title="Total de visualizaciones" aria-label={`${views} visualizaciones`}><Eye size={16} aria-hidden="true" />{formatCount(views)}</span>;
}

export function CollectionLikeCount({ likes, liked }) {
  return <span className={clsx('inline-flex items-center gap-1', liked && 'text-rose-600 dark:text-rose-400')} title="Total de Me gusta" aria-label={`${likes} Me gusta`}><Heart size={16} aria-hidden="true" className={liked ? 'fill-current' : 'text-red-400/80 dark:text-red-500/80'} />{formatCount(likes)}</span>;
}

export function CollectionLikeButton({ engagement }) {
  const { liked, likes, saving, toggle, signedIn } = engagement;
  const label = !signedIn ? 'Inicia sesión para dar Me gusta' : liked ? 'Quitar Me gusta' : 'Dar Me gusta';
  return (
    <button type="button" onClick={toggle} disabled={saving} aria-busy={saving} aria-pressed={liked} aria-label={`${label}, ${likes} en total`} title={label}
      className={clsx(
        'group/like absolute top-2 right-2 z-20 flex h-7 w-7 items-center justify-center rounded-full shadow-md backdrop-blur-md transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 active:brightness-90',
        liked ? 'bg-gradient-to-br from-rose-500 via-rose-600 to-pink-600 text-white shadow-lg shadow-rose-950/40' : 'bg-black/45 text-white/90 hover:bg-black/70 hover:text-white',
        saving && 'cursor-wait'
      )}>
      {saving ? <InlinePlaceholder size={16} /> : <Heart size={16} aria-hidden="true" className={clsx('transition-colors duration-200', liked ? 'fill-current' : 'group-hover/like:fill-white/25')} />}
    </button>
  );
}
