import { useEffect, useRef, useState } from 'react';
import { useGridLayout } from '../hooks/useCatalogPageSize';
import { Link } from 'react-router-dom';
import { ArrowDown, Check, Gift, Layers3, Palette, Search, ShoppingBag, ShoppingCart, Trophy, UserRound, X } from 'lucide-react';
import { clsx } from 'clsx';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../hooks/useToast';
import useAvatarFrame from '../hooks/useAvatarFrame';
import { equipProfileFrame, getRewardBalance, getRewardShop, redeemProfileFrame } from '../services/rewards';
import { watchPointUpdates } from '../services/watchPointUpdates';
import { publishAvatarFrame } from '../services/avatarFrames';
import { FRAME_RARITIES, getFrameRarity } from '../config/frameRarities';
import { BORDER_EFFECT_LABELS } from '../config/frameBorderEffects';
import { FRAME_EFFECT_OPTIONS, IMAGE_EFFECT_LABELS, getFrameEffectType, getFrameImageEffect, getFrameThemeCategory } from '../config/frameImageEffects';
import { FRAME_IMAGE_THEMES, FRAME_THEME_CATEGORIES } from '../config/frameThemes';
import { filterShopFrames, getFrameShopSection, getShopSkeletonGroups, groupShopFrames } from '../utils/frameShopCatalog';
import FrameCard, { FrameCardSkeleton, RarityBadge } from '../components/FrameCard';
import FilterDropdown from '../components/FilterDropdown';
import FilterOptionButton from '../components/FilterOptionButton';
import MobileFilterButton from '../components/MobileFilterButton';
import MobileFilterSheet from '../components/MobileFilterSheet';
import ContentTabs from '../components/ContentTabs';
import PageHeader from '../components/PageHeader';
import PointsBalance from '../components/PointsBalance';
import { PlaceholderGroup } from '../components/Placeholder';

const gridClass = 'grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 md:gap-3 lg:grid-cols-5 min-[1150px]:grid-cols-6 min-[1400px]:grid-cols-7 2xl:grid-cols-8 3xl:grid-cols-10';
const EFFECT_FILTERS = [
  { id: 'all', label: 'Todos los efectos', icon: Layers3 },
  ...FRAME_EFFECT_OPTIONS,
];
const RARITY_FILTERS = [
  { id: 'all', label: 'Todas las rarezas', icon: Layers3 },
  ...FRAME_RARITIES.map(({ id, label, icon, color }) => ({ id, label, icon, iconClassName: color })),
];
const CATEGORY_FILTERS = [
  { id: 'all', label: 'Todas las categorías', icon: Layers3 },
  ...FRAME_THEME_CATEGORIES.filter(category => category.id !== 'festive' && Object.values(FRAME_IMAGE_THEMES).some(theme => (theme.category ?? 'other') === category.id))
    .map(({ id, label, icon, color }) => ({ id, label, icon, iconClassName: color })),
];
const DEFAULT_FILTERS = { rarities: [], effects: [], categories: [] };
const DEFAULT_VIEW = { search: '', filters: DEFAULT_FILTERS };
const RARITY_GROUP = { key: 'rarities', label: 'Rareza', options: RARITY_FILTERS, multipleLabel: 'rarezas' };
const EFFECT_GROUP = { key: 'effects', label: 'Tipo de efecto', options: EFFECT_FILTERS, multipleLabel: 'efectos' };
const CATEGORY_GROUP = { key: 'categories', label: 'Categoría', options: CATEGORY_FILTERS, multipleLabel: 'categorías' };
const FILTER_GROUPS = {
  general: [RARITY_GROUP, { ...EFFECT_GROUP, options: EFFECT_FILTERS.filter(option => option.id !== 'theme') }],
  themes: [RARITY_GROUP, CATEGORY_GROUP],
  festive: [RARITY_GROUP],
  mine: [RARITY_GROUP, EFFECT_GROUP],
};

const hasFrameFilters = filters => Object.values(filters).some(selection => selection.length > 0);
const normalizeSearch = value => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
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
  const category = getFrameThemeCategory(frame);
  const text = normalizeSearch([
    frame.title, frame.description, frame.id, getFrameRarity(frame).label,
    frameType !== 'static' && BORDER_EFFECT_LABELS[frame.effect], IMAGE_EFFECT_LABELS[imageEffect],
    EFFECT_FILTERS.find(option => option.id === frameType)?.label, FRAME_THEME_CATEGORIES.find(item => item.id === category)?.label,
    category === 'festive' && 'Festivos',
  ].filter(Boolean).join(' '));
  return terms.every(term => text.includes(term));
}

