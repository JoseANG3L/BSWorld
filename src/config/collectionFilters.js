import { ArrowDownAZ, ArrowDownWideNarrow, ArrowDownZA, ArrowUpWideNarrow, CalendarClock, Eye, Heart, History } from 'lucide-react';
export { PUBLICATION_DATE_OPTIONS as COLLECTION_DATE_OPTIONS, publicationDateStart as collectionDateStart } from './publicationDates.js';

export const DEFAULT_COLLECTION_FILTERS = { date: 'all', sort: 'recientes' };

export const COLLECTION_SORT_OPTIONS = [
  { id: 'recientes', label: 'Más recientes', icon: CalendarClock, column: 'created_at', ascending: false },
  { id: 'antiguos', label: 'Más antiguas', icon: History, column: 'created_at', ascending: true },
  { id: 'az', label: 'Nombre (A-Z)', icon: ArrowDownAZ, column: 'title', ascending: true },
  { id: 'za', label: 'Nombre (Z-A)', icon: ArrowDownZA, column: 'title', ascending: false },
  { id: 'mas_vistas', label: 'Más vistas', icon: Eye, column: 'vistas', ascending: false },
  { id: 'mas_likes', label: 'Más likes', icon: Heart, column: 'likes_count', ascending: false },
  { id: 'mas_mods', label: 'Más mods', icon: ArrowDownWideNarrow, column: 'mod_count', ascending: false },
  { id: 'menos_mods', label: 'Menos mods', icon: ArrowUpWideNarrow, column: 'mod_count', ascending: true },
];

export function hasCollectionFilters(filters) {
  return filters.date !== DEFAULT_COLLECTION_FILTERS.date || filters.sort !== DEFAULT_COLLECTION_FILTERS.sort;
}
