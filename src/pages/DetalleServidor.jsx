import { useParams } from 'react-router-dom';
import { Activity, Gamepad2, Globe2, ListOrdered, RefreshCw, Server, ServerOff, Users, Wifi } from 'lucide-react';
import { usePublicServers } from '../hooks/usePublicServers';
import { CopyServerValue, ServerPlayers, ServerStatus } from '../components/ServerCard';
import ServerLikeButton from '../components/ServerLikeButton';
import { Placeholder, PlaceholderGroup, InlinePlaceholder } from '../components/Placeholder';

const panel = 'rounded-xl border border-gray-300 bg-white p-4 dark:border-transparent dark:bg-[#1e1e1e] sm:p-5';

function ConnectionValue({ label, value }) {
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-xl bg-gray-50 p-3 dark:bg-[#171717] border border-gray-300 dark:border-transparent">
      <div className="min-w-0 flex-1">
        <p className="text-xs text-gray-500 dark:text-gray-400">{label}</p>
        <code className="mt-1 block select-text break-all text-sm font-semibold text-gray-900 dark:text-white">{value}</code>
      </div>
      <CopyServerValue value={String(value)} label={`Copiar ${label.toLowerCase()}`} iconOnly />
    </div>
  );
}

function DetailSkeleton() {
  return (
    <PlaceholderGroup label="Cargando servidor" className="mx-auto w-full max-w-5xl space-y-4 p-3 md:p-5">
      <div className={`${panel} flex items-center gap-4`}>
        <Placeholder className="h-16 w-16 shrink-0 rounded-2xl" />
        <div className="flex min-w-0 flex-1 flex-col gap-3"><Placeholder className="h-6 w-3/5 rounded" /><Placeholder className="h-4 w-24 rounded" /></div>
        <Placeholder className="h-10 w-12 rounded-xl" /><Placeholder className="h-10 w-10 rounded-xl" />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {Array.from({ length: 2 }, (_, index) => <div key={index} className={`${panel} space-y-4`}><Placeholder className="h-5 w-32 rounded" /><Placeholder className="h-16 w-full rounded-xl" /><Placeholder className="h-16 w-full rounded-xl" /></div>)}
      </div>
    </PlaceholderGroup>
  );
}

