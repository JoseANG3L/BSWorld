import { autoDetectRenderer, Container } from 'pixi.js';
import { AVATAR_VFX_TILE_SIZE, createAvatarVfxScene, getAvatarVfxTextures } from './avatarVfxScene';

const TILE = AVATAR_VFX_TILE_SIZE;
let rendererPromise;

function getRenderer() {
  rendererPromise ??= createRenderer().catch(() => null);
  return rendererPromise;
}

async function createRenderer() {
  // One offscreen GPU canvas serves every visible avatar, regardless of UI nesting.
  const renderer = await autoDetectRenderer({
    preference: ['webgl'], width: TILE, height: TILE, resolution: 1,
    backgroundAlpha: 0, antialias: false, preserveDrawingBuffer: true,
    powerPreference: 'low-power',
  });
  const stage = new Container({ eventMode: 'none' });
  const groups = new Map();
  const playing = new Set();
  const targets = new Map();
  let largeTargets = 0;
  let rowSize = 1;
  let layoutDirty = true;
  let frameRequest = 0;
  let lastRender = -Infinity;
  let suspended = false;
  let failed = false;

  function showFallback() {
    for (const target of targets.values()) {
      target.lastCopy = -Infinity;
      delete target.layer.dataset.vfxEngine;
    }
  }

  function stop() {
    if (frameRequest) cancelAnimationFrame(frameRequest);
    frameRequest = 0;
  }

  function schedule() {
    if (!frameRequest && playing.size && !suspended && !failed) {
      frameRequest = requestAnimationFrame(draw);
    }
  }

  renderer.canvas.addEventListener('webglcontextlost', () => {
    suspended = true;
    stop();
    showFallback();
  });
  renderer.canvas.addEventListener('webglcontextrestored', () => {
    suspended = false;
    lastRender = -Infinity;
    schedule();
  });

  function layout() {
    // Grow in blocks to avoid resizing the GPU surface as users scroll.
    const columns = Math.min(8, Math.ceil(Math.sqrt(playing.size)));
    const neededRows = Math.ceil(playing.size / columns);
    if (renderer.width < columns * TILE || renderer.height < neededRows * TILE) {
      const width = Math.max(columns * TILE, renderer.width);
      const height = Math.max(neededRows * TILE, renderer.height);
      renderer.resize(width, height);
    }
    rowSize = Math.floor(renderer.width / TILE);

    let index = 0;
    for (const group of playing) {
      group.x = (index % rowSize) * TILE;
      group.y = Math.floor(index / rowSize) * TILE;
      group.scene.container.position.set(group.x, group.y);
      index++;
    }
    layoutDirty = false;
  }

  function draw(timestamp) {
    frameRequest = 0;
    if (!playing.size || suspended || failed) return;

    // Use 60 Hz for ordinary pages and reduce the update rate for dense grids.
    const interval = playing.size > 20 || !largeTargets ? 1000 / 30 : 1000 / 60;
    if (timestamp - lastRender < interval - .5) {
      schedule();
      return;
    }
    lastRender = timestamp;

    try {
      if (layoutDirty) layout();
      const seconds = timestamp / 1000;
      for (const group of playing) group.scene.update(seconds);
      renderer.render({ container: stage });

      for (const group of playing) {
        for (const target of group.active) {
          const { canvas, context } = target;
          // Small avatars can share the same GPU frames while updating their copies at 30 Hz.
          if (!target.large && timestamp - target.lastCopy < 1000 / 30 - .5) continue;
          context.drawImage(renderer.canvas, group.x, group.y, TILE, TILE, 0, 0, canvas.width, canvas.height);
          if (target.lastCopy === -Infinity) target.layer.dataset.vfxEngine = 'pixi';
          target.lastCopy = timestamp;
        }
      }
    } catch {
      failed = true;
      showFallback();
      return;
    }
    schedule();
  }

  // Keep the scene between bursts but render only groups with active copies.
  function setPlaying(target, enabled) {
    const group = target.group;
    if (group.active.has(target) === enabled) return;
    if (target.large) largeTargets += enabled ? 1 : -1;
    if (enabled) group.active.add(target);
    else group.active.delete(target);
    if (playing.has(group) !== Boolean(group.active.size)) {
      if (enabled) playing.add(group);
      else playing.delete(group);
      group.scene.container.visible = enabled;
      layoutDirty = true;
    }
    if (enabled) schedule();
    else if (!playing.size) {
      stop();
      lastRender = -Infinity;
    }
  }

  function remove(target) {
    if (targets.get(target.layer) !== target) return;
    setPlaying(target, false);
    targets.delete(target.layer);
    delete target.layer.dataset.vfxEngine;
    target.canvas.remove();
    const group = target.group;
    if (--group.references === 0) {
      stage.removeChild(group.scene.container);
      group.scene.container.destroy({ children: true });
      groups.delete(group.key);
    }
  }

  function register(layer, options, textures) {
    if (failed) return;
    const canvas = document.createElement('canvas');
    canvas.className = 'profile-vfx-canvas';
    canvas.width = canvas.height = options.size === 'compact' ? 64 : TILE;
    const context = canvas.getContext('2d');
    if (!context) return;
    context.globalCompositeOperation = 'copy';

    const previous = targets.get(layer);
    if (previous) remove(previous);

    const key = JSON.stringify([options.effect, options.variant, options.primary, options.secondary, options.accent, options.intensity]);
    let group = groups.get(key);
    if (!group) {
      const scene = createAvatarVfxScene(options, textures);
      scene.container.visible = false;
      group = { key, scene, active: new Set(), references: 0, x: 0, y: 0 };
      groups.set(key, group);
      stage.addChild(scene.container);
    }

    const target = { layer, canvas, context, group, large: canvas.width > 64, lastCopy: -Infinity };
    layer.appendChild(canvas);
    group.references++;
    targets.set(layer, target);
    return {
      setPlaying: enabled => setPlaying(target, enabled),
      dispose: () => remove(target),
    };
  }

  return { register };
}

export async function registerAvatarVfx(layer, options, signal) {
  const renderer = await getRenderer();
  if (!renderer || signal.aborted) return;
  const textures = await getAvatarVfxTextures(options.effect);
  if (signal.aborted) return;
  return renderer.register(layer, options, textures);
}
