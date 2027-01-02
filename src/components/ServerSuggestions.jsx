import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, RefreshCw } from 'lucide-react';
import { supabase } from '../services/supabaseClient';
import { getUserPublicProfile } from '../services/api';
import { getPublicServers } from '../services/publicServers';
import { readServerProfile, reviewSuggestion, suggestedProfile } from '../services/serverProfiles';
import { useToast } from '../hooks/useToast';
import { EditSectionDialog } from './SectionEditor';
import { InlinePlaceholder, Placeholder, PlaceholderGroup } from './Placeholder';
import ServerProfileEditor from './ServerProfileEditor';

const labels = { banner: 'Banner', description: 'Descripción', creators: 'Creadores', links: 'Redes', images: 'Imágenes' };
const pageSize = 25;
const actionClass = 'inline-flex h-10 items-center justify-center rounded-xl px-3 text-sm font-semibold transition-colors disabled:opacity-60';

export default function ServerSuggestions() {
  const { showToast } = useToast();
  const [revision, setRevision] = useState(0);
  const [page, setPage] = useState(0);
  const [list, setList] = useState(null);
  const [selected, setSelected] = useState(null);
  const [busy, setBusy] = useState(null);
  const [reject, setReject] = useState(null);
  const refresh = () => setRevision(value => value + 1);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      const { data, error, count } = await supabase.from('server_profile_suggestions')
        .select('id,server_id,server_name,changes,created_at,users(username)', { count: 'exact' })
        .order('created_at', { ascending: true }).order('id')
        .range(page * pageSize, (page + 1) * pageSize - 1).abortSignal(controller.signal);
      if (controller.signal.aborted) return;
      if (page && !error && !data.length) setPage(page - 1);
      else setList({ items: data, error, count, revision, page });
    }
    load();
    return () => controller.abort();
  }, [revision, page]);

  async function review(item) {
    setBusy(item.id);
    try {
      const profile = await readServerProfile(supabase, item.server_id, getUserPublicProfile, async () => {
        const snapshot = await getPublicServers().catch(() => null);
        return snapshot?.servers.find(server => server.id === item.server_id)?.publicLink;
      });
      const proposal = await suggestedProfile(profile, item.changes, getUserPublicProfile);
      setSelected({ server: { id: item.server_id, name: item.server_name }, profile, proposal, reviewId: item.id });
    } catch {
      showToast('No se pudo abrir la sugerencia.', 'error');
    } finally {
      setBusy(null);
    }
  }

  async function discard(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(reject.id);
    try {
      await reviewSuggestion(supabase, reject.id);
      showToast('Sugerencia descartada.', 'info');
      setReject(null);
      refresh();
    } catch (error) {
      showToast(error.code === '40001' ? 'Esta sugerencia ya fue revisada.' : 'No se pudo descartar la sugerencia.', 'error');
      setReject(null);
      refresh();
    } finally {
      setBusy(null);
    }
  }

  const loading = list?.revision !== revision || list?.page !== page;
  return (
    <section className="space-y-3 p-3 text-gray-900 dark:text-white md:p-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-bold">Sugerencias de servidores {list?.count != null && `(${list.count})`}</h2>
        <button type="button" aria-label="Actualizar sugerencias" disabled={loading || !!busy} onClick={refresh}
          className={`${actionClass} text-primary-600 dark:text-primary-300`}><RefreshCw size={18} /></button>
      </div>
      {loading ? <PlaceholderGroup label="Cargando sugerencias"><Placeholder className="h-20 w-full rounded-xl" /></PlaceholderGroup>
        : list.error ? <p role="alert" className="text-sm">No se pudieron cargar las sugerencias. <button className="text-primary-600 dark:text-primary-300" onClick={refresh}>Reintentar</button></p>
          : !list.count ? <p className="flex items-center justify-center gap-2 py-12 text-sm text-gray-500 dark:text-gray-400"><CheckCircle2 size={18} />No hay sugerencias pendientes.</p>
            : <ul className="divide-y divide-gray-200 dark:divide-white/10">
              {list.items.map(item => (
                <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                  <div className="min-w-0 flex-1 basis-64 space-y-1">
                    <Link to={`/servidor/${encodeURIComponent(item.server_id)}`} className="break-words text-sm font-bold hover:underline">{item.server_name}</Link>
                    <p className="break-words text-xs text-gray-500 dark:text-gray-400">{item.server_id} · {item.users?.username || 'Usuario'} · {new Date(item.created_at).toLocaleDateString('es')}</p>
                    <p className="text-xs font-medium text-primary-600 dark:text-primary-300">{Object.keys(item.changes).map(key => labels[key]).join(' · ')}</p>
                  </div>
                  <div className="flex gap-2">
                    <button type="button" className={`${actionClass} text-red-600 hover:bg-red-500/10 dark:text-red-400`} disabled={!!busy} onClick={() => setReject(item)}>Descartar</button>
                    <button type="button" className={`${actionClass} gap-2 bg-primary-600 text-white hover:bg-primary-700`} disabled={!!busy} onClick={() => review(item)}>
                      {busy === item.id && <InlinePlaceholder size={15} />} Revisar
                    </button>
                  </div>
                </li>
              ))}
            </ul>}
      {!loading && list.count > pageSize && (
        <div className="flex items-center justify-between gap-2 text-sm">
          <button type="button" className={actionClass} disabled={!page || !!busy} onClick={() => setPage(page - 1)}>Anterior</button>
          <span>{page + 1} / {Math.ceil(list.count / pageSize)}</span>
          <button type="button" className={actionClass} disabled={(page + 1) * pageSize >= list.count || !!busy} onClick={() => setPage(page + 1)}>Siguiente</button>
        </div>
      )}
      {selected && <ServerProfileEditor {...selected} onClose={() => setSelected(null)} onSaved={() => { setSelected(null); refresh(); }} />}
      {reject && <EditSectionDialog title="Descartar sugerencia" onClose={() => setReject(null)} onSubmit={discard}
        hasChanges danger saving={!!busy} confirmText="Descartar" savingText="Descartando…">
        <p className="break-words text-sm">¿Descartar la propuesta para {reject.server_name}? La ficha pública quedará igual.</p>
      </EditSectionDialog>}
    </section>
  );
}
