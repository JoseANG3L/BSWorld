import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useGridPlaceholderCount } from '../hooks/useCatalogPageSize';
import { createPortal } from 'react-dom';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowDown, ArrowUp, Check, CheckCircle, ChevronLeft, ChevronRight, Edit3, FileText, Layers, LibraryBig, Plus, Search, Upload, X } from 'lucide-react';
import { v4 as uuid } from 'uuid';
import { clsx } from 'clsx';
import { useAuth } from '../context/AuthContext';
import { useOpenLogin } from '../context/LoginDialogContext';
import { useToast } from '../hooks/useToast';
import { useVisitState } from '../hooks/useVisitState';
import { useCollectionPages } from '../hooks/useCollectionPages';
import { leaveOverlayEntry, useOverlayBack } from '../hooks/useOverlayBack';
import { useVisibleViewport } from '../hooks/useVisibleViewport';
import { lockPageScroll } from '../utils/lockPageScroll';
import { getCollection, searchCollectionMods, saveCollection, updateCollectionSection, MAX_COLLECTION_MODS, MAX_COLLECTION_TITLE, MAX_COLLECTION_DESCRIPTION } from '../services/collections';
import { formatContentDate } from '../utils/contentDate';
import { CollectionThumbnail } from '../components/CollectionCard';
import { InlinePlaceholder, Placeholder, PlaceholderGroup } from '../components/Placeholder';
import { PageSkeleton } from '../components/LoadingSkeletons';
import UnsavedChangesDialog from '../components/UnsavedChangesDialog';
import PageHeader from '../components/PageHeader';
import PublicationSteps from '../components/PublicationSteps';
import InfiniteScrollTrigger from '../components/InfiniteScrollTrigger';
import { PublicationSummary, PublicationSummaryRow } from '../components/PublicationSummary';
import { SummaryPanel, SummaryRow, EditSectionDialog } from '../components/SectionEditor';

const field = 'w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500 dark:border-transparent dark:bg-[#222529] dark:text-white dark:placeholder-gray-500';
const steps = [
  { id: 'name', label: 'Nombre', icon: FileText },
  { id: 'description', label: 'Detalles', icon: Edit3 },
  { id: 'mods', label: 'Mods', icon: Layers },
  { id: 'summary', label: 'Finalizar', icon: CheckCircle },
];
const sectionLabels = { title: 'Nombre', description: 'Descripción', mods: 'Mods' };
const editorPage = 'mx-auto w-full max-w-5xl space-y-3 p-2 pb-5 md:space-y-4 md:p-3';

function ModIdentity({ mod, wrap = false }) {
  return (
    <>
      <CollectionThumbnail url={mod.imagen} width={160} className="h-12 w-[4.5rem] shrink-0 rounded-lg" />
      <span className="min-w-0 flex-1 text-left">
        <span className={clsx('block text-sm font-semibold text-gray-800 dark:text-gray-100', wrap ? '[overflow-wrap:anywhere]' : 'truncate')}>{mod.titulo}</span>
        <span className="block truncate text-xs capitalize text-gray-500 dark:text-gray-400">{mod.tipo}</span>
      </span>
    </>
  );
}

function PickerRow({ mod, selected, disabled, onToggle }) {
  return (
    <button type="button" aria-pressed={selected} disabled={disabled} onClick={onToggle} className={clsx(
      'flex min-w-0 w-full items-center gap-2.5 rounded-xl border p-2 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-500 disabled:cursor-not-allowed disabled:opacity-60',
      selected ? 'border-primary-300 bg-primary-50 dark:border-primary-500/50 dark:bg-primary-500/10' : 'border-gray-100 hover:border-primary-300 hover:bg-gray-50 dark:border-gray-800 dark:hover:border-primary-500/50 dark:hover:bg-white/5'
    )}>
      <ModIdentity mod={mod} />
      <span className={clsx('grid h-8 w-8 shrink-0 place-items-center rounded-lg', selected ? 'bg-primary-600 text-white' : 'bg-gray-100 text-gray-500 dark:bg-[#292b30] dark:text-gray-300')}>
        {selected ? <Check size={17} aria-hidden="true" /> : <Plus size={17} aria-hidden="true" />}
      </span>
    </button>
  );
}

