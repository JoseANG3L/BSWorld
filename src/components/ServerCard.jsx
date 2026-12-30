import { Link, useLocation } from 'react-router-dom';
import { Activity, ChevronRight, Copy, Globe2, Server, ServerOff, Users } from 'lucide-react';
import { clsx } from 'clsx';
import { useToast } from '../hooks/useToast';
import { Placeholder, PlaceholderGroup } from './Placeholder';
import ServerLikeButton from './ServerLikeButton';

const cardClass = 'flex h-[192px] min-w-0 flex-col gap-2 rounded-xl border border-gray-200 bg-white p-3 shadow-sm transition-colors dark:border-white/5 dark:bg-[#1e1e1e]';

const statuses = {
  active: { label: 'Con jugadores', color: 'text-emerald-600 dark:text-emerald-400', dot: 'bg-emerald-500', bar: 'bg-emerald-500' },
  full: { label: 'Lleno', color: 'text-amber-600 dark:text-amber-400', dot: 'bg-amber-500', bar: 'bg-amber-500' },
  empty: { label: 'Vacío', color: 'text-gray-500 dark:text-gray-400', dot: 'bg-gray-400', bar: 'bg-primary-500' }
};

export function ServerStatus({ status }) {
  const config = statuses[status] || statuses.empty;
  return (
    <span className={clsx('inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-semibold', config.color)}>
      <span className={clsx('h-2 w-2 shrink-0 rounded-full', config.dot)} aria-hidden="true" />
      {config.label}
    </span>
  );
}

export function ServerPlayers({ players, capacity, status }) {
  const percentage = capacity ? Math.min(100, (players / capacity) * 100) : 0;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="flex items-center gap-1.5 text-gray-500 dark:text-gray-400">
          <Users size={14} aria-hidden="true" /> Jugadores
        </span>
        <span className="font-semibold tabular-nums text-gray-900 dark:text-white">{players} / {capacity ?? '—'}</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-gray-100 dark:bg-white/10" aria-hidden="true">
        <div className={clsx('h-full rounded-full transition-[width] duration-300', (statuses[status] || statuses.empty).bar)} style={{ width: `${percentage}%` }} />
      </div>
    </div>
  );
}

export function CopyServerValue({ value, label = 'Copiar dirección', className, iconOnly = false }) {
  const { showToast } = useToast();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      showToast('Copiado al portapapeles.', 'success');
    } catch {
      showToast('No se pudo copiar. Selecciona el texto manualmente.', 'error');
    }
  };

  return (
    <button type="button" onClick={copy} title={label} aria-label={label}
      className={clsx('flex h-9 shrink-0 items-center justify-center gap-2 rounded-lg bg-primary-50 text-primary-600 transition-colors hover:bg-primary-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-500 dark:bg-primary-500/15 dark:text-primary-300 dark:hover:bg-primary-500/25', iconOnly ? 'w-9' : 'px-3 text-sm font-semibold', className)}>
      <Copy size={15} aria-hidden="true" />
      {!iconOnly && label}
    </button>
  );
}

export default function ServerCard({ server }) {
  const { pathname, search, hash } = useLocation();
  const detailUrl = `/servidor/${encodeURIComponent(server.id)}`;
  const detailState = { contentList: { pathname, search, hash } };
  const anchor = `server-card-${server.id}`;
  if (server.unavailable) {
    return (
      <article data-scroll-anchor={anchor} data-scroll-stable="" className={cardClass}>
        <div className="flex items-center gap-2 text-gray-500 dark:text-gray-400">
          <ServerOff size={20} aria-hidden="true" />
          <h2 className="text-sm font-bold">Servidor no disponible</h2>
        </div>
        <code className="select-text break-all text-xs text-gray-700 dark:text-gray-200">{server.address}</code>
        <p className="text-xs text-gray-500 dark:text-gray-400">No aparece en la lista pública en este momento.</p>
        <div className="mt-auto flex items-center justify-end gap-2">
          <CopyServerValue value={server.address} iconOnly />
          <ServerLikeButton server={server} />
        </div>
      </article>
    );
  }
  return (
    <article data-scroll-anchor={anchor} data-scroll-stable="" className={clsx(cardClass, 'border-primary-300 dark:border-transparent')}>
      <div className="flex h-[52px] shrink-0 min-w-0 items-center gap-2.5">
        <div aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary-50 text-primary-600 dark:bg-primary-500/15 dark:text-primary-300">
          <Server size={21} strokeWidth={2} />
        </div>
        <div className="min-w-0 flex-1">
          <Link to={detailUrl} state={detailState} data-return-anchor={anchor} className="block text-sm font-bold leading-tight text-gray-900 hover:text-primary-600 dark:text-white dark:hover:text-primary-300">
            <h2 className="line-clamp-2 break-words" title={server.name}>{server.name}</h2>
          </Link>
          <ServerStatus status={server.status} />
        </div>
        <Link to={detailUrl} state={detailState} data-return-anchor={anchor} aria-label={`Detalles de ${server.name}`} className="grid h-8 w-7 shrink-0 place-items-center rounded-md text-gray-400 hover:bg-gray-100 hover:text-primary-600 dark:hover:bg-white/5 dark:hover:text-primary-300">
          <ChevronRight size={17} aria-hidden="true" />
        </Link>
      </div>
      <ServerPlayers players={server.players} capacity={server.capacity} status={server.status} />
      <div className="flex min-w-0 items-center justify-between gap-2 text-xs text-gray-500 dark:text-gray-400">
        <span className="flex min-w-0 items-center gap-1" title={server.language}><Globe2 size={13} className="shrink-0" aria-hidden="true" /><span className="truncate">{server.language}</span></span>
        <span className="flex shrink-0 items-center gap-1" title={server.version ? `BombSquad ${server.version} · Compilación ${server.build}` : 'Compilación de BombSquad'}><Activity size={13} aria-hidden="true" /> {server.version ?? server.build ?? '—'}</span>
      </div>
      <div className="mt-auto flex min-w-0 items-center gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-1.5 rounded-lg bg-gray-50 p-1 dark:bg-[#171717] border border-gray-300 dark:border-transparent">
          <code title={server.address} className="min-w-0 flex-1 select-text truncate pl-1.5 text-[11px] font-medium text-gray-700 dark:text-gray-200">{server.address}</code>
          <CopyServerValue value={server.address} label={`Copiar dirección de ${server.name}`} iconOnly />
        </div>
        <ServerLikeButton server={server} />
      </div>
    </article>
  );
}

export function ServerCardSkeleton() {
  return (
    <PlaceholderGroup className={cardClass} label="Cargando servidor">
      <div className="flex h-[52px] shrink-0 items-center gap-2.5">
        <Placeholder className="h-10 w-10 shrink-0 rounded-xl" />
        <div className="flex min-w-0 flex-1 flex-col gap-2"><Placeholder className="h-4 w-4/5 rounded" /><Placeholder className="h-3 w-2/5 rounded" /></div>
        <Placeholder className="h-4 w-4 rounded" />
      </div>
      <div className="space-y-1.5"><div className="flex justify-between"><Placeholder className="h-3 w-20 rounded" /><Placeholder className="h-3 w-10 rounded" /></div><Placeholder className="h-1.5 w-full rounded-full" /></div>
      <div className="flex justify-between"><Placeholder className="h-3 w-20 rounded" /><Placeholder className="h-3 w-12 rounded" /></div>
      <div className="mt-auto flex h-[46px] items-center gap-2">
        <Placeholder className="h-full flex-1 rounded-lg" /><Placeholder className="h-10 w-12 rounded-xl" />
      </div>
    </PlaceholderGroup>
  );
}
