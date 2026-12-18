import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import { Search, Users, X } from 'lucide-react';
import AvatarRenderer from './AvatarRenderer';
import FollowButton from './FollowButton';
import { ListSkeleton } from './LoadingSkeletons';
import { InlinePlaceholder } from './Placeholder';
import { getFollowers, getFollowing } from '../services/api';
import { leaveOverlayEntry, useOverlayBack } from '../hooks/useOverlayBack';
import { lockPageScroll } from '../utils/lockPageScroll';

const PAGE_SIZE = 20;

export default function FollowListDialog({ profileId, mode, total, ownProfile, refreshKey, onClose, onFollowChange }) {
  const navigate = useNavigate();
  const dialogRef = useRef(null);
  const listRef = useRef(null);
  const searchInputRef = useRef(null);
  const requestRef = useRef(0);
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState({ term: '' });
  const currentQuery = useRef(searchQuery);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [hasMore, setHasMore] = useState(false);
  const [failedOffset, setFailedOffset] = useState(null);
  const followers = mode === 'followers';
  const title = followers ? 'Seguidores' : 'Seguidos';
  const idColumn = followers ? 'follower_id' : 'following_id';

  useOverlayBack(true, onClose);
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    const trigger = document.activeElement;
    const unlockScroll = lockPageScroll();
    dialog.showModal();
    return () => {
      dialog.close();
      unlockScroll();
      trigger?.focus({ preventScroll: true });
    };
  }, []);

  const loadPage = useCallback(async (offset = 0, query = searchQuery) => {
    if (query !== currentQuery.current) return;
    const request = ++requestRef.current;
    setLoading(true);
    setFailedOffset(null);
    try {
      const readList = mode === 'followers' ? getFollowers : getFollowing;
      const data = await readList(profileId, offset, PAGE_SIZE + 1, query.term);
      if (request !== requestRef.current) return;
      const page = data.slice(0, PAGE_SIZE);
      setRows(previous => offset === 0 ? page : [...previous, ...page]);
      setHasMore(data.length > PAGE_SIZE);
    } catch (error) {
      console.error('Error cargando la lista de usuarios:', error);
      if (request === requestRef.current) setFailedOffset(offset);
    } finally {
      if (request === requestRef.current) setLoading(false);
    }
  }, [mode, profileId, searchQuery]);

  useEffect(() => {
    const timer = setTimeout(() => loadPage(), searchQuery.term ? 200 : 0);
    return () => {
      clearTimeout(timer);
      requestRef.current += 1;
    };
  }, [loadPage, refreshKey, searchQuery]);

  const handleSearchChange = (value) => {
    setSearchInput(value);
    const term = value.trim();
    if (term === currentQuery.current.term) return;

    const nextQuery = { term };
    currentQuery.current = nextQuery;
    requestRef.current += 1;
    setSearchQuery(nextQuery);
    setRows([]);
    setHasMore(false);
    setFailedOffset(null);
    setLoading(true);
    listRef.current?.scrollTo({ top: 0, behavior: 'instant' });
  };

  const handleRowFollow = (userId, following) => {
    if (ownProfile && !followers && !following) {
      // Si se elimina una relación, el desplazamiento de la siguiente página
      // cambia. Descartar una consulta pendiente y conservar las filas visibles.
      requestRef.current += 1;
      setRows(previous => previous.filter(row => row[idColumn] !== userId));
      setFailedOffset(null);
      if (currentQuery.current !== searchQuery) {
        loadPage(0, currentQuery.current);
      } else {
        setLoading(false);
      }
    }
    return onFollowChange(following, userId);
  };

  const handleProfileClick = (event, path) => {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onClose();
    leaveOverlayEntry(() => navigate(path));
  };

  const users = [...new Map(rows.map(row => [row[idColumn], row.users])).entries()];
  const placeholderCount = Math.max(1, Math.min(searchQuery.term ? 5 : PAGE_SIZE, (total ?? 5) - rows.length));

  return createPortal(
    <dialog
      ref={dialogRef}
      aria-labelledby="follow-list-heading"
      onCancel={event => { event.preventDefault(); onClose(); }}
      onClick={event => { if (event.target === event.currentTarget) onClose(); }}
      className="fixed inset-0 m-0 flex h-dvh w-full max-h-none max-w-none items-end justify-center border-0 bg-transparent p-0 text-gray-900 backdrop:bg-black/50 dark:text-white sm:items-center sm:p-4"
    >
      <section className="flex h-[min(75dvh,32rem)] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl dark:bg-[#1e1e1e] sm:rounded-2xl">
        <header className="flex shrink-0 items-center justify-between border-b border-gray-100 px-4 py-3 dark:border-white/10">
          <h2 id="follow-list-heading" className="text-base font-bold">{title}{total != null && ` (${total.toLocaleString('es-ES')})`}</h2>
          <button type="button" onClick={onClose} aria-label="Cerrar listado" className="flex h-8 w-8 items-center justify-center rounded-full text-gray-500 hover:bg-gray-100 dark:hover:bg-white/10">
            <X size={20} />
          </button>
        </header>

        <div className="shrink-0 px-4 pt-3">
          <div className="relative">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              ref={searchInputRef}
              type="text"
              autoComplete="off"
              aria-label="Buscar usuarios"
              placeholder="Buscar por nombre de usuario..."
              value={searchInput}
              onChange={event => handleSearchChange(event.target.value)}
              className="h-10 w-full rounded-xl border border-gray-200 bg-gray-50 pl-9 pr-10 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-primary-400 focus:ring-1 focus:ring-primary-400 dark:border-white/10 dark:bg-[#252525] dark:text-white"
            />
            {searchInput && (
              <button type="button" aria-label="Limpiar búsqueda" onClick={() => { handleSearchChange(''); searchInputRef.current?.focus({ preventScroll: true }); }}
                className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-gray-400 hover:bg-gray-200 dark:hover:bg-white/10">
                <X size={14} />
              </button>
            )}
          </div>
        </div>

        <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-2 sm:pb-4">
          {users.length > 0 && (
            <ul className="divide-y divide-gray-100 dark:divide-white/10">
              {users.map(([id, user]) => {
                const username = user?.username;
                const path = username && `/u/${encodeURIComponent(username)}`;
                const identity = (
                  <>
                    <span className="h-10 w-10 shrink-0 overflow-hidden rounded-full">
                      <AvatarRenderer avatar={user?.avatar} name={username} />
                    </span>
                    <span className="min-w-0 truncate text-sm font-semibold" title={username}>{username || 'Usuario'}</span>
                  </>
                );

                return (
                  <li key={id} className="flex min-h-14 items-center gap-3 py-2">
                    {path ? (
                      <Link to={path} onClick={event => handleProfileClick(event, path)} className="flex min-w-0 flex-1 items-center gap-2 transition-colors hover:text-primary-600 dark:hover:text-primary-400">
                        {identity}
                      </Link>
                    ) : (
                      <div className="flex min-w-0 flex-1 items-center gap-2">{identity}</div>
                    )}
                    {id && <FollowButton targetUserId={id} targetName={username} size="sm" onChange={following => handleRowFollow(id, following)} />}
                  </li>
                );
              })}
            </ul>
          )}

          {loading && <ListSkeleton label={`Cargando ${title.toLowerCase()}`} count={placeholderCount} className="py-3" />}

          {!loading && failedOffset != null && (
            <div className="flex flex-col items-center gap-2 py-5 text-center text-sm text-gray-500 dark:text-gray-400">
              <p>No se pudo cargar el listado.</p>
              <button type="button" onClick={() => loadPage(failedOffset)} className="font-semibold text-primary-600 dark:text-primary-400">Reintentar</button>
            </div>
          )}

          {!loading && failedOffset == null && users.length === 0 && !hasMore && (
            <div className="flex flex-col items-center gap-2 py-12 text-center text-gray-500 dark:text-gray-400">
              <Users size={32} strokeWidth={1.5} aria-hidden="true" />
              <p className="text-sm">{searchQuery.term ? 'No se encontraron usuarios con ese nombre.' : followers ? 'Aún no tiene seguidores.' : 'Aún no sigue a ningún usuario.'}</p>
            </div>
          )}

          {hasMore && failedOffset == null && (
            <button type="button" onClick={() => loadPage(rows.length)} disabled={loading} className="mt-3 flex h-10 w-full items-center justify-center rounded-xl bg-gray-100 text-sm font-semibold text-gray-700 hover:bg-gray-200 disabled:cursor-wait dark:bg-[#252525] dark:text-gray-200 dark:hover:bg-gray-800">
              {loading ? <InlinePlaceholder size={14} width={68} label="Cargando usuarios" /> : 'Ver más'}
            </button>
          )}
        </div>
      </section>
    </dialog>, document.body
  );
}
