import { Check } from 'lucide-react';
import { clsx } from 'clsx';
import { CONTENT_STATUS_OPTIONS, getContentStatusOption } from '../config/contentStatusOptions';

export default function ContentStatusSelector({ value, onChange }) {
  const selectedStatus = getContentStatusOption(value);

  return (
    <div role="group" aria-label="Estado" className="grid gap-2">
      {CONTENT_STATUS_OPTIONS.map(option => {
        const Icon = option.icon;
        const selected = selectedStatus === option;

        return (
          <button
            key={option.id}
            type="button"
            aria-pressed={selected}
            onClick={() => { if (!selected) onChange(option.id); }}
            className={clsx(
              'flex min-w-0 items-center gap-3 rounded-2xl border p-3 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-500',
              selected
                ? 'border-primary-500 bg-primary-50 ring-1 ring-primary-500 dark:bg-primary-600/20'
                : 'border-gray-200 bg-white hover:bg-gray-50 dark:border-transparent dark:bg-[#1D1F23] dark:hover:bg-[#232529]'
            )}
          >
            <span className={clsx('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', option.backgroundColor, option.iconColor)}>
              <Icon size={20} strokeWidth={2} aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold text-gray-900 dark:text-white">{option.title}</span>
              <span className="mt-0.5 block text-xs leading-snug text-gray-500 dark:text-gray-400">{option.desc}</span>
            </span>
            {selected && (
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary-600 text-white">
                <Check size={12} strokeWidth={3} aria-hidden="true" />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
