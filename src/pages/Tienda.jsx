import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, Check, Circle, Coins, Layers3, Search, ShoppingBag, Sparkles, Trophy, UserRound, WandSparkles, X } from 'lucide-react';
import { clsx } from 'clsx';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../hooks/useToast';
import useAvatarFrame from '../hooks/useAvatarFrame';
import { equipProfileFrame, getRewardShop, redeemProfileFrame } from '../services/rewards';
import { publishAvatarFrame } from '../services/avatarFrames';
import { FRAME_RARITIES, getFrameRarity } from '../config/frameRarities';
import { BORDER_EFFECT_LABELS } from '../config/frameBorderEffects';
import { IMAGE_EFFECT_LABELS, getFrameEffectType, getFrameImageEffect } from '../config/frameImageEffects';
import FramedAvatar from '../components/FramedAvatar';
import FilterDropdown from '../components/FilterDropdown';
import FilterOptionButton from '../components/FilterOptionButton';
import MobileFilterButton from '../components/MobileFilterButton';
import MobileFilterSheet from '../components/MobileFilterSheet';
import ContentTabs from '../components/ContentTabs';
import PageHeader from '../components/PageHeader';
import { Placeholder, PlaceholderGroup } from '../components/Placeholder';

const numberFormat = new Intl.NumberFormat('es-ES');
const gridClass = 'grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:gap-3 min-[1150px]:grid-cols-6';
const cardClass = 'flex min-w-0 flex-col items-center rounded-xl border border-gray-200 bg-white p-3 text-center dark:border-transparent dark:bg-dark-surface';
const EFFECT_FILTERS = [
  { id: 'all', label: 'Todos los efectos', icon: Layers3 },
  { id: 'static', label: 'Marco estático', icon: Circle },
  { id: 'border', label: 'Borde animado', icon: Sparkles },
  { id: 'image', label: 'Imagen animada', icon: WandSparkles, iconClassName: 'text-primary-600 dark:text-primary-400' },
];
const RARITY_FILTERS = [
  { id: 'all', label: 'Todas las rarezas', icon: Layers3 },
  ...FRAME_RARITIES.map(({ id, label, icon, color }) => ({ id, label, icon, iconClassName: color })),
];
const DEFAULT_FILTERS = { rarities: [], effects: [] };
const FILTER_GROUPS = [
  { key: 'rarities', label: 'Rareza', options: RARITY_FILTERS, multipleLabel: 'rarezas' },
  { key: 'effects', label: 'Tipo de efecto', options: EFFECT_FILTERS, multipleLabel: 'efectos' },
];

const hasFrameFilters = filters => filters.rarities.length > 0 || filters.effects.length > 0;
const normalizeSearch = value => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
const matchesSelection = (selection, id) => selection.length === 0 || selection.includes(id);
const frameCardId = id => `avatar-frame-${id}`;

function toggleFrameFilter(filters, key, id) {
  const selected = filters[key];
  const next = id === 'all' ? [] : selected.includes(id) ? selected.filter(value => value !== id) : [...selected, id];
  return { ...filters, [key]: next };
}

function matchesFrameSearch(frame, terms) {
  if (!terms.length) return true;
  const imageEffect = getFrameImageEffect(frame);
  const frameType = getFrameEffectType(frame);
  const text = normalizeSearch([
    frame.title, frame.description, frame.id, getFrameRarity(frame).label,
    frameType !== 'static' && BORDER_EFFECT_LABELS[frame.effect], IMAGE_EFFECT_LABELS[imageEffect],
    EFFECT_FILTERS.find(option => option.id === frameType)?.label,
  ].filter(Boolean).join(' '));
  return terms.every(term => text.includes(term));
}