export default function DetalleServidor() {
  const { id } = useParams();
  const { snapshot, loading, error, refresh } = usePublicServers();
  const server = snapshot?.servers.find(item => item.id === id);

  if (!snapshot && loading && !error) return <DetailSkeleton />;

  if (!server) {
    return (
      <div className="flex min-h-[55vh] flex-col items-center justify-center gap-3 p-6 text-center">
        <ServerOff size={48} className="text-gray-400" aria-hidden="true" />
        <h1 className="text-xl font-bold text-gray-800 dark:text-white">{error ? 'Error al cargar el servidor' : 'Servidor no disponible'}</h1>
        <p role="status" className="max-w-sm text-sm text-gray-500 dark:text-gray-400">{error ? 'No se pudo consultar la lista pública de BombSquad. Reintentando automáticamente…' : 'Este servidor ya no aparece en la lista de partidas públicas.'}</p>
        {!error && <button type="button" onClick={refresh} disabled={loading} className="rounded-xl bg-primary-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-700 disabled:opacity-60">Actualizar</button>}
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 p-3 md:p-5">
      <div className={`${panel} flex flex-wrap items-center gap-3 sm:gap-4`}>
        <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-primary-500 to-indigo-700 text-white sm:h-16 sm:w-16"><Server size={30} aria-hidden="true" /></div>
        <div className="min-w-0 flex-1">
          <h1 className="break-words text-xl font-bold leading-tight text-gray-900 dark:text-white sm:text-2xl">{server.name}</h1>
          <div className="mt-1"><ServerStatus status={server.status} /></div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <ServerLikeButton server={server} />
          <button type="button" onClick={refresh} disabled={loading} aria-label="Actualizar servidor" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-gray-200 text-primary-600 hover:bg-primary-50 disabled:opacity-60 dark:border-white/10 dark:text-primary-300 dark:hover:bg-white/5">
            {loading ? <InlinePlaceholder size={16} /> : <RefreshCw size={18} aria-hidden="true" />}
          </button>
        </div>
      </div>

      {error && <p role="status" className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-950/20 dark:text-amber-300">Se muestran los últimos datos disponibles. Reintentando actualizar el servidor automáticamente…</p>}

      <div className="grid gap-4 md:grid-cols-2">
        <section className={panel} aria-labelledby="connection-heading">
          <h2 id="connection-heading" className="mb-4 flex items-center gap-2 text-base font-bold text-gray-900 dark:text-white"><Wifi size={18} className="text-primary-600 dark:text-primary-300" aria-hidden="true" /> Datos de conexión</h2>
          <div className="space-y-2.5">
            <ConnectionValue label="Dirección" value={server.host} />
            <ConnectionValue label="Puerto" value={server.port} />
            <ConnectionValue label="Dirección completa" value={server.address} />
          </div>
          <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-gray-500 dark:text-gray-400"><Gamepad2 size={16} className="mt-0.5 shrink-0" aria-hidden="true" />Abre BombSquad, entra al apartado Reunirse y utiliza la conexión manual con la dirección y el puerto.</p>
        </section>

        <section className={panel} aria-labelledby="server-info-heading">
          <h2 id="server-info-heading" className="mb-4 flex items-center gap-2 text-base font-bold text-gray-900 dark:text-white"><Activity size={18} className="text-primary-600 dark:text-primary-300" aria-hidden="true" /> Información del servidor</h2>
          <div className="rounded-xl bg-gray-50 p-3 dark:bg-[#171717] border border-gray-300 dark:border-transparent">
            <ServerPlayers players={server.players} capacity={server.capacity} status={server.status} />
          </div>
          <dl className="mt-4 space-y-4 text-sm">
            <div className="flex items-center justify-between gap-3"><dt className="flex items-center gap-2 text-gray-500 dark:text-gray-400"><Globe2 size={16} aria-hidden="true" /> Idioma</dt><dd className="text-right font-semibold text-gray-800 dark:text-white">{server.language}</dd></div>
            <div className="flex items-center justify-between gap-3"><dt className="flex items-center gap-2 text-gray-500 dark:text-gray-400"><Gamepad2 size={16} aria-hidden="true" /> Versión de BombSquad</dt><dd className="font-semibold text-gray-800 dark:text-white">{server.version ?? 'Sin identificar'}</dd></div>
            <div className="flex items-center justify-between gap-3"><dt className="flex items-center gap-2 text-gray-500 dark:text-gray-400"><Gamepad2 size={16} aria-hidden="true" /> Compilación</dt><dd className="font-semibold text-gray-800 dark:text-white">{server.build ?? '—'}</dd></div>
            <div className="flex items-center justify-between gap-3"><dt className="flex items-center gap-2 text-gray-500 dark:text-gray-400"><Users size={16} aria-hidden="true" /> Espacios libres</dt><dd className="font-semibold text-gray-800 dark:text-white">{server.capacity == null ? '—' : Math.max(0, server.capacity - server.players)}</dd></div>
            <div className="flex items-center justify-between gap-3"><dt className="flex items-center gap-2 text-gray-500 dark:text-gray-400"><ListOrdered size={16} aria-hidden="true" /> Cola de espera</dt><dd className="font-semibold text-gray-800 dark:text-white">{server.queueEnabled ? 'Disponible' : 'Desactivada'}</dd></div>
          </dl>
          {server.queueEnabled && server.queueId && <div className="mt-4"><ConnectionValue label="ID de cola" value={server.queueId} /></div>}
        </section>
      </div>

      <p className="text-center text-xs text-gray-500 dark:text-gray-400">Datos de {new Intl.DateTimeFormat('es', { dateStyle: 'short', timeStyle: 'short' }).format(snapshot.updatedAt)} · <a href="https://bombsquad-community.web.app/public-servers/" target="_blank" rel="noopener noreferrer" className="font-semibold text-primary-600 hover:underline dark:text-primary-300">BombSquad Community</a></p>
    </div>
  );
}
