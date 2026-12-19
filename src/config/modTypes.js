import { Wrench, Map, Gamepad2, Boxes, Package, User } from 'lucide-react';

export const MOD_TYPES = [
  { id: 'complemento', title: 'Complemento', desc: 'Scripts Python y modificaciones de código', icon: Wrench, color: 'from-blue-500 to-indigo-600', iconColor: 'text-blue-600 dark:text-blue-400' },
  { id: 'mapa', title: 'Mapa', desc: 'Escenarios y terrenos personalizados', icon: Map, color: 'from-emerald-500 to-teal-600', iconColor: 'text-emerald-600 dark:text-emerald-400' },
  { id: 'minijuego', title: 'Minijuego', desc: 'Modos de juego y nuevas reglas', icon: Gamepad2, color: 'from-amber-500 to-orange-600', iconColor: 'text-amber-600 dark:text-amber-400' },
  { id: 'modpack', title: 'Modpack', desc: 'Juego completo personalizado', icon: Boxes, color: 'from-red-500 to-rose-600', iconColor: 'text-red-600 dark:text-red-400' },
  { id: 'paquete', title: 'Paquete', desc: 'Colección masiva de múltiples mods', icon: Package, color: 'from-cyan-500 to-blue-600', iconColor: 'text-cyan-600 dark:text-cyan-400' },
  { id: 'personaje', title: 'Personaje', desc: 'Skins de personajes y apariencias', icon: User, color: 'from-purple-500 to-pink-600', iconColor: 'text-purple-600 dark:text-purple-400' }
];
