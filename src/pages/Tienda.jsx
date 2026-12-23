import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Circle, Coins, Layers3, ShoppingBag, Trophy, WandSparkles, X } from 'lucide-react';
import { clsx } from 'clsx';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../hooks/useToast';
import useAvatarFrame from '../hooks/useAvatarFrame';
import { equipProfileFrame, getRewardShop, redeemProfileFrame } from '../services/rewards';
import { publishAvatarFrame } from '../services/avatarFrames';
import { FRAME_RARITIES, getFrameRarity } from '../config/frameRarities';
import { IMAGE_EFFECT_LABELS, getFrameImageEffect } from '../config/frameImageEffects';
import FramedAvatar from '../components/FramedAvatar';
import FilterOptionButton from '../components/FilterOptionButton';
import PageHeader from '../components/PageHeader';
import { Placeholder, PlaceholderGroup } from '../components/Placeholder';

const numberFormat = new Intl.NumberFormat('es-ES');
const gridClass = 'grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:gap-3 min-[1150px]:grid-cols-6';
const cardClass = 'flex min-w-0 flex-col items-center rounded-xl border border-gray-200 bg-white p-3 text-center dark:border-transparent dark:bg-dark-surface';
const EFFECT_FILTERS = [
  { id: 'all', label: 'Todos los efectos', icon: Layers3 },
  { id: 'border', label: 'Borde animado', icon: Circle },
  { id: 'image', label: 'Imagen animada', icon: WandSparkles },
];

function RarityBadge({ rarity }) {
  return <span className={clsx('inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold', rarity.badge)}>
    <rarity.icon size={12} aria-hidden="true" /> {rarity.label}
  </span>;
}

function RarityHeading({ rarity, count }) {
  return <div className="flex items-center justify-between gap-2">
    <h3 className={clsx('flex items-center gap-2 text-sm font-bold md:text-base', rarity.color)}>
      <rarity.icon size={18} aria-hidden="true" /> {rarity.label}
    </h3>
    <span className="text-xs text-gray-500 dark:text-gray-400">{count} {count === 1 ? 'marco' : 'marcos'}</span>
  </div>;
}

function FrameCard({ frame, user, balance, equipped, pending, onRedeem, onEquip }) {
  const affordable = balance >= frame.price;
  const rarity = getFrameRarity(frame);
  const imageEffect = getFrameImageEffect(frame);
  return (
    <article data-frame-preview="" data-frame-image-type={imageEffect ? 'image' : 'border'} className={clsx(cardClass, equipped && 'border-primary-500 ring-1 ring-primary-500/50 dark:border-primary-500')}>
      <div className="relative mb-3 grid h-32 w-full place-items-center rounded-xl bg-gray-100 pt-5 dark:bg-[#222529]"
        style={{ backgroundImage: `radial-gradient(circle, ${frame.color_primary}26, transparent 80%)` }}>
        <div className="absolute left-2 top-2 z-10"><RarityBadge rarity={rarity} /></div>
        <FramedAvatar avatar={user.avatar} name={user.username} frame={frame} className="h-[72px] w-[72px]" />
      </div>
      <h4 className="text-sm font-bold leading-tight text-gray-900 dark:text-white">{frame.title}</h4>
      <p className="mb-3 mt-1 text-xs leading-relaxed text-gray-500 dark:text-gray-400">{frame.description}</p>
      <div className="mt-auto flex w-full flex-col items-center gap-2">
        <span className="flex items-center justify-center gap-1 text-[11px] font-medium text-gray-500 dark:text-gray-400"
          title={imageEffect ? 'Efecto de imagen' : 'Efecto de borde'}>
          {imageEffect ? <WandSparkles size={13} className="shrink-0 text-primary-500" aria-hidden="true" /> : <Circle size={13} className="shrink-0" aria-hidden="true" />}
          {imageEffect ? IMAGE_EFFECT_LABELS[imageEffect] : 'Borde animado'}
        </span>
        <span className={clsx('flex items-center gap-1.5 text-xs font-semibold', frame.owned ? 'text-green-600 dark:text-green-400' : 'text-amber-600 dark:text-amber-400')}>
          {frame.owned ? <><Check size={14} /> Adquirido</> : <><Coins size={15} /> {numberFormat.format(frame.price)} puntos</>}
        </span>
        {equipped ? <button type="button" disabled={Boolean(pending)} onClick={() => onEquip(null)}
          className="flex h-9 w-full items-center justify-center gap-1 rounded-lg border border-primary-500/40 text-xs font-semibold text-primary-600 transition-colors hover:bg-primary-50 dark:text-primary-400 dark:hover:bg-primary-500/10">
          <X size={14} /> Quitar marco
        </button> : <button type="button" disabled={Boolean(pending) || (!frame.owned && !affordable)}
          onClick={() => frame.owned ? onEquip(frame.id) : onRedeem(frame.id)}
          className="h-9 w-full rounded-lg bg-primary-600 px-2 text-xs font-semibold text-white transition-colors hover:bg-primary-700 disabled:cursor-not-allowed disabled:bg-gray-200 disabled:text-gray-500 dark:disabled:bg-[#222529] dark:disabled:text-gray-400">
          {pending === frame.id ? 'Procesando…' : frame.owned ? 'Equipar' : affordable ? 'Canjear' : 'Puntos insuficientes'}
        </button>}
      </div>
    </article>
  );
}