function FrameFilters({ search, onSearchChange, filters, onChange }) {
  const [draft, setDraft] = useState(null);

  return (
    <div className="flex min-w-0 items-center gap-2 md:gap-3">
      <div className="relative min-w-0 flex-1">
        <Search size={18} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input type="search" value={search} onChange={event => onSearchChange(event.target.value)}
          placeholder="Buscar marcos" aria-label="Buscar marcos de avatar"
          className="search-field h-10 w-full min-w-0 bg-white pl-10 pr-10 text-sm text-gray-700 placeholder-gray-400 dark:bg-[#222529] dark:text-gray-200 [&::-webkit-search-cancel-button]:hidden" />
        {search && <button type="button" aria-label="Limpiar búsqueda" onClick={() => onSearchChange('')}
          className="absolute right-2 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-full text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-white/10">
          <X size={15} aria-hidden="true" />
        </button>}
      </div>
      <MobileFilterButton className="md:hidden" open={draft !== null} active={hasFrameFilters(filters)} onClick={() => setDraft(filters)} />

      {FILTER_GROUPS.map(({ key, label, options, multipleLabel }) => (
        <div key={key} className="hidden min-w-0 shrink-0 md:block md:w-52">
          <FilterDropdown label={label} options={options} value={filters[key]} icon={Layers3} multipleLabel={multipleLabel}
            onChange={id => onChange(toggleFrameFilter(filters, key, id))} />
        </div>
      ))}

      {draft && <MobileFilterSheet onClose={() => setDraft(null)} onApply={() => { onChange(draft); setDraft(null); }}>
        {FILTER_GROUPS.map(({ key, label, options }) => <fieldset key={key} className="min-w-0">
          <legend className="mb-2 text-sm font-semibold">{label}</legend>
          <div className="grid grid-cols-2 gap-2">
            {options.map(option => <FilterOptionButton key={option.id} variant="row" icon={option.icon} iconClassName={option.iconClassName}
              selected={option.id === 'all' ? draft[key].length === 0 : draft[key].includes(option.id)}
              onClick={() => setDraft(previous => toggleFrameFilter(previous, key, option.id))}>
              {option.label}
            </FilterOptionButton>)}
          </div>
        </fieldset>)}
        {hasFrameFilters(draft) && <button type="button" onClick={() => setDraft(DEFAULT_FILTERS)} className="text-sm font-semibold text-primary-600 hover:underline dark:text-primary-400">Restablecer filtros</button>}
      </MobileFilterSheet>}
    </div>
  );
}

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
  const frameType = getFrameEffectType(frame);
  const imageEffect = getFrameImageEffect(frame);
  const effectOption = EFFECT_FILTERS.find(option => option.id === frameType);
  const EffectIcon = effectOption.icon;
  const effectLabel = frameType === 'static' ? effectOption.label : imageEffect ? IMAGE_EFFECT_LABELS[imageEffect] : BORDER_EFFECT_LABELS[frame.effect] || effectOption.label;
  return (
    <article id={frameCardId(frame.id)} tabIndex={-1} data-frame-preview="" data-frame-image-type={frameType}
      className={clsx(cardClass, 'scroll-mt-[calc(var(--sticky-header-height,0px)+4rem)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-500', equipped && 'border-primary-500 ring-1 ring-primary-500/50 dark:border-primary-500')}>
      <div className="relative mb-3 grid h-32 w-full place-items-center rounded-xl bg-gray-100 pt-5 dark:bg-[#222529]"
        style={{ backgroundImage: `radial-gradient(circle, ${frame.color_primary}26, transparent 80%)` }}>
        <div className="absolute left-2 top-2 z-10"><RarityBadge rarity={rarity} /></div>
        <FramedAvatar avatar={user.avatar} name={user.username} frame={frame} className="h-[72px] w-[72px]" />
      </div>
      <h4 className="text-sm font-bold leading-tight text-gray-900 dark:text-white">{frame.title}</h4>
      <p className="mb-3 mt-1 text-xs leading-relaxed text-gray-500 dark:text-gray-400">{frame.description}</p>
      <div className="mt-auto flex w-full flex-col items-center gap-2">
        <span className="flex items-center justify-center gap-1 text-[11px] font-medium text-gray-500 dark:text-gray-400"
          title={effectOption.label}>
          <EffectIcon size={13} className={clsx('shrink-0', imageEffect && 'text-primary-500')} aria-hidden="true" />
          {effectLabel}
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

function ShopSkeleton({ filters }) {
  const rarities = FRAME_RARITIES.filter(rarity => matchesSelection(filters.rarities, rarity.id)).map(rarity => {
    const staticCount = rarity.id === 'common' ? rarity.catalogCount : 0;
    return {
      rarity,
      count: (matchesSelection(filters.effects, 'static') ? staticCount : 0) +
        (matchesSelection(filters.effects, 'image') ? rarity.imageCount : 0) +
        (matchesSelection(filters.effects, 'border') ? rarity.catalogCount - rarity.imageCount - staticCount : 0),
    };
  }).filter(group => group.count > 0);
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
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [frameJump, setFrameJump] = useState(null);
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
  const activeTab = ownedOnly ? 'mine' : 'all';
  const shopTabs = [
    { id: 'all', label: 'Todos', icon: Layers3, count: currentShop ? frames.length : error ? undefined : null },
    { id: 'mine', label: 'Mis marcos', icon: UserRound, count: currentShop ? ownedCount : error ? undefined : null },
  ];
  const searchTerms = normalizeSearch(search).split(/\s+/).filter(Boolean);
  const available = (ownedOnly ? frames.filter(frame => frame.owned) : frames).filter(frame => {
    const matchesEffect = matchesSelection(filters.effects, getFrameEffectType(frame));
    return matchesEffect && matchesFrameSearch(frame, searchTerms);
  });
  const groups = FRAME_RARITIES.map(rarity => ({
    rarity,
    frames: available.filter(frame => getFrameRarity(frame).id === rarity.id)
      .sort((first, second) => first.price - second.price || first.sort_order - second.sort_order)
  })).filter(group => group.frames.length && matchesSelection(filters.rarities, group.rarity.id));
  const achievementsPath = user.username ? `/u/${encodeURIComponent(user.username)}?tab=logros` : null;

  useEffect(() => {
    if (!frameJump) return;
    const card = document.getElementById(frameCardId(frameJump.id));
    if (!card) return;
    card.focus({ preventScroll: true });
    card.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, [frameJump]);

  const showEquippedFrame = () => {
    if (!equipped) return;
    if (!groups.some(group => group.frames.some(frame => frame.id === equipped.id))) {
      setSearch('');
      setFilters(DEFAULT_FILTERS);
      if (ownedOnly && !equipped.owned) setOwnedOnly(false);
    }
    setFrameJump({ id: equipped.id });
  };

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
        <h2 className="text-base font-bold text-gray-900 dark:text-white">Marcos de avatar</h2>
        <div className="sticky top-[var(--sticky-header-height,0px)] z-30 -mx-3 bg-white px-3 pt-1.5 shadow-sm dark:bg-dark-bg dark:shadow-black/30 md:-mx-4 md:px-4 motion-safe:max-lg:transition-[top] motion-safe:max-lg:duration-200 motion-safe:max-lg:ease-out">
          <ContentTabs tabs={shopTabs} active={activeTab} onChange={id => setOwnedOnly(id === 'mine')}
            label="Marcos de avatar" idPrefix="shop-tab" panelId="shop-frames-panel" disabled={!currentShop} />
        </div>
        <div id="shop-frames-panel" role="tabpanel" aria-labelledby={`shop-tab-${activeTab}`} className="isolate flex min-w-0 flex-col gap-3">
          <FrameFilters search={search} onSearchChange={setSearch} filters={filters} onChange={setFilters} />
          {equipped && <button type="button" onClick={showEquippedFrame}
            className="flex w-full items-center gap-2 rounded-lg bg-primary-50 px-3 py-2 text-left text-xs font-semibold text-primary-700 transition-colors hover:bg-primary-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-500 dark:bg-primary-500/10 dark:text-primary-300 dark:hover:bg-primary-500/20">
            <Check size={16} className="shrink-0" aria-hidden="true" />
            <span className="min-w-0 flex-1">Marco equipado: {equipped.title} <RarityBadge rarity={getFrameRarity(equipped)} /></span>
            <ArrowDown size={16} className="shrink-0" aria-hidden="true" />
          </button>}
          {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/20 dark:text-red-300">
            <span>{error}</span><button type="button" className="font-semibold underline" onClick={() => { setError(null); setAttempt(value => value + 1); }}>Reintentar</button>
          </div>}
          {!currentShop ? !error && <ShopSkeleton filters={filters} /> : groups.length > 0 ? (
            <div className="space-y-5">{groups.map(({ rarity, frames }) => <section key={rarity.id} data-frame-category={rarity.id} className="space-y-2.5">
              <RarityHeading rarity={rarity} count={frames.length} />
              <div className={gridClass}>{frames.map(frame => <FrameCard key={frame.id} frame={frame} user={user} balance={currentShop.balance} equipped={frame.id === equippedFrameId} pending={pending}
                onRedeem={id => changeFrame(id, true)} onEquip={changeFrame} />)}</div>
            </section>)}</div>
          ) : <div className="flex min-h-48 flex-col items-center justify-center gap-2 text-center text-sm text-gray-500 dark:text-gray-400">
            <ShoppingBag size={38} className="text-gray-300 dark:text-gray-600" />
            <p>{ownedOnly && !ownedCount ? 'Todavía no tienes marcos.' : 'No se encontraron marcos con esta búsqueda o filtros.'}</p>
            <button type="button" className="font-semibold text-primary-600 dark:text-primary-400" onClick={() => {
              setSearch('');
              setFilters(DEFAULT_FILTERS);
              if (!ownedCount) setOwnedOnly(false);
            }}>{ownedOnly && !ownedCount ? 'Explorar tienda' : 'Limpiar búsqueda y filtros'}</button>
          </div>}
        </div>
      </section>
    </div>
  );
}
