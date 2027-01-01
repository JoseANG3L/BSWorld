import { useEffect, useRef } from 'react';
import { MOTION_IMAGE_EFFECTS } from '../config/frameImageEffects';
import { FRAME_FADE_MS, watchAvatarAnimation } from '../utils/avatarAnimationVisibility';

const fadeEasing = 'cubic-bezier(0.4, 0, 0.2, 1)';

export default function useAvatarImageMotion(effect, size, animated) {
  const pictureRef = useRef(null);

  useEffect(() => {
    if (!animated) return;
    const element = pictureRef.current;
    const avatar = element?.closest('.profile-avatar-frame');
    if (!avatar) return;

    const preset = Object.hasOwn(MOTION_IMAGE_EFFECTS, effect) ? MOTION_IMAGE_EFFECTS[effect] : null;
    let motion;
    let transition;

    function reset() {
      transition?.cancel();
      motion?.cancel();
      transition = motion = undefined;
    }

    avatar.style.setProperty('--frame-fade', `${FRAME_FADE_MS}ms ${fadeEasing}`);
    const unobserve = watchAvatarAnimation(avatar, phase => {
      // Themed ornaments animate independently. Only cinema grades the photo.
      if (!effect || (avatar.dataset.imageTheme && effect !== 'theme-cinema')) return;
      if (phase === 'off' || phase === 'idle') {
        reset();
        return;
      }
      if (!element.animate) {
        if (preset) avatar.dataset.imageMotionFallback = '';
        return;
      }

      if (phase === 'playing' && preset) {
        const frames = size === 'compact' ? preset.compact : preset.full;
        motion = element.animate({ ...frames, easing: 'ease-in-out' }, {
          duration: preset.duration * 1000,
          iterations: Infinity,
        });
      }
      // The empty keyframe follows the underlying CSS or Web Animation.
      const normal = { transform: 'none', filter: 'none' };
      const exiting = phase === 'fading';
      transition = element.animate(exiting ? [{}, normal] : [normal, {}], {
        duration: FRAME_FADE_MS, easing: fadeEasing, fill: exiting ? 'forwards' : 'none',
      });
    });

    return () => {
      unobserve();
      reset();
      avatar.style.removeProperty('--frame-fade');
      delete avatar.dataset.imageMotionFallback;
    };
  }, [effect, size, animated]);

  return pictureRef;
}
