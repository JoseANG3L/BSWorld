import { useEffect, useRef, useState } from 'react';
import { useGridPlaceholderCount } from '../hooks/useCatalogPageSize';
import { Link } from 'react-router-dom';
import { Coins, ShoppingBag, Trophy } from 'lucide-react';
import AchievementCard, { AchievementCardSkeleton } from './AchievementCard';
import { Placeholder, PlaceholderGroup } from './Placeholder';
import { useToast } from '../hooks/useToast';
import { claimAchievementPoints, getRewardBalance } from '../services/rewards';
import { watchPointUpdates } from '../services/watchPointUpdates';

const gridClass = 'grid grid-cols-1 gap-2 min-[360px]:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 md:gap-3';
const numberFormat = new Intl.NumberFormat('es-ES');

function AchievementSkeletons({ own }) {
  const count = useGridPlaceholderCount('achievements');
  return <PlaceholderGroup className={gridClass} label="Cargando logros">
    {Array.from({ length: count }, (_, index) => <AchievementCardSkeleton key={index} own={own} />)}
  </PlaceholderGroup>;
}

export default function ProfileAchievements({ profileId, own, achievements }) {
  const { items, loading, error, retry, markClaimed } = achievements;
  const { showToast } = useToast();
  const [wallet, setWallet] = useState(null);
  const [walletError, setWalletError] = useState(false);
  const [walletRetry, setWalletRetry] = useState(0);
  const [pending, setPending] = useState(null);
  const walletVersion = useRef(0);
  const unlocked = items.filter(item => item.earned_at);
  const locked = items.filter(item => !item.earned_at);

  useEffect(() => {
    if (!own || !profileId) return;
    return watchPointUpdates(async signal => {
      const version = walletVersion.current;
      try {
        const balance = await getRewardBalance(signal);
        if (!signal.aborted && version === walletVersion.current) {
          setWallet(balance);
          setWalletError(false);
        }
      } catch {
        if (!signal.aborted && version === walletVersion.current) setWalletError(true);
      }
    });
  }, [own, profileId, walletRetry]);

  const claim = async id => {
    if (pending) return;
    setPending(id);
    try {
      const result = await claimAchievementPoints(id);
      walletVersion.current++;
      setWallet(result.balance);
      setWalletError(false);
      markClaimed(id, result.claimed_at);
      showToast(result.points_awarded ? `¡Has conseguido ${numberFormat.format(result.points_awarded)} puntos!` : 'Ya habías reclamado estos puntos', result.points_awarded ? 'achievement' : 'info');
    } catch (error) {
      showToast(error.message || 'No se pudieron reclamar los puntos.', 'error');
    } finally {
      setPending(null);
    }
  };

  if (!profileId) return <div className="flex min-h-52 flex-col items-center justify-center gap-2 text-center text-sm text-gray-500 dark:text-gray-400">
    <Trophy size={40} className="text-gray-300 dark:text-gray-600" aria-hidden="true" />
    <p>Los logros están disponibles para usuarios registrados de BSWorld.</p>
  </div>;

  return (
    <div className="space-y-4 pb-4">
      {(own || loading || items.length > 0) && (
        <div className="flex flex-col gap-4 lg:flex-row-reverse">
          {own && <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 dark:border-transparent dark:bg-amber-500/10 lg:flex-1">
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-amber-200 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300"><Coins size={23} aria-hidden="true" /></span>
              <div>
                <h2 className="text-xs font-semibold text-amber-800 dark:text-amber-300">Puntos disponibles</h2>
                {walletError && wallet === null ? <button type="button" className="text-xs font-semibold text-amber-700 underline dark:text-amber-300" onClick={() => setWalletRetry(value => value + 1)}>Reintentar</button>
                  : wallet === null ? <PlaceholderGroup label="Cargando puntos" className="h-6"><Placeholder className="h-5 w-16 rounded" /></PlaceholderGroup>
                    : <p className="text-xl font-bold tabular-nums text-amber-900 dark:text-amber-100" aria-live="polite">{numberFormat.format(wallet)}</p>}
              </div>
            </div>
            <Link to="/tienda" className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary-600 px-3 text-sm font-semibold text-white hover:bg-primary-700"><ShoppingBag size={16} /> Tienda</Link>
          </div>}
          {loading ? (
            <PlaceholderGroup label="Cargando progreso" className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white p-3 dark:border-transparent dark:bg-dark-surface lg:flex-1">
              <Placeholder className="h-11 w-11 shrink-0 rounded-xl" />
              <div className="flex flex-1 flex-col gap-2">
                <Placeholder className="h-4 w-1/2 rounded" />
                <Placeholder className="h-2 w-full rounded-full" />
              </div>
            </PlaceholderGroup>
          ) : items.length > 0 && <div className="flex min-w-0 items-center gap-3 rounded-xl border border-gray-200 bg-white p-3 dark:border-transparent dark:bg-dark-surface lg:flex-1">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary-100 text-primary-600 dark:bg-primary-500/15 dark:text-primary-400"><Trophy size={23} aria-hidden="true" /></span>
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-sm font-semibold text-gray-900 dark:text-white">
                <span>Logros desbloqueados</span><span className="shrink-0 tabular-nums">{unlocked.length} / {items.length}</span>
              </div>
              <div role="progressbar" aria-label="Logros desbloqueados" aria-valuemin={0} aria-valuemax={items.length} aria-valuenow={unlocked.length} className="h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-[#222529]">
                <div className="h-full rounded-full bg-primary-500" style={{ width: `${unlocked.length / items.length * 100}%` }} />
              </div>
            </div>
          </div>}
        </div>
      )}
      {loading ? <AchievementSkeletons own={own} /> : <>
      {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/40 dark:bg-red-950/20 dark:text-red-300">
        <span>No se pudieron actualizar los logros.</span>
        <button type="button" onClick={retry} className="font-semibold underline">Reintentar</button>
      </div>}
      {unlocked.length > 0 && <section className="space-y-2">
        <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-200">Desbloqueados ({unlocked.length})</h2>
        <div className={gridClass}>{unlocked.map(item => <AchievementCard key={item.id} achievement={item} own={own} onClaim={claim} pending={pending} />)}</div>
      </section>}
      {own && locked.length > 0 && <section className="space-y-2">
        <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-200">Por desbloquear ({locked.length})</h2>
        <div className={gridClass}>{locked.map(item => <AchievementCard key={item.id} achievement={item} own={own} />)}</div>
      </section>}
      {!error && !unlocked.length && (!own || !locked.length) && <div className="flex min-h-52 flex-col items-center justify-center gap-2 text-center text-gray-500 dark:text-gray-400">
        <Trophy size={40} className="text-gray-300 dark:text-gray-600" aria-hidden="true" />
        <p className="text-sm font-semibold">Aún no hay logros desbloqueados</p>
      </div>}
      </>}
    </div>
  );
}
