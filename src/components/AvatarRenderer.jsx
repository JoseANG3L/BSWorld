import React, { useState } from 'react';
import { clsx } from 'clsx';
import { User } from 'lucide-react';
import { ICON_MAP } from '../utils/avatarIcons';
import PlaceholderImage from './PlaceholderImage';
import AvatarVfxLayer from './AvatarVfxLayer';
import AvatarThemeLayer from './AvatarThemeLayer';
import useAvatarFrame from '../hooks/useAvatarFrame';
import useAvatarImageMotion from '../hooks/useAvatarImageMotion';
import { getFrameImageEffect, MOTION_IMAGE_EFFECTS } from '../config/frameImageEffects';
import { FRAME_IMAGE_THEMES } from '../config/frameThemes';
import { BORDER_VFX, PORTRAIT_VFX } from '../config/avatarVfx';
import { getFrameRarity } from '../config/frameRarities';
import './profile-frames.css';
import './profile-image-effects.css';
import './profile-avatar-vfx.css';
import './profile-frame-themes.css';

const AvatarContent = ({ avatar, name }) => {
  // --- CASO 1: NO HAY AVATAR (Null/Empty) ---
  // "Si no existe el avatar del usuario usar icono de user"
  if (!avatar) {
    return (
      <span className="flex items-center justify-center w-full h-full bg-gray-200 dark:bg-gray-700 text-gray-400 dark:text-gray-400 select-none rounded-full">
        <User style={{ width: '60%', height: '60%' }} strokeWidth={1.5} />
      </span>
    );
  }

  // --- CASO 2: DISEÑO PERSONALIZADO (design|Icono|#Color) ---
  if (avatar.startsWith('design|')) {
    const parts = avatar.split('|');
    const iconName = parts[1]; 
    const colorHex = parts[2]; 
    
    const IconComponent = ICON_MAP[iconName] || User;

    return (
      <span
        className="flex items-center justify-center w-full h-full text-white select-none rounded-full"
        style={{ backgroundColor: colorHex }}
        title={name}
      >
        <IconComponent style={{ width: '55%', height: '55%' }} strokeWidth={1.5} />
      </span>
    );
  }

  return <AvatarImage key={avatar} avatar={avatar} name={name} />;
};

const AvatarImage = ({ avatar, name }) => {
  const [hasError, setHasError] = useState(false);
  const seed = name || 'User';
  const fallbackImage = `https://api.dicebear.com/7.x/avataaars/svg?seed=${seed}`;
  const imageSource = hasError ? fallbackImage : avatar;

  return (
    <span className="relative block h-full w-full overflow-hidden rounded-full">
      <PlaceholderImage
        src={imageSource}
        alt={name || 'Avatar'}
        className="h-full w-full select-none object-cover"
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        crossOrigin="anonymous"
        onError={() => setHasError(true)}
      />
    </span>
  );
};

const AvatarRenderer = ({ avatar, name, userId, lookupName, frame, initialFrame, className, size = 'compact', animateFrame = false }) => {
  const equipped = useAvatarFrame(frame === undefined ? userId : null, frame === undefined ? lookupName : null);
  const activeFrame = frame !== undefined ? frame : equipped === undefined ? initialFrame : equipped;
  const rarity = activeFrame ? getFrameRarity(activeFrame) : null;
  const imageEffect = getFrameImageEffect(activeFrame);
  const imageTheme = imageEffect && FRAME_IMAGE_THEMES[imageEffect];
  const animated = Boolean(animateFrame && rarity && rarity.id !== 'common');
  const vfxIntensity = animated ? rarity.vfxIntensity : 0;
  const borderVfx = !imageTheme && vfxIntensity > 0 && BORDER_VFX[activeFrame.effect];
  const portraitVfx = !imageTheme && vfxIntensity > 0 && imageEffect && PORTRAIT_VFX[imageEffect];
  const pictureRef = useAvatarImageMotion(imageEffect, size, animated);
  const usesMotion = animated && imageEffect && Object.hasOwn(MOTION_IMAGE_EFFECTS, imageEffect);
  return (
    <span className={clsx('relative isolate block h-full w-full rounded-full', activeFrame && 'profile-avatar-frame', className)}
      data-frame-id={activeFrame?.id} data-frame-effect={activeFrame?.effect} data-frame-rarity={rarity?.id} data-frame-size={size}
      data-frame-animated={animated ? '' : undefined}
      data-image-effect={imageEffect || undefined} data-image-engine={usesMotion ? 'motion' : undefined}
      data-image-theme={imageTheme ? imageEffect : undefined}
      style={activeFrame ? {
        '--frame-primary': activeFrame.color_primary,
        '--frame-secondary': activeFrame.color_secondary,
        '--frame-accent': activeFrame.color_accent,
        '--frame-vfx-intensity': vfxIntensity,
      } : undefined}>
      {activeFrame && <span className="profile-frame-effects" aria-hidden="true">
        <span className="profile-frame-halo" />
        <span className="profile-frame-ring" />
        {borderVfx && <AvatarVfxLayer effect={borderVfx} variant="border" size={size} frame={activeFrame} intensity={vfxIntensity} />}
        <span className="profile-frame-detail" />
        <span className="profile-frame-particles" />
      </span>}
      <span className={clsx('profile-frame-image relative z-[1] block h-full w-full overflow-hidden rounded-full', size === 'large' && 'shadow-lg')}>
        <span ref={pictureRef} className="profile-frame-picture block h-full w-full">
          <AvatarContent avatar={avatar} name={name} />
        </span>
        {portraitVfx && <AvatarVfxLayer effect={portraitVfx} variant="portrait" size={size} frame={activeFrame} intensity={vfxIntensity} />}
      </span>
      {imageTheme && <AvatarThemeLayer theme={imageTheme} effect={imageEffect} />}
    </span>
  );
};

export default React.memo(AvatarRenderer);
