import { Check, Coins, X } from 'lucide-react';
import { clsx } from 'clsx';
import { getFrameRarity } from '../config/frameRarities';
import { BORDER_EFFECT_LABELS } from '../config/frameBorderEffects';
import { FRAME_EFFECT_OPTIONS, IMAGE_EFFECT_LABELS, getFrameEffectType, getFrameImageEffect } from '../config/frameImageEffects';
import FramedAvatar from './FramedAvatar';
import { Placeholder } from './Placeholder';
import './frame-card.css';

const numberFormat = new Intl.NumberFormat('es-ES');
const cardClass = 'flex min-w-0 flex-col items-center rounded-xl border border-gray-200 bg-white p-3 text-center dark:border-transparent dark:bg-dark-surface';
const previewClass = 'relative mb-3 grid h-32 w-full place-items-center rounded-xl bg-gray-100 pt-5 dark:bg-[#222529]';

export function RarityBadge({ rarity }) {
  return <span className={clsx('inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold', rarity.badge)}>
    <rarity.icon size={12} aria-hidden="true" /> {rarity.label}
  </span>;
}

export default function FrameCard({ id, frame, user, balance, equipped, pending, onRedeem, onEquip }) {
  const affordable = balance >= frame.price;
  const rarity = getFrameRarity(frame);
  const frameType = getFrameEffectType(frame);
  const imageEffect = getFrameImageEffect(frame);
  const effectOption = FRAME_EFFECT_OPTIONS.find(option => option.id === frameType);
  const EffectIcon = effectOption.icon;
  const effectLabel = frameType === 'static' ? effectOption.label : imageEffect ? IMAGE_EFFECT_LABELS[imageEffect] : BORDER_EFFECT_LABELS[frame.effect] || effectOption.label;
  return (
    <article id={id} tabIndex={-1} data-frame-preview="" data-frame-image-type={frameType} data-equipped={equipped ? 'true' : undefined}
      style={{ '--card-frame-primary': frame.color_primary, '--card-frame-secondary': frame.color_secondary }}
      className={clsx(cardClass, 'frame-shop-card scroll-mt-[calc(var(--sticky-header-height,0px)+4rem)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-500')}>
      <div className={clsx(previewClass, 'frame-shop-preview')}>
        <div className="frame-shop-rarity absolute left-2 top-2 z-10"><RarityBadge rarity={rarity} /></div>
        {equipped && <span className="frame-shop-equipped-mark absolute right-1.5 top-2 z-10 grid h-5 w-5 place-items-center rounded-full sm:right-2 sm:h-6 sm:w-6" aria-hidden="true">
          <Check size={15} strokeWidth={2.8} />
        </span>}
        <FramedAvatar avatar={user.avatar} name={user.username} frame={frame} className="h-[72px] w-[72px]" />
      </div>
      <h4 className="text-sm font-bold leading-tight text-gray-900 dark:text-white">{frame.title}</h4>
      <p className="mb-3 mt-1 text-xs leading-relaxed text-gray-500 dark:text-gray-400">{frame.description}</p>
      <div className="mt-auto flex w-full flex-col items-center gap-2">
        <span className="flex items-center justify-center gap-1 text-[11px] font-medium text-gray-500 dark:text-gray-400"
          title={effectOption.label}>
          <EffectIcon size={13} className={clsx('shrink-0', effectOption.iconClassName)} aria-hidden="true" />
          {effectLabel}
        </span>
        <span className={clsx('flex items-center gap-1.5 text-xs font-semibold', equipped ? 'text-primary-600 dark:text-primary-400' : frame.owned ? 'text-green-600 dark:text-green-400' : 'text-amber-600 dark:text-amber-400')}>
          {frame.owned ? <><Check size={14} /> {equipped ? 'Equipado' : 'Adquirido'}</> : <><Coins size={15} /> {numberFormat.format(frame.price)} puntos</>}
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

export function FrameCardSkeleton() {
  return (
    <div className={cardClass} aria-hidden="true">
      <div className={previewClass}>
        <Placeholder className="absolute left-2 top-2 h-4 w-16 rounded-md" />
        <Placeholder className="h-[72px] w-[72px] rounded-full" />
      </div>
      <Placeholder className="mb-2 h-4 w-3/4 rounded" />
      <Placeholder className="mb-1 h-3 w-full rounded" />
      <Placeholder className="mb-3 h-3 w-2/3 rounded" />
      <Placeholder className="mb-2 h-3 w-20 rounded" />
      <Placeholder className="mb-2 h-4 w-16 rounded" />
      <Placeholder className="h-9 w-full rounded-lg" />
    </div>
  );
}
