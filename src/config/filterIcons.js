import {
  ArrowDownAZ, ArrowDownZA, ArrowUpDown, CalendarClock, Coffee, CircleHelp, Download,
  Eye, Folder, Heart, History, Layers, LibraryBig, Megaphone, MessageCircle, MessagesSquare,
  Server, ShieldCheck, Tags, User, Users
} from 'lucide-react';
import { MOD_TYPES } from './modTypes';
import { VISIBILITY_OPTIONS } from './visibilityOptions';
import { getContentStatusOption } from './contentStatusOptions';

const SORT_ICONS = {
  recientes: CalendarClock,
  antiguos: History,
  az: ArrowDownAZ,
  za: ArrowDownZA,
  mas_descargas: Download,
  mas_vistas: Eye,
  mas_likes: Heart
};

const TYPE_ICONS = {
  user: User,
  admin: ShieldCheck,
  general: MessagesSquare,
  ayuda: CircleHelp,
  discusión: MessageCircle,
  anuncios: Megaphone,
  proyectos: Folder,
  'off-topic': Coffee
};

export function getSortFilterIcon(value) {
  return Object.hasOwn(SORT_ICONS, value) ? SORT_ICONS[value] : ArrowUpDown;
}

export function getTypeFilterProps(value, typeKey) {
  if (!value) return { icon: typeKey === 'role' ? Users : Layers };
  const type = String(value).toLowerCase();
  if (type === 'coleccion') return { icon: LibraryBig, iconClassName: 'text-purple-600 dark:text-purple-400' };
  if (type === 'servidor') return { icon: Server, iconClassName: 'text-indigo-600 dark:text-indigo-400' };
  const modType = MOD_TYPES.find(option => option.id === type);
  if (modType) return { icon: modType.icon, iconClassName: modType.iconColor };
  return { icon: Object.hasOwn(TYPE_ICONS, type) ? TYPE_ICONS[type] : Tags };
}

export function getVisibilityFilterProps(value) {
  const option = VISIBILITY_OPTIONS.find(option => option.id === value);
  return option ? { icon: option.icon, iconClassName: option.iconColor } : { icon: Eye };
}

export function getStatusFilterProps(value) {
  const option = getContentStatusOption(value);
  return option ? { icon: option.icon, iconClassName: option.iconColor } : { icon: ShieldCheck };
}
