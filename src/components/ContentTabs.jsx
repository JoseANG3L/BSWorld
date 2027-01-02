import { clsx } from 'clsx';
import { InlinePlaceholder } from './Placeholder';

export default function ContentTabs({ tabs, active, onChange, label, idPrefix, panelId, disabled = false, stretch = false }) {
  const handleKeyDown = (event, index) => {
    let next = index;
    if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
    else if (event.key === 'ArrowLeft') next = (index + tabs.length - 1) % tabs.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = tabs.length - 1;
    else return;
    event.preventDefault();
    onChange(tabs[next].id);
    event.currentTarget.parentElement.children[next]?.focus({ preventScroll: true });
  };

  return (
    <div role="tablist" aria-label={label} className="flex w-full border-b border-gray-300 dark:border-gray-700 md:w-auto">
      {tabs.map((tab, index) => (
        <button key={tab.id} id={`${idPrefix}-${tab.id}`} role="tab" type="button" aria-selected={active === tab.id} disabled={disabled}
          aria-controls={panelId} tabIndex={!disabled && active === tab.id ? 0 : -1} onClick={() => onChange(tab.id)} onKeyDown={event => handleKeyDown(event, index)}
          className={clsx(
            'flex min-w-0 flex-1 items-center justify-center pb-2.5 pt-0.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed md:pb-3 md:text-sm',
            stretch ? 'min-h-10 gap-2 px-1' : [
              'flex-col gap-1 px-1 md:flex-none',
              tabs.length > 3 ? 'sm:flex-row sm:gap-2 md:px-6' : 'min-[420px]:flex-row min-[420px]:gap-2 md:px-10'
            ],
            active === tab.id
              ? tab.id === 'likes'
                ? 'border-b-2 border-red-500 text-red-500 dark:border-red-400 dark:text-red-400'
                : 'border-b-2 border-primary-600 text-primary-600 dark:border-primary-400 dark:text-primary-400'
              : 'border-b-2 border-transparent text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white'
          )}>
          <tab.icon size={16} className="shrink-0" aria-hidden="true" />
          <span className={clsx('flex min-w-0 max-w-full items-center justify-center', tabs.length > 3 ? 'flex-col gap-0 sm:flex-row sm:gap-1' : 'gap-1')}>
            <span className="min-w-0 truncate">{tab.label}</span>
            {Object.hasOwn(tab, 'count') && <span className="shrink-0 text-[10px] opacity-60 sm:text-xs">
              ({tab.count === null ? <InlinePlaceholder size={11} width={16} /> : tab.count ?? '—'})
            </span>}
          </span>
        </button>
      ))}
    </div>
  );
}
