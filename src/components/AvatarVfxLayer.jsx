import { useEffect, useRef } from 'react';
import { watchAvatarAnimation } from '../utils/avatarAnimationVisibility';

let rendererImport;
const pending = new Set();
let warmupTimer;

// Prepare both profile layers during the initial pause.
function queueWarmup(prepare) {
  pending.add(prepare);
  warmupTimer ??= setTimeout(() => {
    warmupTimer = undefined;
    for (const load of pending) load();
    pending.clear();
  }, 250);
}

function cancelWarmup(prepare) {
  if (pending.delete(prepare) && !pending.size) {
    clearTimeout(warmupTimer);
    warmupTimer = undefined;
  }
}

function loadRenderer() {
  rendererImport ??= import('../services/avatarVfxRenderer').catch(error => {
    rendererImport = undefined;
    throw error;
  });
  return rendererImport;
}

export default function AvatarVfxLayer({ effect, variant, size, frame, intensity = 1 }) {
  const layerRef = useRef(null);
  const { color_primary: primary, color_secondary: secondary, color_accent: accent } = frame;

  useEffect(() => {
    const layer = layerRef.current;
    const avatar = layer?.closest('.profile-avatar-frame');
    if (!avatar) return;

    let playing = false;
    let request;
    let target;

    const prepare = async () => {
      if (target || request) return;
      const current = new AbortController();
      request = current;
      try {
        const { registerAvatarVfx } = await loadRenderer();
        if (current.signal.aborted) return;
        const options = { effect, variant, primary, secondary, accent, intensity, size };
        const registration = await registerAvatarVfx(layer, options, current.signal);
        if (current.signal.aborted) {
          registration?.dispose();
          return;
        }
        target = registration;
        target?.setPlaying(playing);
      } catch {
        // Keep the CSS sprite when WebGL or the texture is unavailable.
      } finally {
        if (request === current) request = undefined;
      }
    };

    const release = () => {
      cancelWarmup(prepare);
      request?.abort();
      request = undefined;
      target?.dispose();
      target = undefined;
    };

    const unobserve = watchAvatarAnimation(avatar, phase => {
      if (phase === 'fading') return;
      playing = phase === 'playing';
      if (phase === 'off') {
        release();
      } else if (target) {
        target.setPlaying(playing);
      } else if (playing) {
        cancelWarmup(prepare);
        void prepare();
      } else if (!request) {
        queueWarmup(prepare);
      }
    });

    return () => {
      release();
      unobserve();
    };
  }, [effect, variant, size, primary, secondary, accent, intensity]);

  return (
    <span ref={layerRef} className={variant === 'border' ? 'profile-frame-vfx' : 'profile-portrait-vfx'}
      data-avatar-vfx={effect} aria-hidden="true" />
  );
}
