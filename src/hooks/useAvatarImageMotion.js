import { useEffect, useRef } from 'react';
import { MOTION_IMAGE_EFFECTS } from '../config/frameImageEffects';
import { watchAvatarAnimation } from '../utils/avatarAnimationVisibility';

let motionImport;

function loadMotion() {
  motionImport ??= import('motion/mini').catch(error => {
    motionImport = undefined;
    throw error;
  });
  return motionImport;
}

export default function useAvatarImageMotion(effect, size, hasFrame) {
  const pictureRef = useRef(null);

  useEffect(() => {
    const element = pictureRef.current;
    const avatar = element?.closest('.profile-avatar-frame');
    const preset = Object.hasOwn(MOTION_IMAGE_EFFECTS, effect) ? MOTION_IMAGE_EFFECTS[effect] : null;
    if (!element || !avatar || !hasFrame) return;

    let animation;
    let active = false;
    let loading = false;
    let disposed = false;

    const unobserve = watchAvatarAnimation(avatar, (isActive, reducedMotion) => {
      active = isActive;
      if (!preset) return;
      if (reducedMotion) {
        animation?.cancel();
        animation = undefined;
        return;
      }
      if (!active) {
        animation?.pause();
        return;
      }
      if (animation) {
        animation.play();
        return;
      }
      if (loading) return;

      loading = true;
      loadMotion().then(({ animate }) => {
        if (disposed || !active) return;
        animation = animate(element, size === 'compact' ? preset.compact : preset.full, {
          duration: preset.duration,
          ease: 'easeInOut',
          repeat: Infinity
        });
        delete avatar.dataset.imageMotionFallback;
      }).catch(error => {
        if (disposed) return;
        avatar.dataset.imageMotionFallback = '';
        console.warn('No se pudo animar la imagen del avatar:', error);
      })
        .finally(() => { loading = false; });
    });
    return () => {
      disposed = true;
      unobserve();
      animation?.cancel();
      delete avatar.dataset.imageMotionFallback;
    };
  }, [effect, size, hasFrame]);

  return pictureRef;
}
