import React from 'react';
import { clsx } from 'clsx';
import { Plus } from 'lucide-react';

const PageHeader = ({
  title,
  icon: Icon,
  iconSize = 20,
  iconClassName,
  iconContainerClassName,
  gradientClass = 'from-primary-500 to-primary-700',
  trailing,
  wrapTitle = false,
  hideTitleOnMobile = false,
  className
}) => (
  <h1 className={clsx(
    'flex min-w-0 items-center gap-3 text-xl font-bold text-gray-800 dark:text-white md:text-2xl',
    className
  )}>
    <span className={clsx(
      'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-sm',
      iconContainerClassName,
      gradientClass
    )}>
      {React.createElement(Icon, { size: iconSize, strokeWidth: 2.5, className: iconClassName })}
    </span>
    <span className={clsx(
      'min-w-0',
      wrapTitle ? 'break-words' : 'truncate',
      hideTitleOnMobile && 'sr-only md:not-sr-only'
    )}>{title}</span>
    {trailing}
  </h1>
);

export function PageHeaderWithCreate({ createLabel, onCreate, ...headerProps }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <PageHeader {...headerProps} />
      <button type="button" onClick={onCreate} aria-label={createLabel} title={createLabel}
        className="inline-flex h-10 w-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-primary-600 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-primary-700 md:w-auto md:px-4">
        <Plus size={18} aria-hidden="true" />
        <span className="hidden md:inline">{createLabel}</span>
      </button>
    </div>
  );
}

export default PageHeader;
