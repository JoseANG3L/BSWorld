import { Circle, Palette, Sparkles, WandSparkles } from 'lucide-react';
import { FRAME_IMAGE_THEMES, FRAME_THEME_UPDATES, LEGACY_IMAGE_THEMES } from './frameThemes.js';

export const FRAME_EFFECT_OPTIONS = [
  { id: 'static', label: 'Marco estático', icon: Circle },
  { id: 'border', label: 'Borde animado', icon: Sparkles },
  { id: 'image', label: 'Imagen animada', icon: WandSparkles, iconClassName: 'text-primary-600 dark:text-primary-400' },
  { id: 'theme', label: 'Temáticos', icon: Palette, iconClassName: 'text-amber-600 dark:text-amber-400' },
];

export const IMAGE_EFFECT_LABELS = {
  pulse: 'Pulso de color',
  orbit: 'Reflejo orbital',
  flame: 'Resplandor de fuego',
  frost: 'Escarcha',
  galaxy: 'Polvo estelar',
  solar: 'Luz dorada',
  lightning: 'Destello eléctrico',
  prism: 'Reflejo iridiscente',
  aurora: 'Aurora de color',
  blossom: 'Pétalos de luz',
  vortex: 'Vórtice',
  eclipse: 'Luz y sombra',
  runes: 'Runas luminosas',
  phoenix: 'Llama ascendente',
  constellation: 'Estrellas',
  glitch: 'Distorsión digital',
  'motion-breathe': 'Respiración',
  'motion-float': 'Flotación',
  'motion-tilt': 'Balanceo',
  'motion-chroma': 'Cambio cromático',
  'motion-gel': 'Elasticidad',
  'motion-focus': 'Enfoque dinámico',
  'motion-depth': 'Paralaje 3D',
  ...Object.fromEntries(Object.entries(FRAME_IMAGE_THEMES).map(([id, theme]) => [id, theme.label]))
};

export const MOTION_IMAGE_EFFECTS = {
  'motion-breathe': {
    duration: 3.2,
    full: {
      transform: ['scale(1)', 'scale(1.24)', 'scale(1)'],
      filter: ['brightness(1) saturate(1)', 'brightness(1.17) saturate(1.35)', 'brightness(1) saturate(1)']
    },
    compact: {
      transform: ['scale(1)', 'scale(1.08)', 'scale(1)'],
      filter: ['brightness(1)', 'brightness(1.12)', 'brightness(1)']
    }
  },
  'motion-float': {
    duration: 4.5,
    full: { transform: ['translate(-4%, 6%) scale(1.24)', 'translate(4%, 0%) scale(1.24)', 'translate(-2%, -7%) scale(1.24)', 'translate(-4%, 6%) scale(1.24)'] },
    compact: { transform: ['translate(-1%, 2%) scale(1.08)', 'translate(1.5%, 0%) scale(1.08)', 'translate(-.5%, -2%) scale(1.08)', 'translate(-1%, 2%) scale(1.08)'] }
  },
  'motion-tilt': {
    duration: 3.8,
    full: { transform: ['rotate(-14deg) scale(1.12)', 'rotate(0deg) scale(1.22)', 'rotate(14deg) scale(1.12)', 'rotate(-14deg) scale(1.12)'] },
    compact: { transform: ['rotate(-4deg) scale(1.04)', 'rotate(0deg) scale(1.08)', 'rotate(4deg) scale(1.04)', 'rotate(-4deg) scale(1.04)'] }
  },
  'motion-chroma': {
    duration: 4.8,
    full: {
      transform: ['scale(1.04)', 'scale(1.15) rotate(-4deg)', 'scale(1.15) rotate(4deg)', 'scale(1.04)'],
      filter: ['hue-rotate(0deg) saturate(1.12)', 'hue-rotate(75deg) saturate(1.5)', 'hue-rotate(-55deg) saturate(1.35)', 'hue-rotate(0deg) saturate(1.12)']
    },
    compact: {
      transform: ['scale(1.02)', 'scale(1.06) rotate(-1deg)', 'scale(1.06) rotate(1deg)', 'scale(1.02)'],
      filter: ['hue-rotate(0deg)', 'hue-rotate(45deg) saturate(1.25)', 'hue-rotate(-35deg) saturate(1.16)', 'hue-rotate(0deg)']
    }
  },
  'motion-gel': {
    duration: 3.1,
    full: { transform: ['scale(1.06,1.24)', 'scale(1.27,1.06)', 'scale(1.08,1.27)', 'scale(1.06,1.24)'] },
    compact: { transform: ['scale(1.02,1.07)', 'scale(1.08,1.02)', 'scale(1.02,1.08)', 'scale(1.02,1.07)'] }
  },
  'motion-focus': {
    duration: 4.3,
    full: {
      transform: ['scale(1.02)', 'scale(1.26)', 'scale(1.02)'],
      filter: ['blur(.65px) contrast(1) brightness(1)', 'blur(0px) contrast(1.22) brightness(1.08)', 'blur(.65px) contrast(1) brightness(1)']
    },
    compact: {
      transform: ['scale(1.02)', 'scale(1.08)', 'scale(1.02)'],
      filter: ['contrast(1) brightness(1)', 'contrast(1.17) brightness(1.06)', 'contrast(1) brightness(1)']
    }
  },
  'motion-depth': {
    duration: 4.7,
    full: { transform: ['perspective(320px) rotateY(-7deg) rotateX(2deg) scale(1.08)', 'perspective(320px) rotateY(0deg) rotateX(-2deg) scale(1.04)', 'perspective(320px) rotateY(7deg) rotateX(2deg) scale(1.08)', 'perspective(320px) rotateY(-7deg) rotateX(2deg) scale(1.08)'] },
    compact: { transform: ['perspective(160px) rotateY(-2deg) rotateX(1deg) scale(1.03)', 'perspective(160px) rotateY(0deg) rotateX(-1deg) scale(1.02)', 'perspective(160px) rotateY(2deg) rotateX(1deg) scale(1.03)', 'perspective(160px) rotateY(-2deg) rotateX(1deg) scale(1.03)'] }
  }
};

export function getFrameImageEffect(frame) {
  if (!frame?.rarity || frame.rarity === 'common') return null;
  if (Object.hasOwn(FRAME_THEME_UPDATES, frame.id)) return FRAME_THEME_UPDATES[frame.id];
  const effect = Object.hasOwn(LEGACY_IMAGE_THEMES, frame.image_effect)
    ? LEGACY_IMAGE_THEMES[frame.image_effect] : frame.image_effect;
  return effect && Object.hasOwn(IMAGE_EFFECT_LABELS, effect) ? effect : null;
}

export function getFrameEffectType(frame) {
  if (!frame?.rarity || frame.rarity === 'common') return 'static';
  const effect = getFrameImageEffect(frame);
  if (effect && Object.hasOwn(FRAME_IMAGE_THEMES, effect)) return 'theme';
  return effect ? 'image' : 'border';
}

export function getFrameThemeCategory(frame) {
  const effect = getFrameImageEffect(frame);
  const theme = effect && FRAME_IMAGE_THEMES[effect];
  return theme ? theme.category ?? 'other' : null;
}
