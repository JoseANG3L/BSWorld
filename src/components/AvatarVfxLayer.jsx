import { useEffect, useRef } from 'react';
import { watchAvatarAnimation } from '../utils/avatarAnimationVisibility';

let rendererImport;

function loadRenderer() {
  rendererImport ??= import('../services/avatarVfxRenderer').catch(error => {
    rendererImport = undefined;
    throw error;
  });
  return rendererImport;
}

export default function AvatarVfxLayer({ effect, variant, size, frame, intensity = 1 }) {
  const canvasRef = useRef(null);
  const { color_primary: primary, color_secondary: secondary, color_accent: accent } = frame;

  useEffect(() => {
    const canvas = canvasRef.current;
    const avatar = canvas?.closest('.profile-avatar-frame');
    if (!avatar) return;

    let active = false;
    let request = 0;
    let detach;

    const release = () => {
      request++;
      detach?.();
      detach = undefined;
    };

    const unobserve = watchAvatarAnimation(avatar, isActive => {
      if (isActive === active) return;
      active = isActive;
      if (!active) {
        release();
        return;
      }

      const currentRequest = ++request;
      const stillActive = () => active && currentRequest === request;
      loadRenderer().then(({ registerAvatarVfx }) => {
        if (!stillActive()) return;
        return registerAvatarVfx(canvas, { effect, variant, primary, secondary, accent, intensity }, stillActive);
      }).then(unregister => {
        if (stillActive()) detach = unregister;
        else unregister?.();
      }).catch(() => {
        // The CSS sprite remains available if the device cannot load the GPU engine.
      });
    });

    return () => {
      active = false;
      release();
      unobserve();
    };
  }, [effect, variant, size, primary, secondary, accent, intensity]);

  const pixels = size === 'compact' ? 64 : 128;

  return (
    <span className={variant === 'border' ? 'profile-frame-vfx' : 'profile-portrait-vfx'}
      data-avatar-vfx={effect} aria-hidden="true">
      <canvas ref={canvasRef} className="profile-vfx-canvas" width={pixels} height={pixels} />
    </span>
  );
}
