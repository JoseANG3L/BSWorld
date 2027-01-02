import { Calendar, Eye, Heart } from 'lucide-react';
import { clsx } from 'clsx';
import { formatContentDate } from '../utils/contentDate';
import { InlinePlaceholder, Placeholder } from './Placeholder';

const statsClass = stacked => clsx(
  'col-span-full mt-2 grid grid-cols-3 gap-1.5 text-center text-[13px] leading-4 font-semibold tabular-nums text-gray-700 dark:text-gray-300 sm:gap-3',
  '[&>*]:flex [&>*]:min-w-0 [&>*]:flex-col [&>*]:items-center [&>*]:justify-center [&>*]:gap-1 [&>*]:px-1 [&>*]:py-2 md:[&>*]:flex-row md:[&>*]:gap-1.5',
  stacked
    ? 'md:grid-cols-[1fr_1fr_auto] md:whitespace-nowrap'
    : 'xl:col-span-1 xl:col-start-2 xl:row-start-1 xl:mt-0 xl:grid-cols-[repeat(3,auto)] xl:gap-4 xl:whitespace-nowrap xl:[&>*]:py-0'
);

function formatCount(value) {
  const count = Number(value) || 0;
  if (count >= 1000000) return `${count < 10000000 ? (count / 1000000).toFixed(1) : Math.floor(count / 1000000)}M`;
  if (count >= 1000) return `${count < 10000 ? (count / 1000).toFixed(1) : Math.floor(count / 1000)}K`;
  return String(count);
}

export default function DetailStats({ views = 0, likes = 0, liked, saving, onLike, createdAt, label = 'Estadísticas del contenido', likeLabel = 'Me gusta', stacked = false }) {
  return (
    <div role="group" aria-label={label} className={statsClass(stacked)}>
      <div>
        <span className="inline-flex items-center gap-1 font-medium">
          <Eye size={14} aria-hidden="true" className="text-sky-600 dark:text-sky-400" />
          <span className="md:sr-only">Vistas</span>
        </span>
        <span>{formatCount(views)}</span>
      </div>
      <button type="button" onClick={onLike} disabled={saving} aria-busy={saving} aria-pressed={liked}
        aria-label={`${likeLabel}, ${likes || 0} en total`}
        className="group min-h-11 w-full cursor-pointer rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-500 disabled:cursor-wait [&>*]:pointer-events-none">
        <span className="inline-flex items-center gap-1 font-medium">
          {saving ? <InlinePlaceholder size={14} /> : <Heart size={14} aria-hidden="true" className={clsx(
            'origin-center text-rose-600 motion-safe:transition-[fill,transform] motion-safe:duration-150 motion-safe:group-hover:scale-110 motion-safe:group-active:scale-95 dark:text-rose-400',
            liked ? 'fill-current' : 'fill-transparent group-hover:fill-rose-500/15'
          )} />}
          <span className="md:sr-only">Me gusta</span>
        </span>
        <span>{formatCount(likes)}</span>
      </button>
      <div>
        <span className="inline-flex items-center gap-1 font-medium">
          <Calendar size={14} aria-hidden="true" className="text-violet-600 dark:text-violet-400" />
          <span className="md:sr-only">Fecha</span>
        </span>
        <time dateTime={createdAt}>{formatContentDate(createdAt)}</time>
      </div>
    </div>
  );
}

export function DetailStatsSkeleton({ stacked = false }) {
  return (
    <div className={statsClass(stacked)} aria-hidden="true">
      <div className="min-h-11"><Placeholder className="h-3.5 w-12 rounded md:w-3.5" /><Placeholder className="h-3 w-8 rounded" /></div>
      <div className="min-h-11"><Placeholder className="h-3.5 w-16 rounded md:w-3.5" /><Placeholder className="h-3 w-8 rounded" /></div>
      <div className="min-h-11"><Placeholder className="h-3.5 w-12 rounded md:w-3.5" /><Placeholder className="h-3 w-20 max-w-full rounded" /></div>
    </div>
  );
}
