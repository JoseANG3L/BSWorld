import { clsx } from 'clsx';

export function PublicationSummary({ children }) {
  return (
    <div className="space-y-4 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-[#1D1F23]">
      {children}
    </div>
  );
}

export function PublicationSummaryRow({ label, onChange, changeLabel, children, details, last = false, disabled = false }) {
  return (
    <div className={clsx('space-y-3', !last && 'border-b border-gray-100 pb-3 dark:border-gray-800')}>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 [overflow-wrap:anywhere]">
          <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">{label}</span>
          {children}
        </div>
        <button type="button" onClick={onChange} disabled={disabled} aria-label={changeLabel || `Cambiar ${label.toLowerCase()}`}
          className="inline-flex min-h-9 min-w-[5rem] shrink-0 items-center justify-center rounded-lg border border-gray-200 px-3 text-xs font-semibold text-primary-600 transition-colors hover:border-primary-200 hover:bg-primary-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-500 disabled:opacity-50 dark:border-transparent dark:text-primary-400 dark:hover:border-primary-500/30 dark:hover:bg-primary-500/10">
          Cambiar
        </button>
      </div>
      {details}
    </div>
  );
}
