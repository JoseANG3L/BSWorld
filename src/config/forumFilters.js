import { ArrowDownAZ, ArrowDownWideNarrow, ArrowDownZA, ArrowUpWideNarrow, CalendarClock, Eye, Heart, History } from 'lucide-react';

export const FORUM_SORT_OPTIONS = [
  { id: 'recientes', label: 'Más recientes', icon: CalendarClock, column: 'created_at', ascending: false },
  { id: 'antiguos', label: 'Más antiguos', icon: History, column: 'created_at', ascending: true },
  { id: 'az', label: 'Título (A-Z)', icon: ArrowDownAZ, column: 'title', ascending: true },
  { id: 'za', label: 'Título (Z-A)', icon: ArrowDownZA, column: 'title', ascending: false },
  { id: 'mas_vistas', label: 'Más vistas', icon: Eye, column: 'forum_topic_views(vistas)', ascending: false, nullsFirst: false },
  { id: 'mas_likes', label: 'Más likes', icon: Heart, countRelation: 'forum_likes', ascending: false },
  { id: 'mas_respuestas', label: 'Más respuestas', icon: ArrowDownWideNarrow, countRelation: 'forum_posts', ascending: false },
  { id: 'menos_respuestas', label: 'Menos respuestas', icon: ArrowUpWideNarrow, countRelation: 'forum_posts', ascending: true },
];
