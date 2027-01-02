import { lazy, Suspense, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Activity, ArrowRight, Gamepad2, Globe2, ListOrdered, MessageSquarePlus, Pencil, RefreshCw, Server, ServerOff, ShieldCheck, Users, Wifi } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useOpenLogin } from '../context/LoginDialogContext';
import { useVisitState } from '../hooks/useVisitState';
import { usePublicServers } from '../hooks/usePublicServers';
import { getUserPublicProfile } from '../services/api';
import { supabase } from '../services/supabaseClient';
import { readServerProfile } from '../services/serverProfiles';
import CardActionsMenu from '../components/CardActionsMenu';
import PageHeader from '../components/PageHeader';
import { CopyServerValue, ServerPlayers, serverActionButtonClass } from '../components/ServerCard';
import ServerLikeButton from '../components/ServerLikeButton';
import ServerProfile from '../components/ServerProfile';
import { Placeholder, PlaceholderGroup, InlinePlaceholder } from '../components/Placeholder';
import defaultBanner from '../assets/banner-server.webp';

const ServerProfileEditor = lazy(() => import('../components/ServerProfileEditor'));
const bannerClass = 'aspect-[3/1] w-full shrink-0 rounded-2xl sm:aspect-[5/1]';

function ServerBanner({ banner }) {
  const [failed, setFailed] = useState(false);
  const custom = banner && !failed;
  return (
    <img src={custom ? banner : defaultBanner} alt={custom ? 'Banner del servidor' : ''}
      className={`${bannerClass} bg-gray-100 object-cover dark:bg-[#252525]`} fetchPriority="high"
      referrerPolicy="no-referrer" onError={custom ? () => setFailed(true) : undefined} />
  );
}

function ConnectionValue({ label, value }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <div className="min-w-0 flex-1">
        <p className="text-xs text-gray-500 dark:text-gray-400">{label}</p>
        <code className="mt-1 block select-text break-all text-sm font-semibold text-gray-900 dark:text-white">{value}</code>
      </div>
      <CopyServerValue value={String(value)} label={`Copiar ${label.toLowerCase()}`} />
    </div>
  );
}

