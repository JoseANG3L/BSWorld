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
  'motion-phase': 'Fase espectral'
};

export const MOTION_IMAGE_EFFECTS = {
  'motion-breathe': {
    duration: 4,
    full: {
      transform: ['scale(1)', 'scale(1.12)', 'scale(1)'],
      filter: ['brightness(1) saturate(1)', 'brightness(1.12) saturate(1.2)', 'brightness(1) saturate(1)']
    },
    compact: {
      transform: ['scale(1)', 'scale(1.07)', 'scale(1)'],
      filter: ['brightness(1)', 'brightness(1.07)', 'brightness(1)']
    }
  },
  'motion-float': {
    duration: 5.5,
    full: { transform: ['translateY(3%) scale(1.1)', 'translateY(-4%) scale(1.1)', 'translateY(3%) scale(1.1)'] },
    compact: { transform: ['translateY(1.5%) scale(1.06)', 'translateY(-2%) scale(1.06)', 'translateY(1.5%) scale(1.06)'] }
  },
  'motion-tilt': {
    duration: 5,
    full: { transform: ['rotate(-7deg) scale(1.07)', 'rotate(7deg) scale(1.07)', 'rotate(-7deg) scale(1.07)'] },
    compact: { transform: ['rotate(-3deg) scale(1.04)', 'rotate(3deg) scale(1.04)', 'rotate(-3deg) scale(1.04)'] }
  },
  'motion-chroma': {
    duration: 7,
    full: { filter: ['hue-rotate(0deg) saturate(1.12)', 'hue-rotate(45deg) saturate(1.35)', 'hue-rotate(-30deg) saturate(1.2)', 'hue-rotate(0deg) saturate(1.12)'] },
    compact: { filter: ['hue-rotate(0deg)', 'hue-rotate(24deg) saturate(1.15)', 'hue-rotate(-18deg)', 'hue-rotate(0deg)'] }
  },
  'motion-gel': {
    duration: 4,
    full: { transform: ['scale(1.02,1.04)', 'scale(1.14,1.02)', 'scale(1.02,1.14)', 'scale(1.02,1.04)'] },
    compact: { transform: ['scale(1.02)', 'scale(1.07,1.01)', 'scale(1.01,1.07)', 'scale(1.02)'] }
  },
  'motion-focus': {
    duration: 6,
    full: {
      transform: ['scale(1.01)', 'scale(1.14)', 'scale(1.01)'],
      filter: ['blur(.4px) contrast(1)', 'blur(0px) contrast(1.16)', 'blur(.4px) contrast(1)']
    },
    compact: {
      transform: ['scale(1.01)', 'scale(1.08)', 'scale(1.01)'],
      filter: ['contrast(1)', 'contrast(1.1)', 'contrast(1)']
    }
  },
  'motion-depth': {
    duration: 6.5,
    full: { transform: ['perspective(180px) rotateY(-13deg) rotateX(5deg) scale(1.13)', 'perspective(180px) rotateY(13deg) rotateX(-5deg) scale(1.13)', 'perspective(180px) rotateY(-13deg) rotateX(5deg) scale(1.13)'] },
    compact: { transform: ['perspective(100px) rotateY(-7deg) scale(1.07)', 'perspective(100px) rotateY(7deg) scale(1.07)', 'perspective(100px) rotateY(-7deg) scale(1.07)'] }
  },
  'motion-phase': {
    duration: 7,
    full: {
      transform: ['scale(1.04) skewX(0deg)', 'scale(1.12) skewX(-5deg)', 'scale(1.12) skewX(5deg)', 'scale(1.04) skewX(0deg)'],
      filter: ['hue-rotate(0deg) saturate(1.15)', 'hue-rotate(35deg) saturate(1.4)', 'hue-rotate(-35deg) saturate(1.3)', 'hue-rotate(0deg) saturate(1.15)']
    },
    compact: {
      transform: ['scale(1.02)', 'scale(1.06) skewX(-2deg)', 'scale(1.06) skewX(2deg)', 'scale(1.02)'],
      filter: ['hue-rotate(0deg)', 'hue-rotate(18deg)', 'hue-rotate(-18deg)', 'hue-rotate(0deg)']
    }
  }
};

export function getFrameImageEffect(frame) {
  return frame?.image_effect && Object.hasOwn(IMAGE_EFFECT_LABELS, frame.image_effect)
    ? frame.image_effect : null;
}