function FrameFilters({ tab, search, onSearchChange, filters, onChange }) {
  const [draft, setDraft] = useState(null);
  const filterGroups = FILTER_GROUPS[tab];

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

      {filterGroups.map(({ key, label, options, multipleLabel }) => (
        <div key={key} className="hidden min-w-0 shrink-0 md:block md:w-52">
          <FilterDropdown label={label} options={options} value={filters[key]} icon={Layers3} multipleLabel={multipleLabel}
            onChange={id => onChange(toggleFrameFilter(filters, key, id))} />
        </div>
      ))}

      {draft && <MobileFilterSheet onClose={() => setDraft(null)} onApply={() => { onChange(draft); setDraft(null); }}>
        {filterGroups.map(({ key, label, options }) => <fieldset key={key} className="min-w-0">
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

function FrameGroupHeading({ heading, count }) {
  return <div className="flex items-center justify-between gap-2">
    <h3 className={clsx('flex items-center gap-2 text-sm font-bold md:text-base', heading.color)}>
      <heading.icon size={18} aria-hidden="true" /> {heading.label}
    </h3>
    <span className="shrink-0 text-xs text-gray-500 dark:text-gray-400">{count} {count === 1 ? 'marco' : 'marcos'}</span>
  </div>;
}

function ShopSkeleton({ tab, filters }) {
  const { columns, placeholderCount: limit, mobile } = useGridLayout('frames');
  if (tab === 'mine') return <PlaceholderGroup label="Cargando mis marcos" className={gridClass}>
    {Array.from({ length: limit }, (_, index) => <FrameCardSkeleton key={index} />)}
  </PlaceholderGroup>;
  const groups = [];
  let remaining = limit;
  for (const group of getShopSkeletonGroups(tab, filters)) {
    const visible = Math.min(remaining, group.count);
    groups.push({ ...group, visible });
    // Cada categoría empieza en su propia fila.
    remaining -= mobile ? visible : Math.ceil(visible / columns) * columns;
    if (remaining <= 0) break;
  }
  return <PlaceholderGroup className="space-y-5" label="Cargando tienda">
    {groups.map(({ kind, heading, count, visible }) => <div key={`${kind}-${heading.id}`} className="space-y-2.5">
      <FrameGroupHeading heading={heading} count={count} />
      <div className={gridClass}>
        {Array.from({ length: visible }, (_, index) => <FrameCardSkeleton key={index} />)}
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
  const [activeTab, setActiveTab] = useState('general');
  const [tabViews, setTabViews] = useState({});
  const [frameJump, setFrameJump] = useState(null);
  const shopVersion = useRef(0);
  const catalogRef = useRef(null);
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
  const hasShop = Boolean(currentShop);
  useEffect(() => {
    if (!hasShop || pending) return;
    return watchPointUpdates(async signal => {
      const version = shopVersion.current;
      const balance = await getRewardBalance(signal).catch(() => null);
      if (signal.aborted || balance == null || version !== shopVersion.current) return;
      setShop(previous => previous?.userId === userId && previous.balance !== balance
        ? { ...previous, balance } : previous);
    }, { immediate: false });
  }, [hasShop, userId, pending]);

  const frames = currentShop?.frames ?? [];
  const equippedFrameId = liveFrameId === undefined ? currentShop?.equipped_frame_id : liveFrameId;
  const equipped = frames.find(frame => frame.id === equippedFrameId);
  const frameCounts = { general: 0, themes: 0, festive: 0, mine: 0 };
  for (const frame of frames) {
    frameCounts[getFrameShopSection(frame)]++;
    if (frame.owned) frameCounts.mine++;
  }
  const ownedCount = frameCounts.mine;
  const shopTabs = [
    { id: 'general', label: 'Generales', icon: Layers3 },
    { id: 'themes', label: 'Temáticos', icon: Palette },
    { id: 'festive', label: 'Festivos', icon: Gift },
    { id: 'mine', label: 'Mis marcos', icon: UserRound },
  ].map(tab => ({ ...tab, count: currentShop ? frameCounts[tab.id] : error ? undefined : null }));
  const { search, filters } = tabViews[activeTab] ?? DEFAULT_VIEW;
  const updateView = changes => setTabViews(previous => ({
    ...previous, [activeTab]: { ...(previous[activeTab] ?? DEFAULT_VIEW), ...changes },
  }));
  const resetView = tab => setTabViews(previous => ({ ...previous, [tab]: DEFAULT_VIEW }));
  const searchTerms = normalizeSearch(search).split(/\s+/).filter(Boolean);
  const available = filterShopFrames(frames, activeTab, filters).filter(frame => matchesFrameSearch(frame, searchTerms));
  const groups = groupShopFrames(available);
  const achievementsPath = user.username ? `/u/${encodeURIComponent(user.username)}?tab=logros` : null;

  const changeTab = id => {
    if (id === activeTab) return;
    const catalog = catalogRef.current;
    if (catalog && catalog.getBoundingClientRect().top < 0) {
      catalog.scrollIntoView({ block: 'start', behavior: 'auto' });
    }
    setActiveTab(id);
  };

  useEffect(() => {
    if (!frameJump) return;
    const card = document.getElementById(frameCardId(frameJump.id));
    if (!card) return;
    card.focus({ preventScroll: true });
    card.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, [frameJump]);

  const showEquippedFrame = () => {
    if (!equipped) return;
    if (!available.some(frame => frame.id === equipped.id)) {
      const targetTab = activeTab === 'mine' && equipped.owned ? 'mine' : getFrameShopSection(equipped);
      resetView(targetTab);
      setActiveTab(targetTab);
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
    <div className="flex min-h-[65vh] w-full flex-col gap-4 p-3 md:gap-5 md:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <PageHeader title="Tienda" icon={ShoppingBag} />
        <PointsBalance balance={currentShop?.balance} failed={Boolean(error)}>
          {achievementsPath && <Link to={achievementsPath} aria-label="Ganar puntos" title="Ganar puntos"
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 dark:text-amber-200 dark:hover:bg-amber-500/15">
            <Trophy size={17} aria-hidden="true" /><span className="hidden sm:inline">Ganar puntos</span>
          </Link>}
          <Link to="/tienda/puntos" aria-label="Comprar puntos" title="Comprar puntos"
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-primary-600 px-2.5 text-xs font-semibold text-white hover:bg-primary-700">
            <ShoppingCart size={17} aria-hidden="true" /><span className="hidden sm:inline">Comprar puntos</span>
          </Link>
        </PointsBalance>
      </div>
      <section ref={catalogRef} className="flex scroll-mt-[calc(var(--sticky-header-height,0px)+0.75rem)] flex-col gap-3">
        <h2 className="text-base font-bold text-gray-900 dark:text-white">Marcos de avatar</h2>
        <div className="sticky top-[var(--sticky-header-height,0px)] z-30 -mx-3 bg-white px-3 pt-1.5 shadow-sm dark:bg-dark-bg dark:shadow-black/30 md:-mx-4 md:px-4 motion-safe:max-lg:transition-[top] motion-safe:max-lg:duration-200 motion-safe:max-lg:ease-out">
          <ContentTabs tabs={shopTabs} active={activeTab} onChange={changeTab}
            label="Marcos de avatar" idPrefix="shop-tab" panelId="shop-frames-panel" disabled={!currentShop} />
        </div>
        <div id="shop-frames-panel" role="tabpanel" aria-labelledby={`shop-tab-${activeTab}`} className="isolate flex min-w-0 flex-col gap-3">
          <FrameFilters key={activeTab} tab={activeTab} search={search} onSearchChange={value => updateView({ search: value })}
            filters={filters} onChange={value => updateView({ filters: value })} />
          {equipped && <button type="button" onClick={showEquippedFrame}
            className="flex w-full items-center gap-2 rounded-lg bg-primary-50 px-3 py-2 text-left text-xs font-semibold text-primary-700 transition-colors hover:bg-primary-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-500 dark:bg-primary-500/10 dark:text-primary-300 dark:hover:bg-primary-500/20">
            <Check size={16} className="shrink-0" aria-hidden="true" />
            <span className="min-w-0 flex-1">Marco equipado: {equipped.title} <RarityBadge rarity={getFrameRarity(equipped)} /></span>
            <ArrowDown size={16} className="shrink-0" aria-hidden="true" />
          </button>}
          {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/20 dark:text-red-300">
            <span>{error}</span><button type="button" className="font-semibold underline" onClick={() => { setError(null); setAttempt(value => value + 1); }}>Reintentar</button>
          </div>}
          {!currentShop ? !error && <ShopSkeleton tab={activeTab} filters={filters} /> : groups.length > 0 ? (
            <div className="space-y-5">{groups.map(({ kind, heading, frames }) => <section key={`${kind}-${heading.id}`}
              data-frame-category={kind === 'rarity' ? heading.id : undefined} data-frame-theme-category={kind === 'theme' ? heading.id : undefined} className="space-y-2.5">
              <FrameGroupHeading heading={heading} count={frames.length} />
              <div className={gridClass}>{frames.map(frame => <FrameCard key={frame.id} id={frameCardId(frame.id)} frame={frame} user={user} balance={currentShop.balance} equipped={frame.id === equippedFrameId} pending={pending}
                onRedeem={id => changeFrame(id, true)} onEquip={changeFrame} />)}</div>
            </section>)}</div>
          ) : <div className="flex min-h-48 flex-col items-center justify-center gap-2 text-center text-sm text-gray-500 dark:text-gray-400">
            <ShoppingBag size={38} className="text-gray-300 dark:text-gray-600" />
            <p>{activeTab === 'mine' && !ownedCount ? 'Todavía no tienes marcos.' : 'No se encontraron marcos con esta búsqueda o filtros.'}</p>
            <button type="button" className="font-semibold text-primary-600 dark:text-primary-400" onClick={() => {
              const targetTab = activeTab === 'mine' && !ownedCount ? 'general' : activeTab;
              resetView(targetTab);
              changeTab(targetTab);
            }}>{activeTab === 'mine' && !ownedCount ? 'Explorar tienda' : 'Limpiar búsqueda y filtros'}</button>
          </div>}
        </div>
      </section>
    </div>
  );
}