function DetailSkeleton() {
  return (
    <PlaceholderGroup label="Cargando servidor" className="mx-auto w-full max-w-5xl space-y-8 p-3 md:p-5">
      <div className="flex flex-col gap-4">
        <Placeholder className={bannerClass} />
        <div className="flex items-center gap-3 sm:gap-4">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <Placeholder className="h-9 w-9 shrink-0 rounded-xl" />
            <Placeholder className="h-6 w-3/5 rounded" />
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Placeholder className="h-10 w-12 rounded-xl" /><Placeholder className="h-10 w-10 rounded-xl" />
          </div>
        </div>
      </div>
      <Placeholder className="h-16 w-full rounded-xl" />
      <div className="grid gap-8 md:grid-cols-2">
        {Array.from({ length: 2 }, (_, index) => <div key={index} className="space-y-4"><Placeholder className="h-5 w-32 rounded" /><Placeholder className="h-16 w-full rounded-xl" /><Placeholder className="h-16 w-full rounded-xl" /></div>)}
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

  return <ServerDetail key={server.id} server={server} updatedAt={snapshot.updatedAt} loading={loading} error={error} refresh={refresh} />;
}

function ServerDetail({ server, updatedAt, loading, error, refresh }) {
  const { user } = useAuth();
  const openLogin = useOpenLogin();
  const [profile, setProfile] = useVisitState(`server-profile-${server.id}`, null);
  const [profileError, setProfileError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [editor, setEditor] = useState(null);

  useEffect(() => {
    let active = true;
    readServerProfile(supabase, server.id, getUserPublicProfile, () => server.publicLink).then(data => {
      if (active) {
        setProfileError(false);
        setProfile(data);
      }
    }).catch(() => {
      if (active) setProfileError(true);
    });
    return () => { active = false; };
  }, [server.id, server.publicLink, setProfile, attempt]);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 p-3 md:p-5">
      <header className="flex flex-col gap-4">
        {profile || profileError
          ? <ServerBanner key={profile?.banner} banner={profile?.banner} />
          : <PlaceholderGroup label="Cargando banner"><Placeholder className={bannerClass} /></PlaceholderGroup>}
        <div className="flex flex-wrap items-center gap-3 sm:gap-4">
          <PageHeader title={server.name} icon={Server} gradientClass="from-primary-500 to-indigo-600" className="flex-1" wrapTitle />
          <div className="flex shrink-0 items-center gap-2">
            <ServerLikeButton server={server} />
            <button type="button" onClick={refresh} disabled={loading} aria-label="Actualizar servidor" className={serverActionButtonClass}>
              {loading ? <InlinePlaceholder size={16} /> : <RefreshCw size={18} aria-hidden="true" />}
            </button>
            {user?.role === 'admin' && profile && !profileError && (
              <CardActionsMenu label="Opciones del servidor" actions={[
                { label: 'Editar servidor', icon: Pencil, onSelect: () => setEditor('edit') }
              ]} />
            )}
          </div>
        </div>
      </header>

      {error && <p role="status" className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-950/20 dark:text-amber-300">Se muestran los últimos datos disponibles. Reintentando actualizar el servidor automáticamente…</p>}

      <ServerProfile server={server} profile={profile} error={profileError}
        onRetry={() => { setProfileError(false); setAttempt(value => value + 1); }} />

      <div className="grid gap-8 md:grid-cols-2">
        <section aria-labelledby="connection-heading">
          <h2 id="connection-heading" className="mb-4 flex items-center gap-2 text-base font-bold text-gray-900 dark:text-white"><Wifi size={18} className="text-primary-600 dark:text-primary-300" aria-hidden="true" /> Datos de conexión</h2>
          <div className="space-y-4">
            <ConnectionValue label="Dirección" value={server.host} />
            <ConnectionValue label="Puerto" value={server.port} />
            <ConnectionValue label="Dirección completa" value={server.address} />
          </div>
          <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-gray-500 dark:text-gray-400"><Gamepad2 size={16} className="mt-0.5 shrink-0" aria-hidden="true" />Abre BombSquad, entra al apartado Reunirse y utiliza la conexión manual con la dirección y el puerto.</p>
        </section>

        <section aria-labelledby="server-info-heading">
          <h2 id="server-info-heading" className="mb-4 flex items-center gap-2 text-base font-bold text-gray-900 dark:text-white"><Activity size={18} className="text-primary-600 dark:text-primary-300" aria-hidden="true" /> Información del servidor</h2>
          <ServerPlayers players={server.players} capacity={server.capacity} status={server.status} />
          <dl className="mt-5 space-y-5 text-sm">
            <div className="flex items-center justify-between gap-3"><dt className="flex items-center gap-2 text-gray-500 dark:text-gray-400"><Globe2 size={16} aria-hidden="true" /> Idioma</dt><dd className="text-right font-semibold text-gray-800 dark:text-white">{server.language}</dd></div>
            <div className="flex items-center justify-between gap-3"><dt className="flex items-center gap-2 text-gray-500 dark:text-gray-400"><Gamepad2 size={16} aria-hidden="true" /> Versión de BombSquad</dt><dd className="font-semibold text-gray-800 dark:text-white">{server.version ?? 'Sin identificar'}</dd></div>
            <div className="flex items-center justify-between gap-3"><dt className="flex items-center gap-2 text-gray-500 dark:text-gray-400"><Gamepad2 size={16} aria-hidden="true" /> Compilación</dt><dd className="font-semibold text-gray-800 dark:text-white">{server.build ?? '—'}</dd></div>
            <div className="flex items-center justify-between gap-3"><dt className="flex items-center gap-2 text-gray-500 dark:text-gray-400"><Users size={16} aria-hidden="true" /> Espacios libres</dt><dd className="font-semibold text-gray-800 dark:text-white">{server.capacity == null ? '—' : Math.max(0, server.capacity - server.players)}</dd></div>
            <div className="flex items-center justify-between gap-3"><dt className="flex items-center gap-2 text-gray-500 dark:text-gray-400"><ListOrdered size={16} aria-hidden="true" /> Cola de espera</dt><dd className="font-semibold text-gray-800 dark:text-white">{server.queueEnabled ? 'Disponible' : 'Desactivada'}</dd></div>
          </dl>
          {server.queueEnabled && server.queueId && <div className="mt-5"><ConnectionValue label="ID de cola" value={server.queueId} /></div>}
        </section>
      </div>

      {profile && !profileError && (
        <section aria-labelledby="server-suggestions" className="mt-4 grid items-center gap-x-6 gap-y-3 md:grid-cols-[minmax(0,1fr)_auto] md:gap-y-2">
          <div>
            <h2 id="server-suggestions" className="flex items-center gap-2 text-base font-bold text-gray-900 dark:text-white">
              <MessageSquarePlus size={18} className="shrink-0 text-primary-600 dark:text-primary-300" aria-hidden="true" />
              ¿Conoces este servidor?
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-gray-700 dark:text-gray-300">Ayuda a mejorar la ficha con correcciones, enlaces o imágenes.</p>
          </div>
          <button type="button" aria-haspopup="dialog" aria-describedby="server-suggestion-review" onClick={() => user ? setEditor('suggest') : openLogin()}
            className="group inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-primary-600 px-5 text-sm font-semibold text-white transition-colors duration-200 hover:bg-primary-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-500 active:bg-primary-800 md:col-start-2 md:row-span-2 md:row-start-1 md:w-auto">
            Sugerir cambios
            <ArrowRight size={17} aria-hidden="true" className="motion-safe:transition-transform motion-safe:duration-200 motion-safe:group-hover:translate-x-0.5" />
          </button>
          <p id="server-suggestion-review" className="flex items-center justify-center gap-1.5 text-xs leading-relaxed text-gray-600 dark:text-gray-400 md:justify-start">
            <ShieldCheck size={15} className="shrink-0 text-primary-600 dark:text-primary-400" aria-hidden="true" />
            Un administrador revisará tu propuesta.
          </p>
        </section>
      )}
      {editor && user && profile && (
        <Suspense fallback={<InlinePlaceholder size={18} />}>
          <ServerProfileEditor key={user.id} server={server} profile={profile} suggestion={editor === 'suggest'}
            onClose={() => setEditor(null)} onSaved={saved => { if (saved) setProfile(saved); setEditor(null); }} />
        </Suspense>
      )}

      <p className="mb-4 text-center text-xs text-gray-500 dark:text-gray-400">Datos de {new Intl.DateTimeFormat('es', { dateStyle: 'short', timeStyle: 'short' }).format(updatedAt)} · <a href="https://bombsquad-community.web.app/public-servers/" target="_blank" rel="noopener noreferrer" className="font-semibold text-primary-600 hover:underline dark:text-primary-300">BombSquad Community</a></p>
    </div>
  );
}