function ShopSkeleton({ selectedRarity, selectedEffect }) {
  const rarities = FRAME_RARITIES.filter(rarity => selectedRarity === 'all' || rarity.id === selectedRarity).map(rarity => ({
    rarity,
    count: selectedEffect === 'image' ? rarity.imageCount : selectedEffect === 'border' ? rarity.catalogCount - rarity.imageCount : rarity.catalogCount
  })).filter(group => group.count > 0);
  return <PlaceholderGroup className="space-y-5" label="Cargando tienda">
    {rarities.map(({ rarity, count }) => <div key={rarity.id} className="space-y-2.5">
      <RarityHeading rarity={rarity} count={count} />
      <div className={gridClass}>
        {Array.from({ length: count }, (_, index) => <div key={index} className={cardClass}>
          <div className="relative mb-3 grid h-32 w-full place-items-center rounded-xl bg-gray-100 pt-5 dark:bg-[#222529]">
            <Placeholder className="absolute left-2 top-2 h-4 w-16 rounded-md" />
            <Placeholder className="h-[72px] w-[72px] rounded-full" />
          </div>
          <Placeholder className="mb-2 h-4 w-3/4 rounded" />
          <Placeholder className="mb-1 h-3 w-full rounded" />
          <Placeholder className="mb-3 h-3 w-2/3 rounded" />
          <Placeholder className="mb-2 h-3 w-20 rounded" />
          <Placeholder className="mb-2 h-4 w-16 rounded" />
          <Placeholder className="h-9 w-full rounded-lg" />
        </div>)}
      </div>
    </div>)}
  </PlaceholderGroup>;
}

