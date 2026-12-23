import { lazy, Suspense, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Flag, Layers, Pencil, Share2, Trash2 } from 'lucide-react';
import { clsx } from 'clsx';
import { useAuth } from '../context/AuthContext';
import { useOpenLogin } from '../context/LoginDialogContext';
import { useToast } from '../hooks/useToast';
import { useCollectionEngagement } from '../hooks/useCollectionEngagement';
import { leaveOverlayEntry } from '../hooks/useOverlayBack';
import { deleteCollection } from '../services/collections';
import AvatarRenderer from './AvatarRenderer';
import CardActionsMenu from './CardActionsMenu';
import ContentListLink from './ContentListLink';
import { CollectionLikeButton, CollectionLikeCount, CollectionViews } from './CollectionEngagement';
import Modal from './Modal';
import { ModalSkeleton } from './LoadingSkeletons';
import PlaceholderImage from './PlaceholderImage';
import { Placeholder } from './Placeholder';
import { cardLayout } from './cardLayout';
import { fallbackToOriginalImage, thumbUrl } from '../utils/image';

const ReportContentDialog = lazy(() => import('./ReportContentDialog'));

export function CollectionThumbnail({ url, className, width = 320 }) {
  return (
    <div className={clsx('relative flex min-h-0 min-w-0 items-center justify-center overflow-hidden bg-gray-100 dark:bg-gray-800', className)}>
      {url ? (
        <PlaceholderImage src={thumbUrl(url, width)} alt="" className="h-full w-full object-cover" loading="lazy" decoding="async"
          onError={event => fallbackToOriginalImage(event, url, width)} />
      ) : <Layers size={28} className="text-gray-400" aria-hidden="true" />}
    </div>
  );
}

export function CollectionCover({ images = [], className }) {
  const previews = images.filter(Boolean).slice(0, 3);
  return (
    <div className={clsx('grid aspect-video w-full overflow-hidden rounded-xl bg-gray-100 dark:bg-gray-800',
      previews.length > 1 && 'grid-cols-2 gap-0.5', previews.length === 3 && 'grid-rows-2', className)}>
      {previews.length ? previews.map((url, index) => (
        <CollectionThumbnail key={`${url}-${index}`} url={url} width={previews.length === 1 ? 640 : 320}
          className={clsx(previews.length === 3 && index === 0 && 'row-span-2')} />
      )) : <CollectionThumbnail />}
    </div>
  );
}

export function CollectionAuthor({ collection, className, returnAnchor, compact = false }) {
  const name = collection.owner_name || 'Usuario';
  return (
    <ContentListLink to={`/u/${encodeURIComponent(name)}`} data-return-anchor={returnAnchor} className={clsx('inline-flex min-w-0 max-w-full items-center', compact ? 'gap-1.5 text-xs text-gray-600 hover:text-primary-600 dark:text-gray-400 dark:hover:text-primary-400' : 'gap-3 text-left text-sm font-bold text-gray-900 transition-opacity hover:opacity-80 dark:text-white', className)}>
      <span className={clsx('shrink-0 overflow-hidden rounded-full', compact ? 'h-5 w-5 md:h-6 md:w-6' : 'relative h-9 w-9 bg-gray-200 dark:bg-[#1D1F23] md:h-10 md:w-10')}><AvatarRenderer avatar={collection.owner_avatar} name={name} userId={collection.owner_id} /></span>
      <span className={compact ? 'truncate' : 'min-w-0 break-words xl:truncate'} translate="no">{name}</span>
    </ContentListLink>
  );
}

export function CollectionActionsMenu({ collection, onReport, onDelete }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const openLogin = useOpenLogin();
  const { showToast } = useToast();
  const detailPath = `/colecciones/${collection.id}`;
  const isOwner = Boolean(user?.id && user.id === collection.owner_id);

  const share = async () => {
    const url = new URL(detailPath, window.location.origin).href;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        showToast('Enlace copiado al portapapeles.', 'success');
      } else if (navigator.share) {
        await navigator.share({ title: collection.title, url });
      } else {
        throw new Error('No se puede compartir el enlace.');
      }
    } catch (error) {
      if (error?.name !== 'AbortError') showToast('No se pudo compartir el enlace.', 'error');
    }
  };

  const actions = [
    { label: 'Compartir', icon: Share2, onSelect: share },
    { label: 'Reportar', icon: Flag, onSelect: () => user ? onReport() : openLogin() }
  ];
  if (isOwner) actions.push(
    { label: 'Editar', icon: Pencil, onSelect: () => leaveOverlayEntry(() => navigate(`${detailPath}/editar`)) },
    { label: 'Eliminar', icon: Trash2, destructive: true, onSelect: onDelete }
  );

  return <CardActionsMenu label={`Opciones de ${collection.title}`} actions={actions} variant="catalog" />;
}

