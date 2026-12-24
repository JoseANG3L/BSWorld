import { useCallback, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, FolderPlus, LibraryBig, Plus, Search, X } from 'lucide-react';
import { clsx } from 'clsx';
import { v4 as uuid } from 'uuid';
import { CollectionThumbnail } from './CollectionCard';
import InfiniteScrollTrigger from './InfiniteScrollTrigger';
import { InlinePlaceholder, Placeholder, PlaceholderGroup } from './Placeholder';
import { useGridPlaceholderCount } from '../hooks/useCatalogPageSize';
import { useCollectionPages } from '../hooks/useCollectionPages';
import { useOverlayBack } from '../hooks/useOverlayBack';
import { useToast } from '../hooks/useToast';
import { useVisibleViewport } from '../hooks/useVisibleViewport';
import { lockPageScroll } from '../utils/lockPageScroll';
import { addModToCollection, getCollectionChoices, saveCollection, MAX_COLLECTION_MODS, MAX_COLLECTION_TITLE, MAX_COLLECTION_DESCRIPTION } from '../services/collections';

const field = 'w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500 dark:border-transparent dark:bg-[#222529] dark:text-white dark:placeholder-gray-500';

export default function AddToCollectionDialog({ mod, userId, onClose }) {
  const skeletonCount = useGridPlaceholderCount('list');
  const titleId = useId();
  const dialogRef = useRef(null);
  const listRef = useRef(null);
  const nameRef = useRef(null);
  const busyRef = useRef(false);
  const visibleViewport = useVisibleViewport();
  const { showToast } = useToast();
  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState(false);
  const [newId, setNewId] = useState(() => uuid());
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [pending, setPending] = useState(null);
  const [added, setAdded] = useState({});
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);

  const fetchPage = useCallback(options => getCollectionChoices({ ...options, modId: mod.id }), [mod.id]);
  const page = useCollectionPages(fetchPage, { ownerId: userId, search, pageSize: 12, revision });
  const close = () => { if (!busyRef.current) onClose(); };

  useOverlayBack(true, close);
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    const trigger = document.activeElement;
    const unlock = lockPageScroll();
    dialog.showModal();
    return () => {
      dialog.close();
      unlock();
      if (trigger?.isConnected && trigger.getClientRects().length) trigger.focus({ preventScroll: true });
    };
  }, []);

  useLayoutEffect(() => {
    if (creating) nameRef.current?.focus({ preventScroll: true });
  }, [creating]);

  const begin = id => {
    if (busyRef.current) return false;
    busyRef.current = true;
    setPending(id);
    setError('');
    return true;
  };
  const finish = () => { busyRef.current = false; setPending(null); };
  const reportError = failure => setError(['22023', '42501'].includes(failure?.code)
    ? failure.message : 'No se pudo añadir el mod. Inténtalo de nuevo.');

  const add = async collection => {
    if (!begin(collection.id)) return;
    try {
      const inserted = await addModToCollection(collection.id, mod.id);
      setAdded(previous => ({ ...previous, [collection.id]: true }));
      showToast(inserted ? 'Mod añadido a la colección.' : 'El mod ya está en esta colección.', 'success');
    } catch (failure) {
      reportError(failure);
    } finally {
      finish();
    }
  };

  const create = async event => {
    event.preventDefault();
    if (!title.trim() || !begin(newId)) return;
    try {
      const id = await saveCollection({ id: newId, title, description, mods: [mod], create: true });
      setAdded(previous => ({ ...previous, [id]: true }));
      setNewId(uuid());
      setTitle('');
      setDescription('');
      setSearch('');
      setCreating(false);
      setRevision(previous => previous + 1);
      showToast('Colección publicada con el mod añadido.', 'success');
    } catch (failure) {
      reportError(failure);
    } finally {
      finish();
    }
  };

  return createPortal(
    <dialog ref={dialogRef} aria-labelledby={titleId} onCancel={event => { event.preventDefault(); close(); }}
      onClick={event => { if (event.target === event.currentTarget) close(); }}
      className="fixed left-0 top-0 m-0 flex h-dvh w-full max-h-none max-w-none items-end justify-center overflow-hidden border-0 bg-transparent p-0 text-gray-900 backdrop:bg-black/60 backdrop:backdrop-blur-sm dark:text-white sm:items-center sm:p-4"
      style={visibleViewport ?? undefined}>
      <section className="flex max-h-full min-h-0 w-full max-w-md flex-col overflow-hidden rounded-t-3xl border border-gray-200 bg-white shadow-2xl dark:border-transparent dark:bg-[#1e1e1e] sm:rounded-2xl">
        <header className="flex shrink-0 items-center justify-between gap-3 px-4 py-3">
          <h2 id={titleId} className="flex items-center gap-2 text-base font-bold text-gray-900 dark:text-white"><FolderPlus size={20} className="text-primary-600 dark:text-primary-400" aria-hidden="true" /> {creating ? 'Crear colección' : 'Añadir a colección'}</h2>
          <button type="button" onClick={close} disabled={Boolean(pending)} aria-label="Cerrar" className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-gray-500 hover:bg-gray-100 disabled:opacity-50 dark:text-gray-400 dark:hover:bg-white/10"><X size={19} aria-hidden="true" /></button>
        </header>

        <div className="mx-4 mb-3 flex shrink-0 items-center gap-2.5 rounded-xl bg-gray-50 p-2 dark:bg-[#252525]">
          <CollectionThumbnail url={mod.imagen} width={160} className="h-11 w-16 shrink-0 rounded-lg" />
          <span className="min-w-0 truncate text-sm font-semibold text-gray-800 dark:text-gray-100">{mod.titulo}</span>
        </div>
        {error && <p role="alert" className="mx-4 mb-3 shrink-0 rounded-lg bg-red-50 p-2 text-xs text-red-700 dark:bg-red-950/25 dark:text-red-300">{error}</p>}

        {creating ? (
          <form onSubmit={create} className="min-h-0 space-y-3 overflow-y-auto overscroll-contain px-4 pb-4">
            <label className="flex flex-col gap-1.5 text-sm font-medium text-gray-700 dark:text-gray-300">Nombre de la colección
              <input ref={nameRef} value={title} onChange={event => setTitle(event.target.value)} maxLength={MAX_COLLECTION_TITLE} required disabled={Boolean(pending)} placeholder="Ej. Mis mods favoritos" className={field} />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium text-gray-700 dark:text-gray-300">Descripción
              <textarea rows={2} value={description} onChange={event => setDescription(event.target.value)} maxLength={MAX_COLLECTION_DESCRIPTION} disabled={Boolean(pending)} placeholder="Opcional" className={clsx(field, 'resize-y')} />
            </label>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button type="button" disabled={Boolean(pending)} onClick={() => { setCreating(false); setError(''); }} className="min-h-11 rounded-xl border border-gray-200 text-sm font-semibold text-gray-600 hover:bg-gray-100 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5">Cancelar</button>
              <button type="submit" disabled={!title.trim() || Boolean(pending)} className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary-600 px-2 text-sm font-semibold text-white hover:bg-primary-700 disabled:opacity-60">
                {pending ? <InlinePlaceholder size={15} /> : <Plus size={17} aria-hidden="true" />} Crear y añadir
              </button>
            </div>
          </form>
        ) : (
          <>
            <div className="relative mx-4 mb-2 shrink-0">
              <Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden="true" />
              <input type="search" value={search} onChange={event => { setSearch(event.target.value); listRef.current?.scrollTo({ top: 0 }); }}
                placeholder="Buscar mis colecciones" aria-label="Buscar mis colecciones" className={clsx(field, 'h-10 pl-10')} />
            </div>

            <div ref={listRef} className="min-h-0 max-h-[40dvh] flex-auto space-y-1 overflow-y-auto overscroll-contain px-3 pb-2">
              {page.items.map(collection => {
                const contains = collection.containsMod || added[collection.id];
                const count = collection.mod_count + (added[collection.id] && !collection.containsMod ? 1 : 0);
                const full = count >= MAX_COLLECTION_MODS;
                return (
                  <button type="button" key={collection.id} onClick={() => add(collection)} disabled={contains || full || Boolean(pending)}
                    aria-label={contains ? `Añadido a ${collection.title}` : full ? `${collection.title}, colección completa` : `Añadir a ${collection.title}`}
                    className={clsx('flex w-full min-w-0 items-center gap-3 rounded-xl p-2 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-500',
                      contains ? 'bg-primary-50 dark:bg-primary-500/10' : 'hover:bg-gray-100 dark:hover:bg-white/5', full && !contains && 'opacity-60')}>
                    <CollectionThumbnail url={collection.preview_images?.[0]} width={160} className="h-12 w-[4.5rem] shrink-0 rounded-lg" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-gray-800 dark:text-gray-100">{collection.title}</span>
                      <span className="block text-xs text-gray-500 dark:text-gray-400">{count} {count === 1 ? 'mod' : 'mods'}{full && !contains ? ' · Colección completa' : ''}</span>
                    </span>
                    <span className={clsx('grid h-9 w-9 shrink-0 place-items-center rounded-lg', contains ? 'bg-primary-100 text-primary-700 dark:bg-primary-500/20 dark:text-primary-300' : 'bg-gray-100 text-gray-500 dark:bg-[#292b30] dark:text-gray-300')}>
                      {pending === collection.id ? <InlinePlaceholder size={17} /> : contains ? <Check size={18} strokeWidth={2.5} aria-hidden="true" /> : <Plus size={18} aria-hidden="true" />}
                    </span>
                  </button>
                );
              })}
              {page.loading && <PlaceholderGroup className="space-y-2" label="Cargando colecciones">{Array.from({ length: skeletonCount }, (_, index) => (
                <div key={index} className="flex items-center gap-3 p-2"><Placeholder className="h-12 w-[4.5rem] shrink-0 rounded-lg" /><Placeholder className="h-4 w-1/2 rounded" /><Placeholder className="ml-auto h-9 w-9 rounded-lg" /></div>
              ))}</PlaceholderGroup>}
              {!page.loading && page.error && <p role="alert" className="p-3 text-center text-sm text-gray-500 dark:text-gray-400">No se pudieron cargar tus colecciones. <button type="button" onClick={page.loadMore} className="font-semibold text-primary-600 dark:text-primary-400">Reintentar</button></p>}
              {!page.loading && !page.error && !page.items.length && <div className="flex min-h-28 flex-col items-center justify-center gap-2 p-3 text-center text-sm text-gray-500 dark:text-gray-400"><LibraryBig size={30} aria-hidden="true" /> {search ? 'No se encontraron colecciones' : 'Aún no tienes colecciones'}</div>}
              <InfiniteScrollTrigger enabled={page.hasMore && !page.loading && !page.error && !pending}
                rootRef={listRef} onLoadMore={page.loadMore} cursor={`${search}:${page.offset}`} />
            </div>

            <footer className="shrink-0 border-t border-gray-100 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] dark:border-gray-800 sm:pb-3">
              <button type="button" onClick={() => { setCreating(true); setError(''); }} disabled={Boolean(pending)} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary-600 px-3 text-sm font-semibold text-white hover:bg-primary-700 disabled:opacity-60"><Plus size={18} aria-hidden="true" /> Nueva colección</button>
            </footer>
          </>
        )}
      </section>
    </dialog>, document.body
  );
}
