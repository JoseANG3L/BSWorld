import { Circle, Gem, Sparkles, Star, Crown, Orbit } from 'lucide-react';

export const FRAME_RARITIES = [
  { id: 'common', label: 'Común', icon: Circle, catalogCount: 8, imageCount: 0, themeCount: 0, vfxIntensity: 0, color: 'text-slate-600 dark:text-slate-300', badge: 'bg-slate-100 text-slate-700 dark:bg-slate-700/70 dark:text-slate-200' },
  { id: 'rare', label: 'Raro', icon: Gem, catalogCount: 7, imageCount: 0, themeCount: 0, vfxIntensity: 0, color: 'text-blue-600 dark:text-blue-400', badge: 'bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300' },
  { id: 'special', label: 'Especial', icon: Sparkles, catalogCount: 5, imageCount: 0, themeCount: 0, vfxIntensity: .45, color: 'text-emerald-600 dark:text-emerald-400', badge: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300' },
  { id: 'epic', label: 'Épico', icon: Star, catalogCount: 20, imageCount: 11, themeCount: 4, vfxIntensity: .65, color: 'text-violet-600 dark:text-violet-400', badge: 'bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300' },
  { id: 'legendary', label: 'Legendario', icon: Crown, catalogCount: 13, imageCount: 4, themeCount: 5, vfxIntensity: .85, color: 'text-amber-600 dark:text-amber-400', badge: 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300' },
  { id: 'mythic', label: 'Mítico', icon: Orbit, catalogCount: 12, imageCount: 1, themeCount: 9, vfxIntensity: 1, color: 'text-fuchsia-600 dark:text-fuchsia-400', badge: 'bg-fuchsia-100 text-fuchsia-700 dark:bg-fuchsia-500/20 dark:text-fuchsia-300' }
];

export function getFrameRarity(frame) {
  return FRAME_RARITIES.find(rarity => rarity.id === frame?.rarity) ?? FRAME_RARITIES[0];
}
