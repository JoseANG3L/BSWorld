import { BadgeCheck, Check, Download, Eye, Gamepad2, Heart, Layers3, LibraryBig, Lock, MessageCircle, Trophy, UserPlus, Users } from 'lucide-react';
import { clsx } from 'clsx';
import { Placeholder, PlaceholderGroup } from './Placeholder';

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

const gridClass = 'grid grid-cols-1 gap-2 min-[360px]:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 md:gap-3';
const cardClass = 'flex min-h-[164px] flex-col gap-2 rounded-xl border border-gray-200 bg-white p-3 dark:border-transparent dark:bg-dark-surface';
const numberFormat = new Intl.NumberFormat('es-ES');

function AchievementCard({ achievement }) {
  const earned = Boolean(achievement.earned_at);
  const Icon = METRIC_ICONS[achievement.metric] || Trophy;
  const target = Number(achievement.target);
  const progress = earned ? target : Math.min(target, Math.max(0, Number(achievement.progress) || 0));
  const percentage = target > 0 ? progress / target * 100 : 0;

  return (
    <article data-scroll-anchor={`achievement-${achievement.id}`} data-scroll-stable="" className={cardClass}>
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
    </article>
  );
}

function AchievementSkeletons() {
  return <PlaceholderGroup className={gridClass} label="Cargando logros">
    {Array.from({ length: 6 }, (_, index) => (
      <div key={index} className={cardClass}>
        <div className="flex items-center justify-between"><Placeholder className="h-10 w-10 rounded-xl" /><Placeholder className="h-3 w-16 rounded" /></div>
        <Placeholder className="h-4 w-3/4 rounded" />
        <Placeholder className="h-3 w-full rounded" />
        <Placeholder className="h-3 w-2/3 rounded" />
        <div className="mt-auto"><Placeholder className="h-3 w-16 rounded" /><Placeholder className="mt-1.5 h-1.5 w-full rounded-full" /></div>
      </div>
    ))}
  </PlaceholderGroup>;
}

export default function ProfileAchievements({ profileId, own, achievements }) {
  const { items, loading, error, retry } = achievements;
  const unlocked = items.filter(item => item.earned_at);
  const locked = items.filter(item => !item.earned_at);

  if (!profileId) return <div className="flex min-h-52 flex-col items-center justify-center gap-2 text-center text-sm text-gray-500 dark:text-gray-400">
    <Trophy size={40} className="text-gray-300 dark:text-gray-600" aria-hidden="true" />
    <p>Los logros están disponibles para usuarios registrados de BSWorld.</p>
  </div>;

  if (loading) return <AchievementSkeletons />;

  return (
    <div className="space-y-4 pb-4">
      {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/40 dark:bg-red-950/20 dark:text-red-300">
        <span>No se pudieron actualizar los logros.</span>
        <button type="button" onClick={retry} className="font-semibold underline">Reintentar</button>
      </div>}
      {items.length > 0 && <div className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white p-3 dark:border-transparent dark:bg-dark-surface">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary-100 text-primary-600 dark:bg-primary-500/15 dark:text-primary-400"><Trophy size={23} aria-hidden="true" /></span>
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-sm font-semibold text-gray-900 dark:text-white">
            <span>Logros desbloqueados</span><span>{unlocked.length} / {items.length}</span>
          </div>
          <div role="progressbar" aria-label="Logros desbloqueados" aria-valuemin={0} aria-valuemax={items.length} aria-valuenow={unlocked.length} className="h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-[#222529]">
            <div className="h-full rounded-full bg-primary-500" style={{ width: `${unlocked.length / items.length * 100}%` }} />
          </div>
        </div>
      </div>}
      {unlocked.length > 0 && <section className="space-y-2">
        <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-200">Desbloqueados ({unlocked.length})</h2>
        <div className={gridClass}>{unlocked.map(item => <AchievementCard key={item.id} achievement={item} />)}</div>
      </section>}
      {own && locked.length > 0 && <section className="space-y-2">
        <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-200">Por desbloquear ({locked.length})</h2>
        <div className={gridClass}>{locked.map(item => <AchievementCard key={item.id} achievement={item} />)}</div>
      </section>}
      {!error && !unlocked.length && (!own || !locked.length) && <div className="flex min-h-52 flex-col items-center justify-center gap-2 text-center text-gray-500 dark:text-gray-400">
        <Trophy size={40} className="text-gray-300 dark:text-gray-600" aria-hidden="true" />
        <p className="text-sm font-semibold">Aún no hay logros desbloqueados</p>
      </div>}
    </div>
  );
}