function SelectedRow({ mod, index, length, onMove, onRemove }) {
  return (
    <li className="flex items-center gap-2 border-b border-gray-100 py-2 last:border-b-0 dark:border-gray-800">
      <ModIdentity mod={mod} />
      <div className="flex shrink-0 items-center gap-0.5 text-gray-500 dark:text-gray-400">
        <button type="button" aria-label={`Subir ${mod.titulo}`} disabled={index === 0} onClick={() => onMove(index, -1)}
          className="grid h-8 w-8 place-items-center rounded-lg hover:bg-gray-100 disabled:opacity-25 dark:hover:bg-gray-800"><ArrowUp size={16} aria-hidden="true" /></button>
        <button type="button" aria-label={`Bajar ${mod.titulo}`} disabled={index === length - 1} onClick={() => onMove(index, 1)}
          className="grid h-8 w-8 place-items-center rounded-lg hover:bg-gray-100 disabled:opacity-25 dark:hover:bg-gray-800"><ArrowDown size={16} aria-hidden="true" /></button>
        <button type="button" aria-label={`Quitar ${mod.titulo}`} onClick={() => onRemove(mod.id)}
          className="grid h-8 w-8 place-items-center rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30"><X size={18} aria-hidden="true" /></button>
      </div>
    </li>
  );
}

function CollectionModList({ mods }) {
  return (
    <ol className="grid gap-x-4 gap-y-2 sm:grid-cols-2">
      {mods.map(mod => (
        <li key={mod.id} className="flex min-w-0 items-center gap-2 rounded-xl border border-gray-100 p-2 dark:border-gray-800">
          <ModIdentity mod={mod} wrap />
        </li>
      ))}
    </ol>
  );
}

