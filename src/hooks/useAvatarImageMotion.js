import { useEffect, useRef } from 'react';
import { MOTION_IMAGE_EFFECTS } from '../config/frameImageEffects';

let motionImport;
let visibilityObserver;
const visibilityListeners = new Map();

function loadMotion() {
  motionImport ??= import('motion/mini').catch(error => {
    motionImport = undefined;
    throw error;
  });
  return motionImport;
}

function observeVisibility(element, listener) {
  if (typeof IntersectionObserver === 'undefined') {
    listener(true);
    return () => {};
  }
  visibilityObserver ??= new IntersectionObserver(entries => {
    for (const entry of entries) visibilityListeners.get(entry.target)?.(entry.isIntersecting);
  }, { rootMargin: '40px' });
  visibilityListeners.set(element, listener);
  visibilityObserver.observe(element);
  return () => {
    visibilityObserver.unobserve(element);
    visibilityListeners.delete(element);
  };
}

export default function useAvatarImageMotion(effect, size) {
  const pictureRef = useRef(null);

  useEffect(() => {
    const element = pictureRef.current;
    const preset = Object.hasOwn(MOTION_IMAGE_EFFECTS, effect) ? MOTION_IMAGE_EFFECTS[effect] : null;
    if (!element || !preset) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let animation;
    let visible = false;
    let loading = false;
    let disposed = false;

    const canAnimate = () => !disposed && visible && !reducedMotion.matches && !document.hidden;

    const update = () => {
      if (disposed) return;
      if (reducedMotion.matches) {
        animation?.cancel();
        animation = undefined;
        return;
      }
      if (!canAnimate()) {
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
        if (!canAnimate()) return;
        animation = animate(element, size === 'compact' ? preset.compact : preset.full, {
          duration: preset.duration,
          ease: 'easeInOut',
          repeat: Infinity
        });
      }).catch(error => console.warn('No se pudo animar la imagen del avatar:', error))
        .finally(() => { loading = false; });
    };

    const unobserve = observeVisibility(element, isVisible => {
      visible = isVisible;
      update();
    });
    reducedMotion.addEventListener('change', update);
    document.addEventListener('visibilitychange', update);
    return () => {
      disposed = true;
      unobserve();
      reducedMotion.removeEventListener('change', update);
      document.removeEventListener('visibilitychange', update);
      animation?.cancel();
    };
  }, [effect, size]);

  return pictureRef;
}
