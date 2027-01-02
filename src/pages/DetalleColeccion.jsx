import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useGridPlaceholderCount } from '../hooks/useCatalogPageSize';
import { useNavigate, useParams } from 'react-router-dom';
import { Layers, LibraryBig } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../hooks/useToast';
import { useVisitState } from '../hooks/useVisitState';
import { useCollectionEngagement } from '../hooks/useCollectionEngagement';
import { leaveOverlayEntry } from '../hooks/useOverlayBack';
import { collectionDetailRevision, getCollection, deleteCollection, registerCollectionView } from '../services/collections';
import DataContainer from '../components/DataContainer';
import { CollectionActionsMenu, CollectionAuthor, CollectionCover } from '../components/CollectionCard';
import DetailStats, { DetailStatsSkeleton } from '../components/DetailStats';
import Card from '../components/Card';
import { CardSkeletonItems } from '../components/CardSkeleton';
import { collectionFilterGrid, collectionModGrid } from '../components/cardLayout';
import PageHeader from '../components/PageHeader';
import { ModalSkeleton } from '../components/LoadingSkeletons';
import { Placeholder, PlaceholderGroup } from '../components/Placeholder';
import Modal from '../components/Modal';

const ReportContentDialog = lazy(() => import('../components/ReportContentDialog'));
const infoClass = 'flex min-w-0 flex-col gap-3 lg:sticky lg:top-[calc(var(--sticky-header-height,0px)+1rem)] lg:max-h-[calc(100dvh-var(--sticky-header-height,0px)-2rem)] lg:overflow-x-hidden lg:overflow-y-auto lg:[scrollbar-width:thin]';
const authorClass = 'grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2';
const collectionModSortOptions = [
  { val: 'orden_coleccion', label: 'Orden de la colección' },
  { val: 'recientes', label: 'Más recientes' },
  { val: 'antiguos', label: 'Más antiguos' },
  { val: 'az', label: 'Nombre (A-Z)' },
  { val: 'za', label: 'Nombre (Z-A)' },
  { val: 'mas_vistas', label: 'Más vistas' },
  { val: 'mas_likes', label: 'Más likes' },
  { val: 'mas_descargas', label: 'Más descargas' }
];

function CollectionDetailSkeleton() {
  const count = useGridPlaceholderCount('collection');
  return (
    <PlaceholderGroup label="Cargando colección" className="contents">
      <section className={infoClass}>
        <Placeholder className="aspect-video w-full shrink-0 rounded-xl" />
        <div className="min-w-0">
          <div className="mb-3 flex min-h-7 min-w-0 items-center gap-3">
            <Placeholder className="h-4 w-2/3 max-w-80 rounded md:h-5" />
            <Placeholder className="ml-auto h-4 w-3 rounded" />
          </div>
          <div className={authorClass}>
            <div className="flex items-center gap-3"><Placeholder className="h-9 w-9 shrink-0 rounded-full md:h-10 md:w-10" /><Placeholder className="h-3.5 w-20 rounded" /></div>
            <Placeholder className="h-3 w-16 justify-self-end rounded" />
          </div>
          <DetailStatsSkeleton stacked />
        </div>
      </section>
      <div className="min-w-0 space-y-3">
        <div className="flex h-7 items-center gap-2"><Placeholder className="h-5 w-5 rounded" /><Placeholder className="h-5 w-40 rounded" /></div>
        <div className={`flex min-w-0 gap-1 md:gap-2 ${collectionFilterGrid}`}>
          <Placeholder className="h-10 min-w-0 flex-[2_1_0%] rounded-xl md:col-span-3 2xl:flex-[1.5_1_0%]" />
          <Placeholder className="h-10 w-[42px] shrink-0 rounded-xl min-[420px]:w-24 md:!hidden" />
          {[0, 1, 2].map(index => <Placeholder key={index} className="!hidden h-10 min-w-0 flex-1 rounded-xl md:!block" />)}
        </div>
        <div className={collectionModGrid}><CardSkeletonItems count={count} /></div>
      </div>
    </PlaceholderGroup>
  );
}

export default function DetalleColeccion() {
  return (
    <div className="mx-auto w-full space-y-4 p-3 md:space-y-5 md:p-4">
      <PageHeader title="Colección" icon={LibraryBig} gradientClass="from-purple-500 to-primary-700" />
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[clamp(19rem,27vw,26rem)_minmax(0,1fr)] lg:gap-x-6 xl:gap-x-8">
        <CollectionDetail />
      </div>
    </div>
  );
}

function CollectionDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [savedCollection, setSavedCollection] = useVisitState('collection-detail', null);
  const [savedRevision, setSavedRevision] = useVisitState('collection-detail-revision', null);
  const [restored] = useState(() => savedCollection?.id === id && savedRevision === collectionDetailRevision(id));
  const [status, setStatus] = useState(restored ? 'ready' : 'loading');
  // Al volver de editar, la visita guardada aún puede contener el orden anterior.
  const collection = status === 'ready' && savedCollection?.id === id ? savedCollection : null;
  const engagement = useCollectionEngagement(collection);
  const [attempt, setAttempt] = useState(0);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const deletingRef = useRef(false);

  useEffect(() => {
    // Keep the visited listing stable when returning from a mod, including its sort order.
    if (restored && attempt === 0) return;
    const revision = collectionDetailRevision(id);
    const controller = new AbortController();
    getCollection(id, controller.signal).then(result => {
      if (controller.signal.aborted) return;
      setSavedCollection(result);
      setSavedRevision(revision);
      setStatus(result ? 'ready' : 'missing');
      if (result) registerCollectionView(id).catch(error => console.error('Error contando vista de colección:', error));
    }).catch(() => {
      if (!controller.signal.aborted) setStatus('error');
    });
    return () => controller.abort();
  }, [id, attempt, restored, setSavedCollection, setSavedRevision]);

  const remove = async () => {
    if (!user?.id || user.id !== collection?.owner_id || deletingRef.current) return;
    deletingRef.current = true;
    setDeleting(true);
    try {
      await deleteCollection(id);
      showToast('Colección eliminada.', 'success');
      setConfirmDelete(false);
      leaveOverlayEntry(() => navigate('/colecciones?mias=1', { replace: true }));
    } catch {
      showToast('No se pudo eliminar la colección.', 'error');
      setDeleting(false);
      deletingRef.current = false;
    }
  };

  if (status === 'missing' || status === 'error') {
    return (
      <div className="col-span-full flex min-h-[60vh] flex-col items-center justify-center gap-3 p-6 text-center">
        <LibraryBig size={48} className="text-gray-400" aria-hidden="true" />
        <h2 className="text-xl font-bold text-gray-900 dark:text-white">{status === 'missing' ? 'Colección no disponible' : 'No se pudo cargar la colección'}</h2>
        {status === 'error' && <button type="button" onClick={() => { setStatus('loading'); setAttempt(value => value + 1); }} className="font-semibold text-primary-600 dark:text-primary-400">Reintentar</button>}
      </div>
    );
  }
  if (!collection) return <CollectionDetailSkeleton />;

  return (
    <>
      <section className={infoClass} aria-labelledby="collection-title">
        <CollectionCover images={collection.preview_images} className="shrink-0" />
        <div className="min-w-0">
          <div className="mb-3 flex min-w-0 items-center justify-between gap-3">
            <h2 id="collection-title" className="min-w-0 flex-1 break-words text-md font-bold leading-tight text-gray-900 dark:text-white md:text-lg">{collection.title}</h2>
            <CollectionActionsMenu collection={collection} onReport={() => setReportOpen(true)} onDelete={() => setConfirmDelete(true)} />
          </div>
          <div className={authorClass}>
            <CollectionAuthor collection={collection} className="justify-self-start" />
            <span className="flex items-center justify-self-end gap-1.5 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400"><Layers size={16} aria-hidden="true" /> {collection.mod_count} mods</span>
          </div>
          <DetailStats stacked views={engagement.views} likes={engagement.likes} liked={engagement.liked} saving={engagement.saving}
            onLike={engagement.toggle} createdAt={collection.created_at} label="Estadísticas de la colección"
            likeLabel={!engagement.signedIn ? 'Inicia sesión para dar Me gusta' : engagement.liked ? 'Quitar Me gusta' : 'Dar Me gusta'} />
        </div>
        {collection.description && (
          <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-gray-700 dark:text-gray-300 lg:min-h-[1lh] lg:overflow-y-auto lg:[scrollbar-width:thin]">
            {collection.description}
          </p>
        )}
      </section>

      <section aria-labelledby="collection-mods-heading" className="min-w-0 space-y-3">
        <h2 id="collection-mods-heading" className="flex items-center gap-2 text-lg font-bold text-gray-900 dark:text-white"><Layers size={20} className="text-primary-600 dark:text-primary-400" aria-hidden="true" /> Mods de la colección</h2>
        {collection.mods.length ? (
          <DataContainer title="Mods de la colección" showHeader={false} embedded layout="collection" items={collection.mods}
            searchKey="titulo" searchPlaceholder="Buscar mods en la colección" dateKey="creado"
            enableTypeFilter enableVersionFilter typeKey="tipo" mobilePageSize={10}
            initialSort="orden_coleccion" customSortOptions={collectionModSortOptions}
            emptyMessage="No se encontraron mods en la colección"
            renderItem={(mod, index) => <Card {...mod} priority={index === 0} />} />
        )
          : <div className="rounded-2xl border border-dashed border-gray-300 p-8 text-center text-sm text-gray-500 dark:border-gray-700 dark:text-gray-400">Esta colección no tiene mods públicos disponibles.</div>}
      </section>

      {confirmDelete && <Modal isOpen title="Eliminar colección" message="¿Quieres eliminar esta colección de forma permanente?" type="warning" showCancel confirmText="Eliminar" confirming={deleting}
        onClose={() => { if (!deletingRef.current) setConfirmDelete(false); }} onConfirm={remove} />}
      {reportOpen && user && (
        <Suspense fallback={<ModalSkeleton topLayer onClose={() => setReportOpen(false)} />}>
          <ReportContentDialog collectionId={collection.id} title={collection.title} onClose={() => setReportOpen(false)} />
        </Suspense>
      )}
    </>
  );
}
