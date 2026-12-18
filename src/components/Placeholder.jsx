import { clsx } from 'clsx';
import './bootstrap-placeholders.css';

export const Placeholder = ({ className, style }) => (
  <span className={clsx('placeholder bs-placeholder', className)} style={style} aria-hidden="true" />
);

export const PlaceholderGroup = ({ className, label = 'Cargando…', children }) => (
  <div className={clsx('placeholder-glow text-gray-300 dark:text-gray-600', className)} role="status" aria-label={label}>
    {children}
  </div>
);

export const InlinePlaceholder = ({ size = 16, width = size, label }) => (
  <span className="placeholder-glow inline-flex shrink-0 items-center" role={label ? 'status' : undefined} aria-label={label}>
    <Placeholder className="rounded" style={{ width, height: size }} />
  </span>
);

export const ImagePlaceholder = () => (
  <span aria-hidden="true" className="placeholder-glow pointer-events-none absolute inset-0 text-gray-300 dark:text-gray-600">
    <Placeholder className="h-full w-full" />
  </span>
);
