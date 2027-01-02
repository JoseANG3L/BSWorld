import { CalendarClock, CalendarDays, CalendarRange } from 'lucide-react';

export const PUBLICATION_DATE_OPTIONS = [
  { id: 'all', label: 'Todas las fechas', icon: CalendarDays },
  { id: 'today', label: 'Hoy', icon: CalendarClock },
  { id: 'week', label: 'Últimos 7 días', icon: CalendarRange },
  { id: 'month', label: 'Últimos 30 días', icon: CalendarRange },
  { id: 'year', label: 'Este año', icon: CalendarDays },
];

export function publicationDateStart(period, now = new Date()) {
  if (period === 'year') return new Date(now.getFullYear(), 0, 1).toISOString();
  const previousDays = { today: 0, week: 6, month: 29 }[period];
  if (typeof previousDays !== 'number') return null;
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() - previousDays).toISOString();
}
