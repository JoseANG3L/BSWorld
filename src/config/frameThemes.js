import {
  Anchor, AudioLines, BookOpen, CandyCane, CircuitBoard, Clapperboard, Clock3, Compass, Cpu,
  Diamond, Droplet, Feather, Film, Fish, Flame, Gamepad2, Gem, Ghost, Gift, Headphones,
  Hourglass, Joystick, Leaf, MoonStar, Music2, Orbit, Shield, Skull, Snowflake, Sparkles, Star,
  Sun, Swords, TreePine, WandSparkles, Waves,
} from 'lucide-react';

export const FRAME_IMAGE_THEMES = {
  'theme-aurora': {
    label: 'Cortinas boreales',
    ornaments: [
      [Waves, 'upper-left', 'secondary', 'sway'], [Waves, 'lower-right', 'accent', 'sway'],
    ],
  },
  'theme-prism': {
    label: 'Facetas iridiscentes',
    ornaments: [
      [Gem, 'top', 'accent', 'glow'], [Diamond, 'left', 'secondary', 'twinkle'],
      [Diamond, 'right', 'accent', 'twinkle'], [Sparkles, 'bottom', 'primary', 'twinkle'],
    ],
  },
  'theme-quantum': {
    label: 'Anillos cuánticos',
    ornaments: [
      [Orbit, 'left', 'secondary', 'turn'], [Orbit, 'right', 'accent', 'turn'],
    ],
  },
  'theme-arcane': {
    label: 'Hechizo arcano',
    ornaments: [
      [BookOpen, 'bottom', 'accent', 'glow'], [WandSparkles, 'upper-right', 'secondary', 'sway'],
      [Sparkles, 'upper-left', 'accent', 'twinkle'],
    ],
  },
  'theme-cosmic': {
    label: 'Renacer estelar',
    ornaments: [
      [Star, 'top', 'accent', 'twinkle'], [Flame, 'bottom', 'secondary', 'rise'],
      [Sparkles, 'upper-left', 'secondary', 'twinkle'], [Sparkles, 'upper-right', 'accent', 'twinkle'],
    ],
  },
  'theme-seraph': {
    label: 'Plumas celestiales',
    ornaments: [
      [Sun, 'top', 'accent', 'glow'], [Feather, 'left', 'secondary', 'sway'],
      [Feather, 'right', 'accent', 'sway'],
    ],
  },
  'theme-circuit': {
    label: 'Circuitos digitales',
    ornaments: [
      [Cpu, 'top', 'accent', 'glow'], [CircuitBoard, 'bottom', 'secondary', 'signal'],
    ],
  },
  'theme-winter': {
    label: 'Copos de hielo',
    ornaments: [
      [Snowflake, 'top', 'accent', 'turn'], [Snowflake, 'lower-left', 'secondary', 'fall'],
      [Snowflake, 'lower-right', 'accent', 'fall'],
    ],
  },
  'theme-time': {
    label: 'Reloj dimensional',
    ornaments: [
      [Hourglass, 'top', 'accent', 'sway'], [Clock3, 'bottom', 'secondary', 'turn'],
    ],
  },
  'theme-ocean': {
    label: 'Vida marina',
    ornaments: [
      [Fish, 'left', 'accent', 'float'], [Waves, 'bottom', 'secondary', 'sway'],
      [Droplet, 'upper-right', 'accent', 'rise'],
    ],
  },
  'theme-arcade': {
    label: 'Arcade retro',
    ornaments: [
      [Gamepad2, 'top', 'accent', 'glow'], [Joystick, 'bottom', 'secondary', 'signal'],
      [Star, 'right', 'accent', 'twinkle'],
    ],
  },
  'theme-autumn': {
    label: 'Hojas de otoño',
    ornaments: [
      [Leaf, 'upper-left', 'accent', 'fall'], [Leaf, 'right', 'secondary', 'sway'],
      [Leaf, 'lower-left', 'secondary', 'fall'],
    ],
  },
  'theme-pirate': {
    label: 'Tesoro pirata',
    ornaments: [
      [Skull, 'top', 'accent', 'glow'], [Anchor, 'bottom', 'secondary', 'sway'],
      [Compass, 'right', 'accent', 'turn'],
    ],
  },
  'theme-cinema': {
    label: 'Cine clásico',
    ornaments: [
      [Film, 'top', 'accent', 'signal'], [Clapperboard, 'bottom', 'accent', 'sway'],
    ],
  },
  'theme-medieval': {
    label: 'Armadura medieval',
    ornaments: [
      [Swords, 'top', 'accent', 'sway'], [Shield, 'bottom', 'secondary', 'glow'],
      [Diamond, 'left', 'accent', 'twinkle'], [Diamond, 'right', 'accent', 'twinkle'],
    ],
  },
  'theme-halloween': {
    label: 'Noche de Halloween',
    ornaments: [
      [Ghost, 'left', 'accent', 'float'], [MoonStar, 'top', 'accent', 'glow'],
      [Ghost, 'right', 'secondary', 'float'], [Flame, 'bottom', 'secondary', 'rise'],
    ],
  },
  'theme-music': {
    label: 'Festival musical',
    ornaments: [
      [Headphones, 'top', 'accent', 'beat'], [Music2, 'left', 'secondary', 'sway'],
      [Music2, 'right', 'accent', 'float'], [AudioLines, 'bottom', 'secondary', 'beat'],
    ],
  },
  'theme-christmas': {
    label: 'Luces de Navidad',
    ornaments: [
      [TreePine, 'top', 'secondary', 'glow'], [CandyCane, 'left', 'accent', 'sway'],
      [CandyCane, 'right', 'accent', 'sway'], [Gift, 'bottom', 'accent', 'twinkle'],
    ],
  },
};

// These IDs also resolve the new themes while a previous catalog is still cached.
export const FRAME_THEME_UPDATES = {
  'infinite-aurora': 'theme-aurora',
  'prismatic-genesis': 'theme-prism',
  'quantum-gate': 'theme-quantum',
  'arcane-crystal': 'theme-arcane',
  'cosmic-rebirth': 'theme-cosmic',
  'celestial-seraph': 'theme-seraph',
  'neon-circuit': 'theme-circuit',
  'frozen-shards': 'theme-winter',
  'dimensional-phase': 'theme-time',
  'liquid-crystal': 'theme-ocean',
  'neon-scanner': 'theme-arcade',
  'golden-daybreak': 'theme-autumn',
  'prismatic-lens': 'theme-pirate',
  'silver-noir': 'theme-cinema',
  'astral-impact': 'theme-medieval',
  'thermal-spectrum': 'theme-halloween',
  'living-nebula': 'theme-music',
  'temporal-fracture': 'theme-christmas',
};

export const LEGACY_IMAGE_THEMES = {
  'motion-phase': 'theme-time',
  'motion-wave': 'theme-ocean',
  'motion-scan': 'theme-arcade',
  'motion-daybreak': 'theme-autumn',
  'motion-lens': 'theme-pirate',
  'motion-noir': 'theme-cinema',
  'motion-shockwave': 'theme-medieval',
  'motion-thermal': 'theme-halloween',
  'motion-nebula': 'theme-music',
  'motion-fracture': 'theme-christmas',
};
