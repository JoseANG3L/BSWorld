import { Coins } from 'lucide-react';
import { Placeholder, PlaceholderGroup } from './Placeholder';

const numberFormat = new Intl.NumberFormat('es-ES');

export default function PointsBalance({ balance, failed = false, children }) {
  return (
    <div className="ml-auto flex max-w-full flex-wrap items-center justify-end gap-1 rounded-2xl border border-amber-200 bg-amber-50 p-1 dark:border-amber-500/20 dark:bg-amber-500/10">
      <div className="flex items-center gap-1.5 px-2 text-amber-900 dark:text-amber-100" title="Puntos disponibles" aria-live="polite">
        <Coins size={18} aria-hidden="true" className="shrink-0 text-amber-600 dark:text-amber-400" />
        <span className="sr-only">Puntos disponibles</span>
        {balance != null ? <span className="text-sm font-bold tabular-nums sm:text-base">{numberFormat.format(balance)}</span>
          : failed ? <span className="text-xs font-medium">Sin conexión</span>
            : <PlaceholderGroup label="Cargando puntos"><Placeholder className="h-5 w-12 rounded" /></PlaceholderGroup>}
      </div>
      {children}
    </div>
  );
}
