import { Assets, Container, Graphics, Particle, ParticleContainer, Rectangle, Sprite, Texture } from 'pixi.js';

const TILE = 128;
const HALF = TILE / 2;
const TAU = Math.PI * 2;
const SHEET_FRAME = 80;
const FRAME_COUNT = 120;
const sheetPaths = import.meta.glob('../assets/frame-vfx/*.webp', { eager: true, query: '?url', import: 'default' });

const presets = {
  impact: { duration: 2, motion: 'burst', texture: 'streak', count: 24 },
  fire: { duration: 3, motion: 'rise', texture: 'streak', count: 24 },
  spark: { duration: 2.5, motion: 'burst', texture: 'star', count: 18 },
  snow: { duration: 4, motion: 'snow', texture: 'star', count: 20 },
  portal: { duration: 4, motion: 'spiral', texture: 'glow', count: 20 },
  lightning: { duration: 3.6, motion: 'electric', texture: 'streak', count: 20 },
  energy: { duration: 2, motion: 'electric', texture: 'streak', count: 24 },
  slash: { duration: 2, motion: 'sweep', texture: 'streak', count: 24 },
  ribbon: { duration: 2.4, motion: 'wave', texture: 'glow', count: 20 },
  sigil: { duration: 3, motion: 'glyph', texture: 'star', count: 16 },
  water: { duration: 2, motion: 'splash', texture: 'drop', count: 24 },
};

const sheets = new Map();
let particleTextures;

const fract = x => x - Math.floor(x);
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = x => 1 - (1 - x) ** 3;
const random = index => fract(Math.sin((index + 1) * 87.323) * 43758.5453);

function mixColor(a, b, t) {
  const channel = shift => Math.round(lerp((a >> shift) & 255, (b >> shift) & 255, t));
  return (channel(16) << 16) | (channel(8) << 8) | channel(0);
}

function hex(value, fallback) {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)
    ? Number.parseInt(value.slice(1), 16) : fallback;
}

export function getAvatarVfxTextures(effect) {
  if (!presets[effect]) return Promise.reject(new Error('Unknown avatar effect'));

  if (!sheets.has(effect)) {
    const path = sheetPaths[`../assets/frame-vfx/${effect}.webp`];
    const loading = Assets.load(path).then(texture => Array.from({ length: FRAME_COUNT }, (_, index) =>
      new Texture({ source: texture.source, frame: new Rectangle(
        (index % 12) * SHEET_FRAME, Math.floor(index / 12) * SHEET_FRAME, SHEET_FRAME, SHEET_FRAME
      ) })
    )).catch(error => {
      sheets.delete(effect);
      throw error;
    });
    sheets.set(effect, loading);
  }
  return sheets.get(effect);
}

