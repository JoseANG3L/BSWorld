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
  const targets = new Map();
  let rowSize = 1;
  let layoutDirty = true;
  let frameRequest = 0;
  let lastRender = -Infinity;
  let suspended = false;
  let failed = false;

  const fallback = target => delete target.canvas.parentElement?.dataset.vfxEngine;

  function showFallback() {
    for (const target of targets.values()) fallback(target);
  }

  function stop() {
    if (frameRequest) cancelAnimationFrame(frameRequest);
    frameRequest = 0;
  }

  function schedule() {
    if (!frameRequest && groups.size && !suspended && !failed) {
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
    const columns = Math.min(8, Math.ceil(Math.sqrt(groups.size)));
    const neededRows = Math.ceil(groups.size / columns);
    if (renderer.width < columns * TILE || renderer.height < neededRows * TILE) {
      const width = Math.max(columns * TILE, renderer.width);
      const height = Math.max(neededRows * TILE, renderer.height);
      renderer.resize(width, height);
    }
    rowSize = Math.floor(renderer.width / TILE);

    let index = 0;
    for (const group of groups.values()) {
      group.x = (index % rowSize) * TILE;
      group.y = Math.floor(index / rowSize) * TILE;
      group.scene.container.position.set(group.x, group.y);
      index++;
    }
    layoutDirty = false;
  }

  function draw(timestamp) {
    frameRequest = 0;
    if (!groups.size || suspended || failed) return;

    // Use 60 Hz for ordinary pages and reduce the update rate for dense grids.
    const hasLargeAvatar = Array.from(targets.keys()).some(canvas => canvas.width > 64);
    const interval = groups.size > 20 || !hasLargeAvatar ? 1000 / 30 : 1000 / 60;
    if (timestamp - lastRender < interval - .5) {
      schedule();
      return;
    }
    lastRender = timestamp;

    try {
      if (layoutDirty) layout();
      const seconds = timestamp / 1000;
      for (const group of groups.values()) group.scene.update(seconds);
      renderer.render({ container: stage });

      for (const group of groups.values()) {
        for (const target of group.targets) {
          const { canvas, context } = target;
          // Small avatars can share the same GPU frames while updating their copies at 30 Hz.
          if (canvas.width <= 64 && timestamp - target.lastCopy < 1000 / 30 - .5) continue;
          context.drawImage(renderer.canvas, group.x, group.y, TILE, TILE, 0, 0, canvas.width, canvas.height);
          target.lastCopy = timestamp;
          if (canvas.parentElement) canvas.parentElement.dataset.vfxEngine = 'pixi';
        }
      }
    } catch {
      failed = true;
      showFallback();
      return;
    }
    schedule();
  }

  function remove(target) {
    if (targets.get(target.canvas) !== target) return;
    targets.delete(target.canvas);
    fallback(target);
    const group = target.group;
    group.targets.delete(target);
    if (!group.targets.size) {
      stage.removeChild(group.scene.container);
      group.scene.container.destroy({ children: true });
      groups.delete(group.key);
      layoutDirty = true;
    }
    if (!groups.size) {
      stop();
      lastRender = -Infinity;
    }
  }

  function register(canvas, options, textures) {
    if (failed) return;
    const context = canvas.getContext('2d');
    if (!context) return;
    context.globalCompositeOperation = 'copy';

    const previous = targets.get(canvas);
    if (previous) remove(previous);

    const key = JSON.stringify([options.effect, options.variant, options.primary, options.secondary, options.accent, options.intensity]);
    let group = groups.get(key);
    if (!group) {
      const scene = createAvatarVfxScene(options, textures);
      group = { key, scene, targets: new Set(), x: 0, y: 0 };
      groups.set(key, group);
      stage.addChild(scene.container);
      layoutDirty = true;
    }

    const target = { canvas, context, group, lastCopy: -Infinity };
    group.targets.add(target);
    targets.set(canvas, target);
    schedule();
    return () => remove(target);
  }

  return { register };
}

export async function registerAvatarVfx(canvas, options, isActive) {
  const renderer = await getRenderer();
  if (!renderer || !isActive()) return;
  const textures = await getAvatarVfxTextures(options.effect);
  if (!isActive()) return;
  return renderer.register(canvas, options, textures);
}
