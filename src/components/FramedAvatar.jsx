import { clsx } from 'clsx';
import AvatarRenderer from './AvatarRenderer';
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

// Only the profile header follows changes to the equipped frame.
export function ProfileAvatar({ userId, initialFrame, ...props }) {
  const equipped = useAvatarFrame(userId);
  return <FramedAvatar {...props} frame={equipped === undefined ? initialFrame : equipped} animateFrame />;
}

export default function FramedAvatar({ avatar, name, className, frame, animateFrame = false }) {
  const rarity = frame ? getFrameRarity(frame) : null;
  const imageEffect = getFrameImageEffect(frame);
  const imageTheme = imageEffect && FRAME_IMAGE_THEMES[imageEffect];
  const animated = Boolean(animateFrame && rarity && rarity.id !== 'common');
  const vfxIntensity = animated ? rarity.vfxIntensity : 0;
  const borderVfx = !imageTheme && vfxIntensity > 0 && BORDER_VFX[frame.effect];
  const portraitVfx = !imageTheme && vfxIntensity > 0 && imageEffect && PORTRAIT_VFX[imageEffect];
  const pictureRef = useAvatarImageMotion(imageEffect, 'large', animated);
  const usesMotion = animated && imageEffect && Object.hasOwn(MOTION_IMAGE_EFFECTS, imageEffect);
  return (
    <div className={clsx('relative isolate block shrink-0 rounded-full', frame && 'profile-avatar-frame', className)}
      data-frame-id={frame?.id} data-frame-effect={frame?.effect} data-frame-rarity={rarity?.id} data-frame-size="large"
      data-frame-animated={animated ? '' : undefined}
      data-image-effect={imageEffect || undefined} data-image-engine={usesMotion ? 'motion' : undefined}
      data-image-theme={imageTheme ? imageEffect : undefined}
      style={frame ? {
        '--frame-primary': frame.color_primary,
        '--frame-secondary': frame.color_secondary,
        '--frame-accent': frame.color_accent,
        '--frame-vfx-intensity': vfxIntensity,
      } : undefined}>
      {frame && <span className="profile-frame-effects" aria-hidden="true">
        <span className="profile-frame-halo" />
        <span className="profile-frame-ring" />
        {borderVfx && <AvatarVfxLayer effect={borderVfx} variant="border" size="large" frame={frame} intensity={vfxIntensity} />}
        <span className="profile-frame-detail" />
        <span className="profile-frame-particles" />
      </span>}
      <span className="profile-frame-image relative z-[1] block h-full w-full overflow-hidden rounded-full shadow-lg">
        <span ref={pictureRef} className="profile-frame-picture block h-full w-full">
          <AvatarRenderer avatar={avatar} name={name} />
        </span>
        {portraitVfx && <AvatarVfxLayer effect={portraitVfx} variant="portrait" size="large" frame={frame} intensity={vfxIntensity} />}
      </span>
      {imageTheme && <AvatarThemeLayer theme={imageTheme} effect={imageEffect} />}
    </div>
  );
}