function getParticleTextures() {
  if (particleTextures) return particleTextures;

  const canvas = document.createElement('canvas');
  const cell = 48;
  canvas.width = cell * 4;
  canvas.height = cell;
  const ctx = canvas.getContext('2d');

  const draw = (column, shape) => {
    ctx.save();
    ctx.translate(column * cell + cell / 2, cell / 2);
    const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, 22);
    glow.addColorStop(0, 'rgba(255,255,255,.9)');
    glow.addColorStop(.25, 'rgba(255,255,255,.55)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-24, -24, 48, 48);
    ctx.fillStyle = '#fff';
    shape(ctx);
    ctx.restore();
  };

  draw(0, context => {
    context.beginPath(); context.arc(0, 0, 5, 0, TAU); context.fill();
  });
  draw(1, context => {
    context.beginPath();
    context.moveTo(-20, 0); context.quadraticCurveTo(6, -7, 20, 0);
    context.quadraticCurveTo(6, 7, -20, 0); context.fill();
  });
  draw(2, context => {
    context.beginPath();
    for (let i = 0; i < 8; i++) {
      const angle = i * Math.PI / 4;
      const radius = i % 2 ? 4 : 18;
      const x = Math.cos(angle) * radius, y = Math.sin(angle) * radius;
      if (i === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    }
    context.closePath(); context.fill();
  });
  draw(3, context => {
    context.beginPath();
    context.moveTo(18, 0); context.quadraticCurveTo(-15, -15, -11, 0);
    context.quadraticCurveTo(-15, 15, 18, 0); context.fill();
  });

  const sheet = Texture.from(canvas);
  particleTextures = Object.fromEntries(['glow', 'streak', 'star', 'drop'].map((name, index) => [name,
    new Texture({ source: sheet.source, frame: new Rectangle(index * cell, 0, cell, cell) })
  ]));
  return particleTextures;
}

function spritePair(container, textures, x, y, scale, phase, rotation = 0) {
  const sprites = [new Sprite(textures[0]), new Sprite(textures[1])];
  for (const sprite of sprites) {
    sprite.anchor.set(.5);
    sprite.position.set(x, y);
    sprite.scale.set(TILE / SHEET_FRAME * scale);
    sprite.rotation = rotation;
    sprite.blendMode = 'add';
    container.addChild(sprite);
  }
  return { sprites, phase };
}

// Particles follow continuous paths instead of being part of the prerecorded frames.
// All coordinates are normalized to the tile so the same effect scales to any avatar.
const trajectories = {
  burst: (seed, p) => ({ angle: seed.angle + .16 * p, spread: easeOut(p), rotation: seed.angle }),
  rise: (seed, p) => ({ angle: seed.angle - .85 * p + .12 * Math.sin(p * TAU + seed.angle), spread: easeOut(p), rotation: -Math.PI / 2 }),
  snow: (seed, p) => ({ angle: seed.angle + .66 * p + .17 * Math.sin(p * TAU), spread: .3 + .5 * seed.offset, rotation: seed.angle + p }),
  spiral: (seed, p) => ({ angle: seed.angle + TAU * p, spread: .25 + .75 * Math.sin(p * Math.PI), rotation: seed.angle + TAU * p }),
  electric: (seed, p) => ({ angle: seed.angle + .28 * Math.sin(p * TAU), spread: .25 + .7 * easeOut(p), rotation: seed.angle + .65 * Math.sin(p * TAU * 2) }),
  sweep: (seed, p) => ({ angle: seed.angle + 1.25 * easeOut(p), spread: .35 + .65 * p, rotation: seed.angle + 1.25 * p + Math.PI / 2 }),
  wave: (seed, p) => ({ angle: seed.angle + 1.1 * p, spread: .5 + .35 * Math.sin(p * TAU + seed.angle), rotation: seed.angle + p }),
  glyph: (seed, p) => ({ angle: seed.angle + TAU * p, spread: .64 + .15 * seed.offset, rotation: seed.angle - TAU * p }),
  splash: (seed, p) => ({ angle: seed.angle + .45 * p, spread: .45 + .55 * Math.sin(p * Math.PI), rotation: seed.angle + .4 * p }),
};

// Effects crossing a portrait follow directed paths, while border effects stay on the ring.
const portraitTrajectories = {
  rise: (seed, p) => ({
    x: (seed.offset - .5) * 1.5 + .14 * Math.sin(p * TAU + seed.angle),
    y: 1 - 2 * p,
    rotation: -Math.PI / 2,
  }),
  snow: (seed, p) => ({
    x: (seed.offset - .5) * 1.6 + .12 * Math.sin(p * TAU + seed.angle),
    y: -1 + 2 * p,
    rotation: seed.angle + p,
  }),
  sweep: (seed, p) => ({
    x: -1.05 + 2.1 * p,
    y: (seed.offset - .5) * 1.5 - .65 * (p - .5),
    rotation: -.3,
  }),
  wave: (seed, p) => ({
    x: -1 + 2 * p,
    y: (seed.offset - .5) * 1.25 + .23 * Math.sin(p * TAU + seed.angle),
    rotation: .3 * Math.cos(p * TAU + seed.angle),
  }),
};

function createParticles(container, preset, palette, variant, intensity) {
  const texture = getParticleTextures()[preset.texture];
  const particles = new ParticleContainer({
    texture,
    dynamicProperties: { position: true, rotation: true, vertex: true, color: true },
  });
  particles.blendMode = 'add';
  container.addChild(particles);
  const count = Math.max(1, Math.round(preset.count * intensity));
  const seeds = Array.from({ length: count }, (_, index) => {
    const particle = new Particle({
      texture, anchorX: .5, anchorY: .5,
      tint: mixColor(palette.accent, palette.secondary, random(index + 17)),
      alpha: 0,
    });
    particles.addParticle(particle);
    return {
      particle, angle: TAU * index / count + random(index + 32) * .28,
      phase: random(index + 4), offset: random(index + 61),
      speed: .8 + random(index + 18) * .6, size: .045 + random(index + 77) * .08,
    };
  });
  const trajectory = trajectories[preset.motion];
  const portraitTrajectory = variant === 'portrait' ? portraitTrajectories[preset.motion] : null;
  const inner = variant === 'border' ? .72 : .08;
  const outer = .95;

  return time => {
    for (const seed of seeds) {
      const { particle } = seed;
      const phase = fract(time / preset.duration * seed.speed + seed.phase);
      const envelope = Math.sin(Math.PI * phase);
      if (portraitTrajectory) {
        const path = portraitTrajectory(seed, phase);
        particle.x = HALF * (1 + path.x);
        particle.y = HALF * (1 + path.y);
        particle.rotation = path.rotation;
      } else {
        const path = trajectory(seed, phase);
        const radius = HALF * lerp(inner, outer, path.spread);
        particle.x = HALF + Math.cos(path.angle) * radius;
        particle.y = HALF + Math.sin(path.angle) * radius;
        particle.rotation = path.rotation;
      }
      particle.alpha = .78 * envelope;
      particle.scaleX = seed.size * (.7 + .65 * envelope) * (preset.texture === 'streak' ? 1.6 : 1);
      particle.scaleY = seed.size * (.7 + .5 * envelope);
    }
  };
}

export function createAvatarVfxScene(options, textures) {
  const preset = presets[options.effect];
  const palette = {
    primary: hex(options.primary, 0x6366f1),
    secondary: hex(options.secondary, 0x818cf8),
    accent: hex(options.accent, 0xe0e7ff),
  };
  const container = new Container({ eventMode: 'none' });
  const isBorder = options.variant === 'border';
  const doubleSpark = isBorder && options.effect === 'spark';
  const extraSize = !isBorder && ['fire', 'portal'].includes(options.effect);
  const pairs = doubleSpark
    ? [spritePair(container, textures, 98, 28, .55, 0), spritePair(container, textures, 30, 100, .55, .5, Math.PI)]
    : [spritePair(container, textures, HALF, HALF, extraSize ? 1.12 : 1, 0)];
  const animateParticles = createParticles(container, preset, palette, options.variant, options.intensity ?? 1);
  const clip = new Graphics().rect(0, 0, TILE, TILE).fill(0xffffff);
  container.addChild(clip);
  container.mask = clip;

  function update(time) {
    const phase = time / preset.duration;
    const glow = .5 + .5 * Math.sin(phase * TAU);
    const tint = mixColor(mixColor(palette.primary, palette.secondary, .85), palette.accent, .3 + glow * .35);

    for (const pair of pairs) {
      const frame = fract(phase + pair.phase) * FRAME_COUNT;
      const index = Math.floor(frame);
      const blend = frame - index;
      pair.sprites[0].texture = textures[index];
      pair.sprites[0].tint = tint;
      pair.sprites[0].alpha = (1 - blend) * .9;
      pair.sprites[1].texture = textures[(index + 1) % FRAME_COUNT];
      pair.sprites[1].tint = tint;
      pair.sprites[1].alpha = blend * .9;
    }
    animateParticles(time);
  }

  return { container, update };
}

export { TILE as AVATAR_VFX_TILE_SIZE };
