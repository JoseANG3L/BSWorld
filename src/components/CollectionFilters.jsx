import { useState } from 'react';
import { CalendarDays, CalendarClock, Search } from 'lucide-react';
import { COLLECTION_DATE_OPTIONS, COLLECTION_SORT_OPTIONS, DEFAULT_COLLECTION_FILTERS, hasCollectionFilters } from '../config/collectionFilters';
import FilterDropdown from './FilterDropdown';
import FilterOptionButton from './FilterOptionButton';
import MobileFilterButton from './MobileFilterButton';
import MobileFilterSheet from './MobileFilterSheet';

export default function CollectionFilters({ search, onSearchChange, filters, onChange, searchLabel = 'Buscar colecciones', children }) {
  const [draft, setDraft] = useState(null);
  const active = hasCollectionFilters(filters);

  return (
    <div className="flex min-w-0 flex-col gap-2 md:flex-row md:items-center md:gap-3">
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden="true" />
          <input type="search" value={search} onChange={event => onSearchChange(event.target.value)} placeholder="Buscar colecciones" aria-label={searchLabel}
            className="search-field h-10 w-full min-w-0 bg-white pl-10 pr-3 text-sm text-gray-800 placeholder-gray-400 dark:bg-[#1D1F23] dark:text-gray-100" />
        </div>
        <MobileFilterButton className="md:hidden" open={draft !== null} onClick={() => setDraft(filters)} active={active} />
        {children}
      </div>

      <div className="hidden min-w-0 md:block md:w-44 lg:w-52">
        <FilterDropdown label="Fecha de publicación" value={filters.date} options={COLLECTION_DATE_OPTIONS} icon={CalendarDays}
          onChange={date => onChange({ ...filters, date })} />
      </div>
      <div className="hidden min-w-0 md:block md:w-44 lg:w-52">
        <FilterDropdown label="Ordenar por" value={filters.sort} options={COLLECTION_SORT_OPTIONS} icon={CalendarClock}
          onChange={sort => onChange({ ...filters, sort })} />
      </div>

      {draft && <MobileFilterSheet onClose={() => setDraft(null)} onApply={() => { onChange(draft); setDraft(null); }}>
        <fieldset className="min-w-0">
          <legend className="mb-2 text-sm font-semibold">Fecha de publicación</legend>
          <div className="grid grid-cols-2 gap-2">
            {COLLECTION_DATE_OPTIONS.map(option => <FilterOptionButton key={option.id} icon={option.icon} variant="row"
              selected={draft.date === option.id} onClick={() => setDraft(previous => ({ ...previous, date: option.id }))}>{option.label}</FilterOptionButton>)}
          </div>
        </fieldset>
        <fieldset className="min-w-0">
          <legend className="mb-2 text-sm font-semibold">Ordenar por</legend>
          <div className="grid grid-cols-2 gap-2">
            {COLLECTION_SORT_OPTIONS.map(option => <FilterOptionButton key={option.id} icon={option.icon} variant="row"
              selected={draft.sort === option.id} onClick={() => setDraft(previous => ({ ...previous, sort: option.id }))}>{option.label}</FilterOptionButton>)}
          </div>
        </fieldset>
        {hasCollectionFilters(draft) && <button type="button" onClick={() => setDraft(DEFAULT_COLLECTION_FILTERS)} className="text-sm font-semibold text-primary-600 hover:underline dark:text-primary-400">Restablecer filtros</button>}
      </MobileFilterSheet>}
    </div>
  );
}
