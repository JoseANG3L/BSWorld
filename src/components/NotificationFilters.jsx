import MobileFilterButton from './MobileFilterButton';
import MobileFilterSheet from './MobileFilterSheet';
import React, { useState } from 'react';
import { CalendarCheck, CalendarClock, CalendarDays, CalendarRange, Inbox, Mail, MailOpen, Search, X } from 'lucide-react';
import { clsx } from 'clsx';
import FilterDropdown from './FilterDropdown';
import FilterOptionButton from './FilterOptionButton';

const NOTIFICATION_TABS = [
  { id: 'all', label: 'Todas', icon: Inbox },
  { id: 'unread', label: 'No leídas', icon: Mail },
  { id: 'read', label: 'Leídas', icon: MailOpen }
];

const NOTIFICATION_DATE_FILTERS = [
  { id: 'all', label: 'Todas las fechas', icon: CalendarDays },
  { id: 'today', label: 'Hoy', icon: CalendarCheck },
  { id: '7days', label: 'Últimos 7 días', icon: CalendarRange },
  { id: '30days', label: 'Últimos 30 días', icon: CalendarClock }
];

const NotificationFilters = ({
  filter,
  dateFilter,
  onFilterChange,
  onDateFilterChange,
  searchTerm,
  onSearchChange,
  searchRef
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [draftFilter, setDraftFilter] = useState(filter);
  const [draftDate, setDraftDate] = useState(dateFilter);
  const activeTab = NOTIFICATION_TABS.find((tab) => tab.id === filter);
  const activeDateFilter = NOTIFICATION_DATE_FILTERS.find((option) => option.id === dateFilter);
  const hasActiveFilter = filter !== 'all' || dateFilter !== 'all';


  const statusSelect = () => (
    <FilterDropdown
      label="Filtrar notificaciones"
      value={filter}
      options={NOTIFICATION_TABS}
      onChange={onFilterChange}
      icon={Inbox}
    />
  );

  const dateSelect = () => (
    <FilterDropdown
      label="Filtrar por fecha"
      value={dateFilter}
      options={NOTIFICATION_DATE_FILTERS}
      onChange={onDateFilterChange}
      icon={CalendarDays}
    />
  );

  return (
    <div className="flex min-w-0 flex-1 items-center gap-1 md:gap-3">
      <div className="relative min-w-0 flex-1">
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          ref={searchRef}
          type="text"
          aria-label="Buscar notificaciones"
          placeholder="Buscar notificaciones"
          value={searchTerm}
          onChange={(event) => onSearchChange(event.target.value)}
          className={clsx(
            'block h-10 w-full rounded-xl border border-gray-300 bg-white pl-9 text-sm text-gray-700 outline-none transition-all placeholder:text-gray-400 dark:border-transparent dark:bg-[#222529] dark:text-gray-200',
            searchTerm ? 'pr-10' : 'pr-2'
          )}
        />
        {searchTerm && (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-white/10"
            title="Limpiar búsqueda"
            aria-label="Limpiar búsqueda"
          >
            <X size={14} />
          </button>
        )}
      </div>

      <div className="shrink-0 lg:hidden">
        <MobileFilterButton open={isOpen} label={`Filtrar notificaciones: ${activeTab?.label}, ${activeDateFilter?.label}`}
          onClick={() => { setDraftFilter(filter); setDraftDate(dateFilter); setIsOpen(true); }} active={hasActiveFilter} />
        {isOpen && (
          <MobileFilterSheet desktopWidth={1024} onClose={() => setIsOpen(false)} onApply={() => {
            onFilterChange(draftFilter);
            onDateFilterChange(draftDate);
            setIsOpen(false);
          }}>
            {[
              { label: 'Estado de lectura', options: NOTIFICATION_TABS, value: draftFilter, select: setDraftFilter },
              { label: 'Fecha', options: NOTIFICATION_DATE_FILTERS, value: draftDate, select: setDraftDate }
            ].map(({ label, options, value, select }) => (
              <fieldset key={label}>
                <legend className="mb-2 text-sm font-semibold">{label}</legend>
                <div className="flex flex-wrap gap-2">
                  {options.map(option => (
                    <FilterOptionButton key={option.id} variant="pill" icon={option.icon}
                      selected={value === option.id} onClick={() => select(option.id)}>
                      {option.label}
                    </FilterOptionButton>
                  ))}
                </div>
              </fieldset>
            ))}
          </MobileFilterSheet>
        )}
      </div>

      <div className="hidden w-40 shrink-0 lg:block">
        {statusSelect()}
      </div>
      <div className="hidden w-48 shrink-0 lg:block">
        {dateSelect()}
      </div>
    </div>
  );
};

export default NotificationFilters;
