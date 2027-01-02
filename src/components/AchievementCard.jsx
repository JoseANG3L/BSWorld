import { BadgeCheck, Check, Coins, Download, Eye, Gamepad2, Heart, Layers3, LibraryBig, Lock, MessageCircle, Trophy, UserPlus, Users } from 'lucide-react';
import { clsx } from 'clsx';
import { Placeholder } from './Placeholder';

const METRIC_ICONS = {
  account: BadgeCheck,
  mods: Gamepad2,
  collections: LibraryBig,
  downloads: Download,
  views: Eye,
  likes: Heart,
  followers: Users,
  following: UserPlus,
  comments: MessageCircle,
  collection_mods: Layers3,
};

const TIER_STYLES = {
  1: 'bg-orange-100 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300',
  2: 'bg-slate-200 text-slate-700 dark:bg-slate-700/60 dark:text-slate-200',
  3: 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
};

const cardClass = 'flex min-h-[164px] flex-col gap-2 rounded-xl border border-gray-300 bg-transparent p-3 dark:border-transparent dark:bg-dark-surface';
const numberFormat = new Intl.NumberFormat('es-ES');

export default function AchievementCard({ achievement, own, onClaim, pending }) {
  const earned = Boolean(achievement.earned_at);
  const claimed = Boolean(achievement.claimed_at);
  const Icon = METRIC_ICONS[achievement.metric] || Trophy;
  const target = Number(achievement.target);
  const progress = earned ? target : Math.min(target, Math.max(0, Number(achievement.progress) || 0));
  const percentage = target > 0 ? progress / target * 100 : 0;

  return (
    <article data-scroll-anchor={`achievement-${achievement.id}`} data-scroll-stable="" className={clsx(cardClass, own && 'min-h-[208px]')}>
      <div className="flex items-center justify-between gap-1">
        <span className={clsx('grid h-10 w-10 shrink-0 place-items-center rounded-xl', earned ? TIER_STYLES[achievement.tier] : 'bg-gray-100 text-gray-400 dark:bg-[#222529] dark:text-gray-500')}>
          <Icon size={22} aria-hidden="true" />
        </span>
        <span className={clsx('flex items-center gap-1 text-[10px] font-semibold', earned ? 'text-green-600 dark:text-green-400' : 'text-gray-400 dark:text-gray-500')}>
          {earned ? <Check size={13} aria-hidden="true" /> : <Lock size={12} aria-hidden="true" />}
          {earned ? 'Desbloqueado' : 'Pendiente'}
        </span>
      </div>
      <div>
        <h3 className="text-sm font-bold leading-tight text-gray-900 dark:text-white">{achievement.title}</h3>
        <p className="mt-1 text-xs leading-relaxed text-gray-500 dark:text-gray-400">{achievement.description}</p>
      </div>
      <div className="mt-auto space-y-1.5">
        <div className="flex items-center justify-between gap-1 text-[11px] font-medium text-gray-500 dark:text-gray-400">
          <span>{numberFormat.format(progress)} / {numberFormat.format(target)}</span>
          {earned && <time dateTime={achievement.earned_at}>{new Date(achievement.earned_at).toLocaleDateString('es-ES')}</time>}
        </div>
        <div role="progressbar" aria-label={achievement.title} aria-valuemin={0} aria-valuemax={target} aria-valuenow={progress}
          className="h-1.5 overflow-hidden rounded-full bg-gray-100 dark:bg-[#222529]">
          <div className={clsx('h-full rounded-full', earned ? 'bg-green-500' : 'bg-primary-500')} style={{ width: `${percentage}%` }} />
        </div>
      </div>
      {own && <div className="mt-1 flex flex-wrap items-center justify-between gap-1 border-t border-gray-100 pt-2 dark:border-white/5">
        <span className="flex items-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-400">
          <Coins size={15} aria-hidden="true" /> +{achievement.reward_points ?? 0} pts
        </span>
        {earned && !claimed ? <button type="button" disabled={Boolean(pending)} onClick={() => onClaim(achievement.id)}
          className="rounded-lg bg-primary-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-primary-700 disabled:opacity-50">
          {pending === achievement.id ? 'Reclamando…' : 'Reclamar'}
        </button> : <span className="flex items-center gap-1 text-[10px] font-semibold text-gray-500 dark:text-gray-400">
          {claimed ? <><Check size={13} aria-hidden="true" /> Reclamados</> : 'Bloqueado'}
        </span>}
      </div>}
    </article>
  );
}

export function AchievementCardSkeleton({ own }) {
  return (
    <div className={clsx(cardClass, own && 'min-h-[208px]')} aria-hidden="true">
      <div className="flex items-center justify-between"><Placeholder className="h-10 w-10 rounded-xl" /><Placeholder className="h-3 w-16 rounded" /></div>
      <Placeholder className="h-4 w-3/4 rounded" />
      <Placeholder className="h-3 w-full rounded" />
      <Placeholder className="h-3 w-2/3 rounded" />
      <div className="mt-auto"><Placeholder className="h-3 w-16 rounded" /><Placeholder className="mt-1.5 h-1.5 w-full rounded-full" /></div>
      {own && <div className="flex items-center justify-between border-t border-gray-100 pt-2 dark:border-white/5"><Placeholder className="h-3 w-12 rounded" /><Placeholder className="h-7 w-16 rounded-lg" /></div>}
    </div>
  );
}
