import { Check } from 'lucide-react';
import { clsx } from 'clsx';
import { MOD_TYPES } from '../config/modTypes';

export default function ModTypeSelector({ value, onChange, showHeading = true }) {
  return (
    <div>
      {showHeading && (
        <div className="mb-3 text-center md:mb-4 md:text-left">
          <h2 className="mb-1 text-2xl font-black text-gray-900 dark:text-white">Selecciona el tipo de mod</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400">Elige la categoría principal de tu mod.</p>
        </div>
      )}

      <div role="group" aria-label="Tipo de mod" className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 md:gap-3">
        {MOD_TYPES.map(card => {
          const Icon = card.icon;
          const selected = value === card.id;

          return (
            <button
              key={card.id}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(card.id)}
              className={clsx(
                'group relative flex items-start gap-2.5 overflow-hidden rounded-2xl border p-2.5 text-left transition-all duration-300 md:gap-3.5 md:p-4',
                selected
                  ? 'border-primary-500 bg-primary-300/20 shadow-md ring-1 ring-primary-500 dark:bg-primary-600/20'
                  : 'border-gray-300 bg-white hover:bg-gray-50 dark:border-transparent dark:bg-[#1D1F23] dark:hover:bg-[#232529]'
              )}
            >
              <div className={clsx('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-sm', card.color)}>
                <Icon size={20} strokeWidth={2.5} />
              </div>
              <div className="min-w-0 flex-1">
                <h4 className={clsx('text-sm font-bold text-gray-900 dark:text-white', selected && 'pr-6')}>{card.title}</h4>
                <p className="mt-0.5 text-xs leading-snug text-gray-500 dark:text-gray-400">{card.desc}</p>
              </div>
              {selected && (
                <span aria-hidden="true" className="absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full bg-primary-600 text-white">
                  <Check size={12} strokeWidth={3} />
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
