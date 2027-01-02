import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { clsx } from 'clsx';
import FilterOptionButton from './FilterOptionButton';

export default function FilterDropdown({ label, value, options, onChange, icon: DefaultIcon, multipleLabel = 'seleccionados', align = 'right' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const triggerRef = useRef(null);
  const multiple = Array.isArray(value);
  const severalSelected = multiple && value.length > 1;
  const selectedId = multiple ? value[0] ?? 'all' : value;
  const selected = severalSelected ? undefined : options.find(option => option.id === selectedId);
  const selectedLabel = severalSelected ? `${value.length} ${multipleLabel}` : selected?.label || selectedId;
  const Icon = selected?.icon || DefaultIcon;

  useEffect(() => {
    if (!open) return;
    const closeOutside = event => { if (!ref.current?.contains(event.target)) setOpen(false); };
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [open]);

  const close = () => {
    setOpen(false);
    triggerRef.current?.focus({ preventScroll: true });
  };

  return (
    <div ref={ref} className="relative min-w-0"
      onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}
      onKeyDown={event => {
      if (open && event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        close();
      }
      }}>
      <button ref={triggerRef} type="button" aria-label={label + ': ' + selectedLabel}
        aria-expanded={open} onClick={() => setOpen(previous => !previous)}
        className="flex h-10 w-full items-center gap-2 rounded-xl border border-gray-300 bg-white px-3 text-left text-sm font-medium text-gray-700 outline-none transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-500 dark:border-transparent dark:bg-[#222529] dark:text-gray-200">
        <Icon size={16} aria-hidden="true" className={clsx('shrink-0', selected?.iconClassName || 'text-primary-600 dark:text-primary-400')} />
        <span className="min-w-0 flex-1 truncate">{selected?.shortLabel || selectedLabel}</span>
        <ChevronDown size={16} aria-hidden="true" className={clsx('shrink-0 text-gray-400 transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div className={clsx('absolute top-full z-50 mt-2 flex max-h-[min(22rem,50vh)] w-full min-w-[11rem] flex-col gap-0.5 overflow-y-auto overscroll-contain rounded-xl border border-gray-200 bg-white p-1 shadow-lg dark:border-transparent dark:bg-[#1D1F23]',
          align === 'left' ? 'left-0' : 'right-0')}>
          {options.map(option => (
            <FilterOptionButton key={option.id} icon={option.icon || DefaultIcon} iconClassName={option.iconClassName}
              selected={multiple ? (option.id === 'all' ? value.length === 0 : value.includes(option.id)) : value === option.id}
              onClick={() => { onChange(option.id); if (!multiple || option.id === 'all') close(); }}>
              {option.label}
            </FilterOptionButton>
          ))}
        </div>
      )}
    </div>
  );
}
