import { Check } from 'lucide-react';
import { clsx } from 'clsx';
import { VISIBILITY_OPTIONS } from '../config/visibilityOptions';

export default function VisibilitySelector({ value, onChange, showHeading = true }) {
  return (
    <div>
      {showHeading && (
        <div className="mb-3 text-center md:mb-4 md:text-left">
          <h2 className="mb-1 text-2xl font-black text-gray-900 dark:text-white">Visibilidad del Aporte</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400">Determina quién podrá acceder a este contenido.</p>
        </div>
      )}

      <div role="group" aria-label="Visibilidad" className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {VISIBILITY_OPTIONS.map(option => {
          const Icon = option.icon;
          const selected = value === option.id;

          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(option.id)}
              className={clsx(
                'relative flex flex-col gap-2 rounded-2xl border p-4 text-left transition-all',
                selected
                  ? [option.color, 'bg-primary-50/20 ring-2 ring-primary-500/30 dark:bg-primary-950/20']
                  : 'border-gray-200 bg-white dark:border-gray-800 dark:bg-[#1D1F23]'
              )}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-base font-bold text-gray-900 dark:text-white">
                  <Icon size={16} className="shrink-0" /> {option.title}
                </span>
                {selected && <Check size={16} aria-hidden="true" className="shrink-0 text-primary-600" />}
              </div>
              <p className="text-sm text-gray-500 dark:text-gray-400">{option.desc}</p>
            </button>
          );
        })}
      </div>
    </div>
  );
}