function CollectionModPicker({ selected, search, onSearchChange, saving, onSelectionChange, modal = false }) {
  const pickerCount = useGridPlaceholderCount(modal ? 'list' : 'picker');
  const page = useCollectionPages(searchCollectionMods, { search, pageSize: 12, slot: 'collection-picker' });
  const resultsRef = useRef(null);
  const selectedIds = new Set(selected.map(mod => mod.id));
  const scrollArea = clsx(
    'max-h-[clamp(9rem,30dvh,18rem)] overflow-y-auto overflow-x-hidden p-0.5 [scrollbar-width:thin] [scrollbar-color:#d1d5db_transparent] dark:[scrollbar-color:#4b5563_transparent]',
    modal ? 'md:max-h-[min(50dvh,28rem)] md:overscroll-y-contain' : 'lg:max-h-[min(50dvh,28rem)] lg:overscroll-y-contain'
  );

  useLayoutEffect(() => {
    resultsRef.current?.scrollTo({ top: 0, behavior: 'instant' });
  }, [search]);

  const toggle = mod => onSelectionChange(previous => previous.some(item => item.id === mod.id)
    ? previous.filter(item => item.id !== mod.id)
    : previous.length < MAX_COLLECTION_MODS ? [...previous, mod] : previous);
  const remove = modId => onSelectionChange(previous => previous.filter(mod => mod.id !== modId));
  const move = (index, delta) => onSelectionChange(previous => {
    const next = [...previous];
    const [mod] = next.splice(index, 1);
    next.splice(index + delta, 0, mod);
    return next;
  });

  return (
    <fieldset disabled={saving} className={clsx('grid min-w-0 items-start gap-4', modal ? 'md:grid-cols-2' : 'lg:grid-cols-2')}>
      <section className="min-w-0" aria-labelledby="collection-picker-heading">
        <h2 id="collection-picker-heading" className="mb-3 flex items-center gap-2 font-bold text-gray-900 dark:text-white"><Search size={19} className="text-primary-600 dark:text-primary-400" aria-hidden="true" /> Buscar mods</h2>
        <div className="relative mb-3">
          <Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden="true" />
          <input type="search" className={clsx(field, 'h-10 pl-10')} value={search} onChange={event => onSearchChange(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') event.preventDefault(); }} placeholder="Buscar por nombre" aria-label="Buscar mods de la colección" />
        </div>
        <div ref={resultsRef} role="region" aria-label="Resultados de búsqueda de mods" tabIndex={0} className={scrollArea}>
          <div className={clsx('grid gap-2', !modal && 'sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2')}>
            {page.items.map(mod => <PickerRow key={mod.id} mod={mod} selected={selectedIds.has(mod.id)} disabled={!selectedIds.has(mod.id) && selected.length >= MAX_COLLECTION_MODS} onToggle={() => toggle(mod)} />)}
            {page.loading && <PlaceholderGroup className="contents" label="Cargando mods">{Array.from({ length: pickerCount }, (_, index) => (
              <div key={index} className="flex items-center gap-2 rounded-xl border border-gray-100 p-2 dark:border-gray-800">
                <Placeholder className="h-12 w-[4.5rem] shrink-0 rounded-lg" /><Placeholder className="h-4 w-1/2 rounded" />
              </div>
            ))}</PlaceholderGroup>}
          </div>
          {!page.loading && !page.error && !page.items.length && <p className="py-6 text-center text-sm text-gray-500 dark:text-gray-400">No se encontraron mods.</p>}
          {page.error && <p role="alert" className="py-3 text-center text-sm text-gray-500 dark:text-gray-400">No se pudieron cargar los mods. <button type="button" onClick={page.loadMore} className="font-semibold text-primary-600 dark:text-primary-400">Reintentar</button></p>}
          <InfiniteScrollTrigger enabled={page.hasMore && !page.loading && !page.error && !saving}
            onLoadMore={page.loadMore} rootRef={resultsRef} cursor={`${search}:${page.offset}`} />
        </div>
      </section>

      <section className="min-w-0" aria-labelledby="collection-selected-heading">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 id="collection-selected-heading" className="flex items-center gap-2 font-bold text-gray-900 dark:text-white"><Layers size={19} className="text-primary-600 dark:text-primary-400" aria-hidden="true" /> Mods seleccionados</h2>
          <span className="rounded-lg bg-primary-50 px-2.5 py-1 text-xs font-semibold text-primary-700 dark:bg-primary-500/15 dark:text-primary-300" aria-live="polite">{selected.length} / {MAX_COLLECTION_MODS}</span>
        </div>
        {selected.length ? <ol aria-label="Mods seleccionados" tabIndex={0} className={scrollArea}>{selected.map((mod, index) => <SelectedRow key={mod.id} mod={mod} index={index} length={selected.length} onMove={move} onRemove={remove} />)}</ol>
          : <div className="flex min-h-40 flex-col items-center justify-center gap-2 text-center text-sm text-gray-500 dark:text-gray-400"><LibraryBig size={30} aria-hidden="true" /> Selecciona los mods que quieres incluir.</div>}
      </section>
    </fieldset>
  );
}

function StepHeading({ title, children }) {
  return (
    <div className="mb-3 text-center md:mb-4 md:text-left">
      <h2 className="mb-1 text-2xl font-black text-gray-900 dark:text-white">{title}</h2>
      <p className="text-sm text-gray-500 dark:text-gray-400">{children}</p>
    </div>
  );
}

function CreationWizard({ step, onStepChange, canNavigate, errors, saving, error, onClose, onSubmit, children }) {
  const dialogRef = useRef(null);
  const scrollRef = useRef(null);
  const viewport = useVisibleViewport();
  const lastStep = step === steps.length - 1;

  useOverlayBack(true, onClose);
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    const unlock = lockPageScroll();
    dialog.showModal();
    return () => {
      dialog.close();
      unlock();
    };
  }, []);
  useLayoutEffect(() => { scrollRef.current?.scrollTo({ top: 0, behavior: 'instant' }); }, [step]);
  useLayoutEffect(() => {
    if (errors.mods) scrollRef.current?.scrollTo({ top: 0, behavior: 'instant' });
  }, [errors.mods]);

  return createPortal(
    <dialog ref={dialogRef} aria-label="Crear colección" onCancel={event => { event.preventDefault(); onClose(); }}
      style={viewport ?? undefined}
      className="fixed left-0 top-0 m-0 flex h-dvh w-full max-h-none max-w-none items-center justify-center overflow-hidden border-0 bg-transparent p-0 text-gray-900 backdrop:bg-black/80 backdrop:backdrop-blur-sm dark:text-white md:p-4">
      <form noValidate onSubmit={onSubmit} aria-busy={saving}
        className="flex h-full min-h-0 w-full flex-col overflow-hidden bg-white dark:bg-dark-bg md:max-w-5xl md:rounded-2xl">
        <header className="shrink-0 border-b border-gray-200 bg-white px-2 pt-1.5 dark:border-gray-800 dark:bg-dark-bg md:p-3">
          <div className="mb-2 flex items-center justify-between">
            <PageHeader title="Crear colección" icon={LibraryBig} />
            <button type="button" onClick={onClose} disabled={saving} aria-label="Cerrar"
              className="rounded-xl p-2 text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900 disabled:opacity-50 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-white">
              <X size={22} aria-hidden="true" />
            </button>
          </div>
          <PublicationSteps steps={steps} currentStep={step} onChange={onStepChange}
            canNavigate={canNavigate} errors={errors} disabled={saving} />
        </header>
        <div ref={scrollRef} className="custom-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain bg-white p-3 dark:bg-dark-bg md:p-4">
          <div key={step} className="animate-fade-in-up" style={{ animationDuration: '200ms' }}>{children}</div>
        </div>
        <footer className="shrink-0 border-t border-gray-200 bg-white px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] dark:border-gray-800 dark:bg-dark-bg">
          {error && <p role="alert" className="mb-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/40 dark:bg-red-950/20 dark:text-red-300">{error}</p>}
          <div className="flex items-center justify-between gap-3">
            <button type="button" disabled={step === 0 || saving} onClick={() => onStepChange(step - 1)}
              className="flex h-10 items-center gap-1 rounded-xl border border-gray-300 bg-white px-4 text-sm font-bold text-gray-700 shadow-sm disabled:cursor-not-allowed disabled:opacity-30 dark:border-transparent dark:bg-[#2a2d34] dark:text-white">
              <ChevronLeft size={16} aria-hidden="true" /> Anterior
            </button>
            {lastStep ? (
              <button key="publish" type="submit" disabled={saving}
                className="flex h-10 items-center gap-1.5 rounded-xl bg-primary-600 px-5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-primary-700 disabled:opacity-50">
                {saving ? <InlinePlaceholder size={16} /> : <Upload size={16} aria-hidden="true" />} Publicar
              </button>
            ) : (
              <button key="next" type="button" onClick={event => { event.preventDefault(); onStepChange(step + 1); }}
                className="flex h-10 items-center gap-1.5 rounded-xl bg-primary-600 px-6 text-sm font-bold text-white shadow-sm transition-colors hover:bg-primary-700">
                Siguiente <ChevronRight size={16} aria-hidden="true" />
              </button>
            )}
          </div>
        </footer>
      </form>
    </dialog>, document.body
  );
}

