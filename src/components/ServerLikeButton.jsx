import { useCallback, useSyncExternalStore } from 'react';
import { Heart, RefreshCw } from 'lucide-react';
import { clsx } from 'clsx';
import { useAuth } from '../context/AuthContext';
import { useOpenLogin } from '../context/LoginDialogContext';
import { useToast } from '../hooks/useToast';
import { createServerLikes } from '../services/serverLikes';
import { supabase } from '../services/supabaseClient';
import { InlinePlaceholder } from './Placeholder';

const likes = createServerLikes(supabase);
const compact = new Intl.NumberFormat('es', { notation: 'compact', maximumFractionDigits: 1 });

export default function ServerLikeButton({ server }) {
  const { user, loading } = useAuth();
  const viewer = user?.id;
  const openLogin = useOpenLogin();
  const { showToast } = useToast();
  // Una nueva instantánea de BombSquad también actualiza los totales visibles.
  const subscribe = useCallback(notify => loading ? () => {} : likes.subscribe(server.id, viewer, notify),
    [loading, server, viewer]);
  const state = useSyncExternalStore(subscribe, () => likes.get(server.id, viewer));
  const failed = state?.failed;
  const busy = loading || state?.saving || (!state && !!viewer);
  const action = failed && viewer ? 'Reintentar cargar Me gusta' : state?.liked ? 'Quitar Me gusta' : 'Me gusta';

  async function handleClick() {
    if (!viewer) return openLogin();
    try {
      await likes.toggle(server.id, viewer);
    } catch {
      showToast('No se pudo actualizar tu Me gusta. Inténtalo de nuevo.', 'error');
    }
  }

  return (
    <button type="button" onClick={handleClick} disabled={busy} aria-busy={busy}
      aria-pressed={state?.liked} title={action}
      aria-label={`${action} · ${server.name}${state?.count != null ? `, ${state.count} en total` : ''}`}
      className={clsx(
        'group inline-flex h-10 min-w-12 shrink-0 items-center justify-center gap-1 rounded-xl px-2 text-xs font-semibold tabular-nums transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-rose-500 disabled:cursor-wait',
        state?.liked ? 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300'
          : 'bg-gray-50 text-gray-600 hover:bg-rose-50 dark:bg-[#171717] dark:text-gray-300 dark:hover:bg-rose-500/10'
      )}>
      {failed && viewer ? <RefreshCw size={16} aria-hidden="true" /> : (
        <Heart size={16} aria-hidden="true" className={clsx(
          'text-rose-600 motion-safe:transition-transform motion-safe:group-hover:scale-110 dark:text-rose-400',
          state?.liked ? 'fill-current' : 'fill-transparent'
        )} />
      )}
      {!state || state.saving ? <InlinePlaceholder size={12} /> : failed ? '—' : compact.format(state.count)}
    </button>
  );
}