export default function Tienda() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [shop, setShop] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState(null);
  const [pending, setPending] = useState(null);
  const [ownedOnly, setOwnedOnly] = useState(false);
  const [selectedRarity, setSelectedRarity] = useState('all');
  const [selectedEffect, setSelectedEffect] = useState('all');
  const previewGrid = useRef(null);
  const shopVersion = useRef(0);
  const userId = user?.id;
  const ready = Boolean(user?.username);
  const liveFrame = useAvatarFrame(userId);
  const liveFrameId = liveFrame === undefined ? undefined : liveFrame?.id ?? null;

  useEffect(() => {
    if (!userId || !ready) return;
    const controller = new AbortController();
    const version = shopVersion.current;
    getRewardShop(controller.signal).then(data => {
      if (!controller.signal.aborted && version === shopVersion.current) {
        setShop({ ...data, userId });
        setError(null);
      }
    }).catch(error => {
      if (!controller.signal.aborted && version === shopVersion.current) setError(error.message || 'No se pudo cargar la tienda.');
    });
    return () => controller.abort();
  }, [userId, ready, attempt, liveFrameId]);

  const currentShop = shop?.userId === userId ? shop : null;
  const frames = currentShop?.frames ?? [];
  const equippedFrameId = liveFrameId === undefined ? currentShop?.equipped_frame_id : liveFrameId;
  const equipped = frames.find(frame => frame.id === equippedFrameId);
  const ownedCount = frames.filter(frame => frame.owned).length;
  const available = (ownedOnly ? frames.filter(frame => frame.owned) : frames).filter(frame => {
    if (selectedEffect === 'all') return true;
    return Boolean(getFrameImageEffect(frame)) === (selectedEffect === 'image');
  });
  const groups = FRAME_RARITIES.map(rarity => ({
    rarity,
    frames: available.filter(frame => getFrameRarity(frame).id === rarity.id)
      .sort((first, second) => first.price - second.price || first.sort_order - second.sort_order)
  })).filter(group => group.frames.length && (selectedRarity === 'all' || group.rarity.id === selectedRarity));
  const achievementsPath = user.username ? `/u/${encodeURIComponent(user.username)}?tab=logros` : null;

  useEffect(() => {
    if (!previewGrid.current || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) entry.target.dataset.previewVisible = String(entry.isIntersecting);
    }, { rootMargin: '120px' });
    previewGrid.current.querySelectorAll('[data-frame-preview]').forEach(card => observer.observe(card));
    return () => observer.disconnect();
  }, [currentShop?.frames, selectedRarity, selectedEffect, ownedOnly]);

  const changeFrame = async (frameId, redeem = false) => {
    if (pending) return;
    setPending(frameId ?? 'remove');
    try {
      const result = redeem ? await redeemProfileFrame(frameId) : await equipProfileFrame(frameId);
      shopVersion.current++;
      setShop({ ...result, userId });
      setError(null);
      if (!redeem) publishAvatarFrame(userId, user.username, result.frames.find(frame => frame.id === result.equipped_frame_id) ?? null);
      if (redeem) showToast('¡Marco canjeado! Ya puedes equiparlo.', 'success');
      else showToast(frameId ? 'Marco equipado en tu perfil.' : 'Marco retirado de tu perfil.', 'success');
    } catch (error) {
      showToast(error.message || 'No se pudo completar la operación.', 'error');
      setAttempt(value => value + 1);
    } finally {
      setPending(null);
    }
  };

  return (
    <div className="mx-auto flex min-h-[65vh] w-full max-w-7xl flex-col gap-4 p-3 md:gap-5 md:p-4">
      <PageHeader title="Tienda" icon={ShoppingBag} />
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-500/20 dark:bg-amber-500/10">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-amber-200 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300"><Coins size={25} /></span>
          <div>
            <p className="text-xs font-semibold text-amber-800 dark:text-amber-300">Puntos disponibles</p>
            {currentShop ? <p className="text-2xl font-bold tabular-nums text-amber-900 dark:text-amber-100" aria-live="polite">{numberFormat.format(currentShop.balance)}</p>
              : error ? <span className="text-sm text-amber-800 dark:text-amber-300">Sin conexión</span>
                : <PlaceholderGroup label="Cargando puntos"><Placeholder className="h-7 w-20 rounded" /></PlaceholderGroup>}
          </div>
        </div>
        {achievementsPath && <Link to={achievementsPath} className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-primary-600 px-3 text-xs font-semibold text-white hover:bg-primary-700 md:text-sm"><Trophy size={17} /> Ganar puntos</Link>}
      </div>
      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-gray-900 dark:text-white">Marcos de avatar</h2>
          <div className="flex items-center gap-1 rounded-lg bg-gray-100 p-1 text-xs font-semibold dark:bg-[#222529]" role="group" aria-label="Filtrar marcos">
            {[false, true].map(owned => <button key={String(owned)} type="button" disabled={!currentShop} aria-pressed={ownedOnly === owned} onClick={() => setOwnedOnly(owned)}
              className={clsx('rounded-md px-2.5 py-1.5', ownedOnly === owned ? 'bg-white text-primary-600 shadow-sm dark:bg-dark-surface dark:text-primary-400' : 'text-gray-500 dark:text-gray-400')}>
              {owned ? `Mis marcos (${ownedCount})` : 'Todos'}
            </button>)}
          </div>
        </div>
        <div role="group" aria-label="Filtrar por rareza" className="flex flex-wrap gap-1.5">
          <FilterOptionButton variant="pill" icon={Layers3} selected={selectedRarity === 'all'} onClick={() => setSelectedRarity('all')}>Todas las rarezas</FilterOptionButton>
          {FRAME_RARITIES.map(rarity => <FilterOptionButton key={rarity.id} variant="pill" icon={rarity.icon} iconClassName={rarity.color} selected={selectedRarity === rarity.id} onClick={() => setSelectedRarity(rarity.id)}>
            {rarity.label}
          </FilterOptionButton>)}
        </div>
        <div role="group" aria-label="Filtrar por tipo de efecto" className="flex flex-wrap gap-1.5">
          {EFFECT_FILTERS.map(option => <FilterOptionButton key={option.id} variant="pill" icon={option.icon}
            selected={selectedEffect === option.id} onClick={() => setSelectedEffect(option.id)}>
            {option.label}
          </FilterOptionButton>)}
        </div>
        {equipped && <div className="flex flex-wrap items-center gap-2 rounded-lg bg-primary-50 px-3 py-2 text-xs font-semibold text-primary-700 dark:bg-primary-500/10 dark:text-primary-300"><Check size={16} /> Marco equipado: {equipped.title} <RarityBadge rarity={getFrameRarity(equipped)} /></div>}
        {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/20 dark:text-red-300">
          <span>{error}</span><button type="button" className="font-semibold underline" onClick={() => { setError(null); setAttempt(value => value + 1); }}>Reintentar</button>
        </div>}
        {!currentShop ? !error && <ShopSkeleton selectedRarity={selectedRarity} selectedEffect={selectedEffect} /> : groups.length > 0 ? (
          <div ref={previewGrid} className="space-y-5">{groups.map(({ rarity, frames }) => <section key={rarity.id} data-frame-category={rarity.id} className="space-y-2.5">
            <RarityHeading rarity={rarity} count={frames.length} />
            <div className={gridClass}>{frames.map(frame => <FrameCard key={frame.id} frame={frame} user={user} balance={currentShop.balance} equipped={frame.id === equippedFrameId} pending={pending}
              onRedeem={id => changeFrame(id, true)} onEquip={changeFrame} />)}</div>
          </section>)}</div>
        ) : <div className="flex min-h-48 flex-col items-center justify-center gap-2 text-center text-sm text-gray-500 dark:text-gray-400">
          <ShoppingBag size={38} className="text-gray-300 dark:text-gray-600" />
          <p>{ownedOnly && !ownedCount ? 'Todavía no tienes marcos.' : 'No hay marcos con estos filtros.'}</p>
          <button type="button" className="font-semibold text-primary-600 dark:text-primary-400" onClick={() => {
            setSelectedRarity('all');
            setSelectedEffect('all');
            if (!ownedCount) setOwnedOnly(false);
          }}>{ownedOnly && ownedCount ? 'Ver todos mis marcos' : 'Explorar tienda'}</button>
        </div>}
      </section>
    </div>
  );
}
