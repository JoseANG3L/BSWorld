import { Check } from 'lucide-react';
import { clsx } from 'clsx';
import { createElement } from 'react';

const VARIANTS = {
  menu: 'w-full min-h-9 rounded-lg px-2.5 py-2',
  row: 'w-full min-h-10 rounded-xl border border-gray-200 px-3 py-2 dark:border-gray-700',
  pill: 'min-h-10 max-w-full rounded-full border border-gray-200 px-3 py-1.5 dark:border-gray-700'
};

export function FilterLeadingIcon({ icon, iconClassName }) {
  return createElement(icon, {
    size: 18,
    'aria-hidden': true,
    className: clsx('pointer-events-none absolute left-3 top-1/2 -translate-y-1/2', iconClassName || 'text-primary-600 dark:text-primary-400')
  });
}

export default function FilterOptionButton({ icon, children, selected, onClick, variant = 'menu', iconClassName }) {
  return (
    <button type="button" aria-pressed={selected} onClick={onClick}
      className={clsx(
        'flex min-w-0 items-center gap-2 text-left font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-500',
        variant === 'row' ? 'text-xs sm:text-sm' : 'text-sm',
        VARIANTS[variant],
        selected
          ? 'border-primary-300 bg-primary-50 text-primary-700 dark:border-primary-500/50 dark:bg-primary-500/15 dark:text-primary-300'
          : 'text-gray-700 hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-white/5'
      )}>
      {createElement(icon, {
        size: 16,
        'aria-hidden': true,
        className: clsx('shrink-0', iconClassName || (selected ? 'text-primary-600 dark:text-primary-400' : 'text-gray-500 dark:text-gray-400'))
      })}
      <span className="min-w-0 flex-1 break-words">{children}</span>
      {variant !== 'pill' && (
        <span aria-hidden="true" className="grid h-4 w-4 shrink-0 place-items-center">
          {selected && <Check size={15} strokeWidth={2.5} />}
        </span>
      )}
    </button>
  );
}