export default function CollectionCard({ collection }) {
  const { pathname, search, hash } = useLocation();
  const { user } = useAuth();
  const { showToast } = useToast();
  const engagement = useCollectionEngagement(collection);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const deletingRef = useRef(false);
  const anchor = `collection-card-${collection.id}`;
  const detailPath = `/colecciones/${collection.id}`;
  const detailState = { contentList: { pathname, search, hash } };
  const isOwner = Boolean(user?.id && user.id === collection.owner_id);

  const remove = async () => {
    if (!isOwner || deletingRef.current) return;
    deletingRef.current = true;
    setDeleting(true);
    try {
      await deleteCollection(collection.id);
      setConfirmDelete(false);
      showToast('Colección eliminada.', 'success');
    } catch {
      showToast('No se pudo eliminar la colección.', 'error');
    } finally {
      setDeleting(false);
      deletingRef.current = false;
    }
  };

  return (
    <article data-scroll-anchor={anchor} data-scroll-stable="" className={clsx(cardLayout.root, 'min-w-0 rounded-xl')}>
      <div className={cardLayout.cover}>
        <Link to={detailPath} state={detailState} data-return-anchor={anchor} aria-label={collection.title} className="absolute inset-0 block">
          <CollectionCover images={collection.preview_images} className="h-full" />
          <span className="absolute bottom-2 right-2 flex items-center gap-1.5 rounded-lg bg-black/70 px-2 py-1 text-xs font-semibold text-white backdrop-blur-sm">
            <Layers size={14} aria-hidden="true" /> {collection.mod_count} mods
          </span>
        </Link>
        <CollectionLikeButton engagement={engagement} />
      </div>
      <div className={cardLayout.body}>
        <div className={cardLayout.identity}>
          <div className={cardLayout.title}>
            <Link to={detailPath} state={detailState} data-return-anchor={anchor} className="block min-w-0 flex-1">
              <h2 className="truncate text-base font-bold text-gray-900 dark:text-white">{collection.title}</h2>
            </Link>
            <CollectionActionsMenu collection={collection} onReport={() => setReportOpen(true)} onDelete={() => setConfirmDelete(true)} />
          </div>
          <div className={cardLayout.author}>
            <CollectionAuthor collection={collection} returnAnchor={anchor} compact />
          </div>
        </div>
        <div className={clsx(cardLayout.metrics, 'gap-2.5 text-xs font-semibold text-gray-500 dark:text-gray-400')}>
          <CollectionViews views={engagement.views} />
          <CollectionLikeCount likes={engagement.likes} liked={engagement.liked} />
        </div>
      </div>
      {confirmDelete && <Modal isOpen title="Eliminar colección" message="¿Quieres eliminar esta colección de forma permanente?" type="warning" showCancel confirmText="Eliminar" confirming={deleting}
        onClose={() => { if (!deletingRef.current) setConfirmDelete(false); }} onConfirm={remove} />}
      {reportOpen && user && (
        <Suspense fallback={<ModalSkeleton topLayer onClose={() => setReportOpen(false)} />}>
          <ReportContentDialog collectionId={collection.id} title={collection.title} onClose={() => setReportOpen(false)} />
        </Suspense>
      )}
    </article>
  );
}

export function CollectionCardSkeleton() {
  return (
    <div className={clsx(cardLayout.root, 'min-w-0 rounded-xl')} aria-hidden="true">
      <Placeholder className={cardLayout.cover} />
      <div className={cardLayout.body}>
        <div className={cardLayout.identity}>
          <div className={cardLayout.title}>
            <Placeholder className="h-4 w-3/4 rounded" />
            <Placeholder className="ml-auto h-4 w-3 rounded" />
          </div>
          <div className={cardLayout.author}>
            <Placeholder className="h-full w-5 shrink-0 rounded-full md:w-6" /><Placeholder className="h-2.5 w-1/3 rounded" />
          </div>
        </div>
        <div className={clsx(cardLayout.metrics, 'gap-2.5')}>
          <Placeholder className="h-2.5 w-8 rounded" />
          <Placeholder className="h-2.5 w-8 rounded" />
        </div>
      </div>
    </div>
  );
}
