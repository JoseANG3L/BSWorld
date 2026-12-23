import { SlidersHorizontal } from 'lucide-react';
import { clsx } from 'clsx';

export default function MobileFilterButton({ active, open, onClick, className, label }) {
  return (
    <button type="button" onClick={onClick} aria-haspopup="dialog" aria-expanded={open}
      aria-label={label || (active ? 'Abrir filtros activos' : 'Abrir filtros')}
      className={clsx(
        'flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-gray-300 bg-white px-3 text-sm font-semibold transition-colors focus-visible:outline-primary-500 dark:border-transparent',
        active ? 'text-primary-700 dark:bg-primary-500/20 dark:text-primary-300'
          : 'text-gray-700 hover:bg-gray-100 dark:bg-[#222529] dark:text-gray-200',
        className
      )}>
      <SlidersHorizontal size={18} aria-hidden="true" />
      <span className="hidden min-[420px]:inline">Filtros</span>
    </button>
  );
}