function CollectionCreationForm() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [id] = useVisitState('collection-form-id', uuid());
  const [title, setTitle] = useVisitState('collection-form-title', '');
  const [description, setDescription] = useVisitState('collection-form-description', '');
  const [selected, setSelected] = useVisitState('collection-form-mods', []);
  const [search, setSearch] = useVisitState('collection-picker-search', '');
  const [step, setStep] = useVisitState('collection-form-step', 0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [discard, setDiscard] = useState(false);
  const [invalidStep, setInvalidStep] = useState(null);
  const savingRef = useRef(false);
  const titleValid = Boolean(title.trim());
  const modsValid = selected.length > 0 && selected.length <= MAX_COLLECTION_MODS;
  const valid = titleValid && modsValid;
  const dirty = Boolean(title || description || selected.length);
  const destination = '/colecciones';
  const close = () => {
    if (savingRef.current) return;
    if (dirty) setDiscard(true);
    else leaveOverlayEntry(() => navigate(destination, { replace: true }));
  };

  const canNavigate = target => (target === 0 || titleValid) && (target < 3 || modsValid);
  const changeStep = target => {
    if (savingRef.current) return;
    if (target > 0 && !titleValid) {
      setInvalidStep('name');
      setStep(0);
    } else if (target === 3 && !modsValid) {
      setInvalidStep('mods');
      setStep(2);
    } else {
      setInvalidStep(null);
      setError('');
      setStep(target);
    }
  };

  const submit = async event => {
    event.preventDefault();
    if (step !== steps.length - 1) {
      changeStep(step + 1);
      return;
    }
    if (!valid || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setError('');
    try {
      const savedId = await saveCollection({ id, title, description, mods: selected, create: true });
      showToast('Colección publicada.', 'success');
      leaveOverlayEntry(() => navigate(`/colecciones/${savedId}`, { replace: true }));
    } catch (failure) {
      setError(['22023', '42501'].includes(failure.code) ? failure.message : 'No se pudo guardar la colección. Inténtalo de nuevo.');
      setSaving(false);
      savingRef.current = false;
    }
  };

  const picker = <CollectionModPicker selected={selected} search={search} onSearchChange={setSearch}
    saving={saving} onSelectionChange={setSelected} />;
  const discardDialog = discard && <UnsavedChangesDialog onContinue={() => setDiscard(false)} onDiscard={() => {
    setDiscard(false);
    setTitle('');
    setDescription('');
    setSelected([]);
    setStep(0);
    leaveOverlayEntry(() => navigate(destination, { replace: true }));
  }} />;

  const errors = { name: invalidStep === 'name' && !titleValid, mods: invalidStep === 'mods' && !modsValid };
  return (
      <>
        <CreationWizard step={step} onStepChange={changeStep} canNavigate={canNavigate} errors={errors}
          saving={saving} error={error} onClose={close} onSubmit={submit}>
          {step === 0 && (
            <>
              <StepHeading title="¿Cómo se llama tu colección?">Elige un nombre claro para que la comunidad pueda encontrarla.</StepHeading>
              <input type="text" aria-label="Nombre de la colección" aria-required="true" aria-invalid={errors.name}
                aria-describedby={errors.name ? 'collection-name-error' : undefined} value={title}
                onChange={event => setTitle(event.target.value)} maxLength={MAX_COLLECTION_TITLE} placeholder="Ej. Mis mapas favoritos"
                className={clsx('w-full rounded-2xl border bg-white px-4 py-3 text-base font-medium outline-none shadow-sm transition-colors dark:bg-[#222529] dark:text-white md:text-lg',
                  errors.name ? 'border-red-500' : 'border-gray-300 focus:border-primary-500 dark:border-transparent dark:focus:border-primary-500')} />
              {errors.name && <p id="collection-name-error" role="alert" className="mt-2 text-center text-xs font-semibold text-red-500 md:text-left">El nombre de la colección es obligatorio.</p>}
            </>
          )}
          {step === 1 && (
            <>
              <StepHeading title="Descripción de la colección">Cuenta qué tienen en común los mods que quieres compartir.</StepHeading>
              <textarea aria-label="Descripción" value={description} onChange={event => setDescription(event.target.value)}
                maxLength={MAX_COLLECTION_DESCRIPTION} placeholder="Describe tu colección…"
                className={clsx(field, 'min-h-40 resize-y rounded-2xl px-4 py-3')} />
              <p className="mt-1 text-right text-xs text-gray-500 dark:text-gray-400">{description.length} / {MAX_COLLECTION_DESCRIPTION}</p>
            </>
          )}
          {step === 2 && (
            <>
              <StepHeading title="Selecciona los mods">Busca y añade mods públicos a tu colección. Puedes cambiar su orden cuando quieras.</StepHeading>
              {errors.mods && <p role="alert" className="mb-3 text-center text-xs font-semibold text-red-500 md:text-left">Selecciona al menos un mod para continuar.</p>}
              {picker}
            </>
          )}
          {step === 3 && (
            <>
              <StepHeading title="Resumen de la Publicación">Revisa tu colección y publica cuando todo esté correcto.</StepHeading>
              <PublicationSummary>
                <PublicationSummaryRow label="Nombre" onChange={() => changeStep(0)} disabled={saving}>
                  <h3 className="text-base font-bold text-gray-900 dark:text-white">{title.trim()}</h3>
                </PublicationSummaryRow>
                <PublicationSummaryRow label="Descripción" onChange={() => changeStep(1)} disabled={saving}>
                  <p className="mt-0.5 whitespace-pre-wrap text-sm text-gray-800 dark:text-gray-200">{description.trim() || 'Sin descripción'}</p>
                </PublicationSummaryRow>
                <PublicationSummaryRow label="Mods seleccionados" onChange={() => changeStep(2)} disabled={saving} last
                  details={<CollectionModList mods={selected} />}>
                  <p className="mt-0.5 text-sm font-semibold text-gray-800 dark:text-gray-200">{selected.length} {selected.length === 1 ? 'mod' : 'mods'}</p>
                </PublicationSummaryRow>
              </PublicationSummary>
            </>
          )}
        </CreationWizard>
        {discardDialog}
      </>
  );
}

function CollectionEditorSkeleton() {
  return (
    <PlaceholderGroup label="Cargando colección" className={editorPage}>
      <div className="flex items-center gap-3">
        <Placeholder className="h-9 w-9 rounded-xl" />
        <Placeholder className="h-5 w-40 rounded" />
        <Placeholder className="ml-auto hidden h-3 w-36 rounded sm:inline-block" />
      </div>
      <SummaryPanel title="Información de la colección">
        {[0, 1].map(index => (
          <div key={index} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-3 py-3 sm:px-4">
            <div className="grid items-center gap-2 sm:grid-cols-[9rem_minmax(0,1fr)]">
              <Placeholder className="h-3.5 w-20 rounded" />
              <Placeholder className="h-3.5 w-4/5 max-w-sm rounded" />
            </div>
            <Placeholder className="h-9 w-20 rounded-lg" />
          </div>
        ))}
      </SummaryPanel>
      <SummaryPanel>
        <div className="space-y-3 px-3 py-3 sm:px-4">
          <div className="flex items-center justify-between">
            <Placeholder className="h-3.5 w-24 rounded" />
            <Placeholder className="h-9 w-20 rounded-lg" />
          </div>
          <div className="flex items-center gap-2">
            <Placeholder className="h-12 w-[4.5rem] rounded-lg" />
            <Placeholder className="h-4 w-1/3 rounded" />
          </div>
        </div>
      </SummaryPanel>
    </PlaceholderGroup>
  );
}

function sectionSnapshot(field, value) {
  return field === 'mods' ? JSON.stringify(value.map(mod => mod.id)) : value.trim();
}

function ExistingCollectionEditor({ id, ownerId }) {
  const { showToast } = useToast();
  const [collection, setCollection] = useState(null);
  const [status, setStatus] = useState('loading');
  const [attempt, setAttempt] = useState(0);
  const [editing, setEditing] = useState(null);
  const [editError, setEditError] = useState('');
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    getCollection(id, controller.signal).then(record => {
      if (controller.signal.aborted) return;
      setCollection(record);
      setStatus(record?.owner_id === ownerId ? 'ready' : 'forbidden');
    }).catch(() => {
      if (!controller.signal.aborted) setStatus('error');
    });
    return () => controller.abort();
  }, [id, ownerId, attempt]);

  const reload = () => {
    setStatus('loading');
    setAttempt(value => value + 1);
  };
  const openEditor = field => {
    setEditError('');
    setSearch('');
    setEditing({ field, value: collection[field], updatedAt: collection.updated_at });
  };
  const changeValue = value => {
    setEditing(previous => ({ ...previous, value }));
    if (!editing.conflict) setEditError('');
  };
  const changeMods = update => {
    setEditing(previous => ({ ...previous, value: update(previous.value) }));
    if (!editing.conflict) setEditError('');
  };
  const closeEditor = () => {
    if (savingRef.current) return;
    if (editing.conflict) reload();
    setEditing(null);
    setEditError('');
  };
  const hasChanges = Boolean(editing && sectionSnapshot(editing.field, editing.value) !== sectionSnapshot(editing.field, collection[editing.field]));

  const saveSection = async event => {
    event.preventDefault();
    if (savingRef.current || !hasChanges || editing.conflict) return;
    const { field, value, updatedAt } = editing;
    if (field === 'title' && !value.trim()) {
      setEditError('El nombre de la colección es obligatorio.');
      return;
    }
    if (field === 'mods' && (!value.length || value.length > MAX_COLLECTION_MODS)) {
      setEditError(`Selecciona entre 1 y ${MAX_COLLECTION_MODS} mods.`);
      return;
    }

    savingRef.current = true;
    setSaving(true);
    setEditError('');
    try {
      const saved = await updateCollectionSection({ id, updatedAt, field, value });
      setCollection(previous => field === 'mods'
        ? { ...previous, ...saved, mods: value, mod_count: value.length, preview_images: value.map(mod => mod.imagen).filter(Boolean).slice(0, 3) }
        : { ...previous, ...saved });
      setEditing(null);
      showToast('Cambios guardados correctamente.', 'success');
    } catch (failure) {
      if (failure.code === '40001') {
        setEditing(previous => ({ ...previous, conflict: true }));
        setEditError('La colección cambió desde otra sesión. Cierra este modal y vuelve a abrirlo para revisar los cambios antes de guardar.');
      } else {
        setEditError(['22023', '42501'].includes(failure.code) ? failure.message : 'No se pudo guardar el apartado. Inténtalo de nuevo.');
      }
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  if (status === 'loading') return <CollectionEditorSkeleton />;
  if (status !== 'ready') return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 p-6 text-center">
      <LibraryBig size={48} className="text-gray-400" aria-hidden="true" />
      <h1 className="text-xl font-bold text-gray-900 dark:text-white">{status === 'forbidden' ? 'No puedes editar esta colección' : 'No se pudo cargar la colección'}</h1>
      {status === 'error' && <button type="button" onClick={reload} className="font-semibold text-primary-600 dark:text-primary-400">Reintentar</button>}
    </div>
  );

  return (
    <div className={clsx(editorPage, 'animate-fade-in-up')} style={{ animationDuration: '200ms' }}>
      <header className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <PageHeader title="Editar colección" icon={Edit3} gradientClass="from-primary-500 to-primary-600" />
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500 dark:text-gray-400">
          <span>Creado el <time dateTime={collection.created_at}>{formatContentDate(collection.created_at)}</time></span>
          {collection.updated_at && <span>Modificado el <time dateTime={collection.updated_at}>{formatContentDate(collection.updated_at)}</time></span>}
        </div>
      </header>
      <SummaryPanel title="Información de la colección">
        <SummaryRow field="title" label={sectionLabels.title} onEdit={openEditor}>
          <span className="font-medium text-gray-900 dark:text-white">{collection.title}</span>
        </SummaryRow>
        <SummaryRow field="description" label={sectionLabels.description} onEdit={openEditor} wide>
          <p className="whitespace-pre-wrap leading-relaxed">{collection.description || 'Sin descripción.'}</p>
        </SummaryRow>
      </SummaryPanel>
      <SummaryPanel>
        <SummaryRow field="mods" label={sectionLabels.mods} onEdit={openEditor} wide>
          {collection.mods.length > 0 ? (
            <div className="space-y-2">
              <p className="text-xs font-medium text-gray-500 dark:text-gray-400">{collection.mods.length} {collection.mods.length === 1 ? 'mod' : 'mods'}</p>
              <CollectionModList mods={collection.mods} />
            </div>
          ) : <p className="text-sm text-gray-500 dark:text-gray-400">No hay mods públicos disponibles.</p>}
        </SummaryRow>
      </SummaryPanel>

      {editing && (
        <EditSectionDialog key={editing.field}
          title={`Cambiar ${sectionLabels[editing.field].toLowerCase()}`} wide={editing.field !== 'title'}
          saving={saving} hasChanges={hasChanges && !editing.conflict} hasUnsavedChanges={hasChanges}
          error={editError} onClose={closeEditor} onSubmit={saveSection}>
          {editing.field === 'title' && (
            <div className="space-y-1.5">
              <label htmlFor="edit-collection-title" className="block text-xs font-semibold text-gray-700 dark:text-gray-300">Nombre de la colección *</label>
              <input id="edit-collection-title" type="text" value={editing.value} onChange={event => changeValue(event.target.value)}
                maxLength={MAX_COLLECTION_TITLE} required
                aria-invalid={Boolean(editError && !editing.value.trim())} className={field} />
            </div>
          )}
          {editing.field === 'description' && (
            <div className="space-y-1.5">
              <label htmlFor="edit-collection-description" className="block text-xs font-semibold text-gray-700 dark:text-gray-300">Descripción</label>
              <textarea id="edit-collection-description" value={editing.value} onChange={event => changeValue(event.target.value)}
                maxLength={MAX_COLLECTION_DESCRIPTION} placeholder="Describe tu colección…"
                className={clsx(field, 'min-h-40 resize-y')} />
              <p className="text-right text-xs text-gray-500 dark:text-gray-400">{editing.value.length} / {MAX_COLLECTION_DESCRIPTION}</p>
            </div>
          )}
          {editing.field === 'mods' && (
            <CollectionModPicker modal selected={editing.value} search={search} onSearchChange={setSearch} saving={saving}
              onSelectionChange={changeMods} />
          )}
        </EditSectionDialog>
      )}
    </div>
  );
}

export default function EditarColeccion() {
  const { id } = useParams();
  const { user, loading: authLoading } = useAuth();
  const openLogin = useOpenLogin();

  if (authLoading) return id ? <CollectionEditorSkeleton /> : <PageSkeleton label="Cargando colección" />;
  if (!user) return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 p-6 text-center">
      <LibraryBig size={48} className="text-gray-400" aria-hidden="true" />
      <h1 className="text-xl font-bold text-gray-900 dark:text-white">Inicia sesión para {id ? 'editar' : 'publicar'} una colección</h1>
      <button type="button" onClick={() => openLogin()} className="rounded-xl bg-primary-600 px-5 py-2.5 text-sm font-semibold text-white">Iniciar sesión</button>
    </div>
  );
  return id ? <ExistingCollectionEditor key={[id, user.id].join(':')} id={id} ownerId={user.id} /> : <CollectionCreationForm />;
}
