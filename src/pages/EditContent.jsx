import { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { AlertTriangle, Edit } from 'lucide-react';
import { clsx } from 'clsx';
import { getContentById, updateContent, getUserPublicProfile, getUserByUsername } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { canManageContent } from '../utils/contentPermissions';
import { formatContentDate, getModPublicationDate } from '../utils/contentDate';
import { useToast } from '../hooks/useToast';
import { useContentImageDraft } from '../hooks/useContentImageDraft';
import { isContentImageLink } from '../services/contentImages';
import { getDownloadCount } from '../utils/downloadCount';
import { withDownloadId } from '../utils/downloadId';
import { editableDownload, downloadOptions } from '../utils/downloadProviders';
import { DOWNLOAD_LABELS, CUSTOM_DOWNLOAD_LABEL } from '../config/downloadLabels';
import { MOD_TYPES } from '../config/modTypes';
import { VISIBILITY_OPTIONS } from '../config/visibilityOptions';
import { getContentStatusOption } from '../config/contentStatusOptions';
import SimpleEditor from '../components/SimpleEditor';
import CreatorsInput from '../components/CreatorsInput';
import TagsInput from '../components/TagsInput';
import DownloadsInput from '../components/DownloadsInput';
import { CoverImageInput, GallerySummary, SecondaryGalleryInput } from '../components/GalleryInput';
import AvatarRenderer from '../components/AvatarRenderer';
import MarkdownRenderer from '../components/MarkdownRenderer';
import PageHeader from '../components/PageHeader';
import { Placeholder, PlaceholderGroup } from '../components/Placeholder';
import { SummaryPanel, SummaryRow, EditSectionDialog } from '../components/SectionEditor';
import ModTypeSelector from '../components/ModTypeSelector';
import VisibilitySelector from '../components/VisibilitySelector';
import ContentStatusSelector from '../components/ContentStatusSelector';

const FIELD_LABELS = {
  titulo: 'Título',
  descripcion: 'Descripción',
  tipo: 'Tipo',
  visibilidad: 'Visibilidad',
  estado: 'Estado',
  creadores: 'Créditos',
  tags: 'Etiquetas',
  imagen: 'Imagen de portada',
  galeria: 'Galería secundaria',
  descargas: 'Descargas'
};

const CATEGORY_TAGS = new Set(MOD_TYPES.map(type => type.id));

const PAGE_CLASS = 'mx-auto w-full max-w-7xl p-2 md:p-3';
const SECTION_GRID = 'grid grid-cols-1 items-start gap-3 md:gap-4 lg:grid-cols-2';
const SECTION_COLUMN = 'min-w-0 space-y-3 md:space-y-4';
const PANEL_CLASS = 'overflow-hidden rounded-2xl border border-gray-300 bg-transparent dark:border-white/10 dark:bg-[#1e1e1e]';
const ROW_DIVIDERS = 'divide-y divide-gray-100 dark:divide-white/10';

function optionLabel(field, value) {
  if (field === 'tipo') return MOD_TYPES.find(type => type.id === value)?.title || value;
  if (field === 'visibilidad') return VISIBILITY_OPTIONS.find(option => option.id === value)?.title || value;
  if (field === 'estado') return getContentStatusOption(value)?.title || value;
  return value;
}

function normalizeTags(tipo, tags) {
  return [...new Set([tipo, ...tags]
    .filter(tag => typeof tag === 'string')
    .map(tag => tag.trim())
    .filter(Boolean))];
}

function normalizeDownloads(downloads) {
  if (!Array.isArray(downloads)) return [];

  return downloads.map(withDownloadId).map(entry => {
    const { nombre, ...download } = editableDownload(entry);
    const label = download.label || nombre || '';
    return {
      ...download,
      presetLabel: DOWNLOAD_LABELS.includes(label) ? label : CUSTOM_DOWNLOAD_LABEL,
      label,
      url: download.url || ''
    };
  });
}

function sectionChanges(content, field, value) {
  switch (field) {
    case 'titulo':
    case 'imagen':
      return { [field]: value.trim() };
    case 'creadores':
      return {
        creadores: value.map(creator => ({
          nombre: creator.nombre,
          uid: creator.uid || null,
          imagen: creator.imagen || null
        }))
      };
    case 'tipo':
      return {
        tipo: value,
        tags: normalizeTags(value, content.tags.filter(tag => !CATEGORY_TAGS.has(tag)))
      };
    case 'tags':
      return { tags: normalizeTags(content.tipo, value) };
    case 'galeria':
      return { galeria: value.map(url => url.trim()).filter(Boolean) };
    case 'descargas':
      return {
        descargas: value.filter(download => download.url.trim()).map(({ presetLabel: _presetLabel, variant, ...download }) => ({
          ...download,
          ...(variant?.trim() && { variant: variant.trim() }),
          label: download.label?.trim() || '',
          url: download.url.trim()
        }))
      };
    default:
      return { [field]: value };
  }
}

function editableSnapshot(changes) {
  // Los contadores se concilian con la base de datos al guardar descargas.
  if (!Array.isArray(changes.descargas)) return JSON.stringify(changes);
  return JSON.stringify(changes.descargas.map(({ id, label, url, variant }) => [id, label, url, variant]));
}

function nextStatus(content, changes, role) {
  if (role === 'admin') return changes.estado || content.estado;
  if (['aceptado', 'published'].includes(content.estado)) return 'aceptado';
  if (['borrador', 'draft'].includes(content.estado)) return 'borrador';
  if ((changes.visibilidad || content.visibilidad) === 'privado') return 'aceptado';
  return 'revision';
}

function requiredFieldError(field, changes) {
  if (field === 'titulo' && !changes.titulo) return 'El título es obligatorio.';
  if (field === 'imagen' && !changes.imagen) return 'La imagen de portada es obligatoria.';
  if (field === 'creadores' && !changes.creadores.length) return 'Debes agregar al menos un creador.';
  return '';
}

async function enrichCreators(creators) {
  if (!Array.isArray(creators)) return [];

  return Promise.all(creators.filter(Boolean).map(async entry => {
    const creator = typeof entry === 'string' ? { nombre: entry } : entry;
    let profile = null;
    try {
      if (creator.uid) profile = await getUserPublicProfile(creator.uid);
      else if (creator.nombre) profile = await getUserByUsername(creator.nombre);
    } catch {
      // Los créditos externos conservan sus datos guardados.
    }

    return {
      nombre: profile?.nombre || creator.nombre || 'Desconocido',
      imagen: profile ? profile.imagen || null : creator.imagen || null,
      uid: profile?.uid || creator.uid || null
    };
  }));
}

function EmptyValue({ children }) {
  return <p className="text-sm text-gray-500 dark:text-gray-400">{children}</p>;
}

function DownloadSummary({ downloads }) {
  if (!downloads.length) return <EmptyValue>No hay enlaces de descarga.</EmptyValue>;

  return (
    <ul className={ROW_DIVIDERS}>
      {downloadOptions(downloads).map(({ download, displayLabel }) => (
        <li key={download.id} className="space-y-1 py-2 first:pt-0 last:pb-0">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <span className="font-semibold text-gray-800 dark:text-gray-200">{displayLabel || 'Descarga'}</span>
            <span className="text-xs text-gray-500 dark:text-gray-400">{getDownloadCount(download.count).toLocaleString('es-ES')} descargas</span>
          </div>
          <p className="select-text text-xs leading-relaxed [overflow-wrap:anywhere]">{download.url || 'Sin enlace'}</p>
        </li>
      ))}
    </ul>
  );
}

function PanelSkeleton({ rows, wide = false, heading = true }) {
  return (
    <div className={clsx(PANEL_CLASS, ROW_DIVIDERS)}>
      {heading && <div className="px-3 py-2.5 sm:px-4"><Placeholder className="h-3.5 w-32 rounded" /></div>}
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-3 py-3 sm:px-4">
          <div className={clsx('grid items-center gap-2', !wide && 'sm:grid-cols-[9rem_minmax(0,1fr)]')}>
            <Placeholder className="h-3.5 w-24 rounded" />
            {!wide && <Placeholder className="h-3.5 w-4/5 max-w-sm rounded" />}
          </div>
          <Placeholder className="h-9 w-20 rounded-lg" />
          {wide && <Placeholder className="col-span-2 h-3.5 w-4/5 max-w-sm rounded" />}
        </div>
      ))}
    </div>
  );
}

function EditContentSkeleton() {
  return (
    <PlaceholderGroup label="Cargando contenido" className={clsx(PAGE_CLASS, 'space-y-3 md:space-y-4')}>
      <div className="flex items-center gap-3">
        <Placeholder className="h-9 w-9 rounded-xl" />
        <Placeholder className="h-5 w-40 rounded" />
        <Placeholder className="ml-auto hidden h-3 w-36 rounded sm:inline-block" />
      </div>
      <div className={SECTION_GRID}>
        <div className={SECTION_COLUMN}>
          <PanelSkeleton rows={4} />
          <PanelSkeleton rows={3} wide />
        </div>
        <div className={SECTION_COLUMN}>
          <PanelSkeleton rows={2} wide />
          <PanelSkeleton rows={1} wide heading={false} />
        </div>
      </div>
    </PlaceholderGroup>
  );
}

function ContentEditor({ id, user }) {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const imageDraft = useContentImageDraft();
  const userId = user?.id;
  const userRole = user?.role;
  const loadedRef = useRef(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [content, setContent] = useState(null);
  const [editing, setEditing] = useState(null);
  const [editError, setEditError] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    // Una renovación de sesión puede retirar temporalmente el rol.
    if (!id || !userId || !userRole || loadedRef.current) return;
    let active = true;

    const loadData = async () => {
      try {
        setLoadError(null);
        const data = await getContentById(id, userId, userRole);
        if (!active) return;
        if (!data || !canManageContent({ id: userId, role: userRole }, data.aporte)) {
          setLoadError('No se encontró el contenido o no tienes permisos para editarlo');
          return;
        }

        const creadores = await enrichCreators(data.creadores);
        if (!active) return;
        const tipo = data.tipo || 'complemento';
        setContent({
          ...data,
          titulo: data.titulo || '',
          descripcion: data.descripcion || '',
          tipo,
          imagen: data.imagen || '',
          visibilidad: data.visibilidad || 'publico',
          estado: data.estado || data.status || 'borrador',
          creadores,
          tags: normalizeTags(tipo, Array.isArray(data.tags) ? data.tags : []),
          galeria: Array.isArray(data.galeria) ? data.galeria.filter(url => typeof url === 'string') : [],
          descargas: normalizeDownloads(data.descargas)
        });
        loadedRef.current = true;
      } catch (error) {
        if (!active) return;
        console.error('Error al cargar el contenido:', error);
        setLoadError('Error al cargar el contenido');
      } finally {
        if (active) setLoading(false);
      }
    };

    loadData();
    return () => { active = false; };
  }, [id, userId, userRole]);

  const openEditor = (field) => {
    setEditError(null);
    setEditing({ field, value: content[field] });
  };

  const changeValue = (value) => {
    setEditing(previous => ({ ...previous, value }));
    setEditError(null);
  };

  const closeEditor = () => {
    if (saving) return;
    imageDraft.clear();
    setEditing(null);
    setEditError(null);
  };

  const changes = editing ? sectionChanges(content, editing.field, editing.value) : null;
  const hasChanges = editing && editableSnapshot(changes) !== editableSnapshot(sectionChanges(content, editing.field, content[editing.field]));

  const saveSection = async (event) => {
    event.preventDefault();
    if (saving || !hasChanges) return;

    const { field } = editing;
    if (!canManageContent(user, content.aporte) || (field === 'estado' && userRole !== 'admin')) {
      setEditError({ message: 'No tienes permiso para editar este apartado.' });
      return;
    }

    const requiredError = requiredFieldError(field, changes);
    if (requiredError) {
      setEditError({ message: requiredError, validation: true });
      return;
    }
    if (field === 'imagen' && !imageDraft.files.has(changes.imagen) && !isContentImageLink(changes.imagen)) {
      setEditError({ message: 'Selecciona un archivo o usa un enlace válido para la portada.', validation: true });
      return;
    }

    const nextContent = { ...content, ...changes };
    const complete = !['titulo', 'imagen', 'creadores'].some(required => requiredFieldError(required, nextContent));
    if (!complete && (field === 'estado' || field === 'visibilidad')) {
      setEditError({ message: 'Completa el título, la imagen de portada y los créditos antes de cambiar este apartado.' });
      return;
    }

    setSaving(true);
    setEditError(null);
    try {
      // Los contenidos antiguos incompletos pueden corregirse campo por campo.
      const estado = complete ? nextStatus(content, changes, userRole) : content.estado;
      const payload = { ...changes };
      if (estado !== content.estado) payload.estado = estado;
      if (field === 'imagen') {
        const [imagen] = await imageDraft.resolveForSave([changes.imagen], userId);
        payload.imagen = imagen;
      } else if (field === 'galeria') {
        payload.galeria = await imageDraft.resolveForSave(changes.galeria, userId);
      }

      const saved = await updateContent(id, payload);
      const updated = { ...payload, ...saved };
      if (Array.isArray(payload.descargas)) {
        updated.descargas = normalizeDownloads(saved.descargas ?? payload.descargas);
      }

      setContent(previous => ({ ...previous, ...updated }));
      imageDraft.clear();
      setEditing(null);

      const message = estado === 'revision'
        ? 'Tus cambios se guardaron y quedaron en revisión.'
        : estado === 'borrador'
          ? 'Tu borrador se actualizó correctamente.'
          : 'Cambios guardados correctamente.';
      showToast(message, 'success');
    } catch (error) {
      console.error('Error guardando cambios:', error);
      setEditError({ message: error?.message || 'Error al guardar los cambios.' });
    } finally {
      setSaving(false);
    }
  };

  if (loading || (!content && !loadError)) return <EditContentSkeleton />;

  if (!content || (userRole && !canManageContent(user, content.aporte))) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <AlertTriangle className="mx-auto mb-4 text-red-500" size={48} />
          <p className="text-gray-600 dark:text-gray-400">{loadError || 'No tienes permiso para editar este contenido'}</p>
          <button type="button" onClick={() => navigate(-1)} className="mt-4 rounded-lg bg-primary-600 px-4 py-2 text-white hover:bg-primary-700">
            Volver
          </button>
        </div>
      </div>
    );
  }

  const publicationDate = getModPublicationDate(content);
  const renderEditor = () => {
    const { field, value } = editing;
    const invalid = Boolean(editError?.validation);

    switch (field) {
      case 'titulo':
        return (
          <div className="space-y-1.5">
            <label htmlFor="edit-content-title" className="block text-xs font-semibold text-gray-700 dark:text-gray-300">Título *</label>
            <input
              id="edit-content-title"
              type="text"
              name="titulo"
              value={value}
              onChange={event => changeValue(event.target.value)}
              aria-invalid={invalid}
              required
              className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none dark:bg-[#222529] dark:text-white"
            />
          </div>
        );
      case 'descripcion':
        return <SimpleEditor autoGrow value={value} onChange={changeValue} placeholder="Describe tu contenido..." label="Descripción" />;
      case 'tipo':
        return <ModTypeSelector value={value} onChange={changeValue} showHeading={false} />;
      case 'visibilidad':
        return <VisibilitySelector value={value} onChange={changeValue} showHeading={false} />;
      case 'estado':
        return <ContentStatusSelector value={value} onChange={changeValue} />;
      case 'creadores':
        return <CreatorsInput creators={value} onChange={changeValue} error={invalid} placeholder="Buscar usuario..." inlineSuggestions />;
      case 'tags':
        return <TagsInput tags={value} onChange={changeValue} fixedTags={[content.tipo]} />;
      case 'descargas':
        return <DownloadsInput downloads={value} onChange={changeValue} inlineOptions />;
      case 'imagen':
        return <CoverImageInput mainImage={value} mainImageError={invalid} onMainImageChange={changeValue} imageDraft={imageDraft} />;
      case 'galeria':
        return <SecondaryGalleryInput gallery={value} onChange={changeValue} imageDraft={imageDraft} />;
      default:
        return null;
    }
  };

  return (
    <div className={clsx(PAGE_CLASS, 'space-y-3 pb-5 animate-fade-in-up md:space-y-4')} style={{ animationDuration: '200ms' }}>
      <header className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <PageHeader title="Editar Contenido" icon={Edit} gradientClass="from-primary-500 to-primary-600" />
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500 dark:text-gray-400">
          <span>Creado el <time dateTime={publicationDate}>{formatContentDate(publicationDate)}</time></span>
          {content.actualizado && <span>Modificado el <time dateTime={content.actualizado}>{formatContentDate(content.actualizado)}</time></span>}
        </div>
      </header>

      <div className={SECTION_GRID}>
        <div className={SECTION_COLUMN}>
          <SummaryPanel title="Información general">
            <SummaryRow field="titulo" label={FIELD_LABELS.titulo} onEdit={openEditor}>
              <span className="font-medium text-gray-900 dark:text-white">{content.titulo || 'Sin título'}</span>
            </SummaryRow>
            <SummaryRow field="tipo" label={FIELD_LABELS.tipo} onEdit={openEditor}>{optionLabel('tipo', content.tipo)}</SummaryRow>
            <SummaryRow field="visibilidad" label={FIELD_LABELS.visibilidad} onEdit={openEditor}>{optionLabel('visibilidad', content.visibilidad)}</SummaryRow>
            <SummaryRow field="estado" label={FIELD_LABELS.estado} onEdit={userRole === 'admin' ? openEditor : undefined}>{optionLabel('estado', content.estado)}</SummaryRow>
          </SummaryPanel>

          <SummaryPanel title="Detalles del contenido">
            <SummaryRow field="descripcion" label={FIELD_LABELS.descripcion} onEdit={openEditor} wide>
              {content.descripcion.trim()
                ? <MarkdownRenderer content={content.descripcion} compact className="min-w-0" />
                : <EmptyValue>Sin descripción.</EmptyValue>}
            </SummaryRow>
            <SummaryRow field="creadores" label={FIELD_LABELS.creadores} onEdit={openEditor} wide>
              {content.creadores.length ? (
                <ul className="flex flex-wrap gap-2">
                  {content.creadores.map((creator, index) => (
                    <li key={index} className="flex max-w-full items-center gap-1.5 rounded-full bg-gray-100 py-1 pl-1 pr-2.5 text-xs font-medium text-gray-700 dark:bg-white/5 dark:text-gray-300">
                      <span className="h-6 w-6 shrink-0 overflow-hidden rounded-full"><AvatarRenderer avatar={creator.imagen} name={creator.nombre} /></span>
                      <span className="min-w-0 [overflow-wrap:anywhere]">{creator.nombre}</span>
                    </li>
                  ))}
                </ul>
              ) : <EmptyValue>No hay creadores.</EmptyValue>}
            </SummaryRow>
            <SummaryRow field="tags" label={FIELD_LABELS.tags} onEdit={openEditor} wide>
              <ul className="flex flex-wrap gap-1.5">
                {content.tags.map(tag => (
                  <li key={tag} className="max-w-full rounded-lg bg-gray-100 px-2.5 py-1 text-xs text-gray-700 [overflow-wrap:anywhere] dark:bg-white/5 dark:text-gray-300">{tag}</li>
                ))}
              </ul>
            </SummaryRow>
          </SummaryPanel>
        </div>

        <div className={SECTION_COLUMN}>
          <SummaryPanel title="Multimedia">
            <SummaryRow field="imagen" label={FIELD_LABELS.imagen} onEdit={openEditor} wide>
              {content.imagen ? <GallerySummary urls={[content.imagen]} cover /> : <EmptyValue>Sin imagen de portada.</EmptyValue>}
            </SummaryRow>
            <SummaryRow field="galeria" label={FIELD_LABELS.galeria} onEdit={openEditor} wide>
              {content.galeria.length ? <GallerySummary urls={content.galeria} /> : <EmptyValue>No hay elementos en la galería.</EmptyValue>}
            </SummaryRow>
          </SummaryPanel>

          <SummaryPanel>
            <SummaryRow field="descargas" label={FIELD_LABELS.descargas} onEdit={openEditor} wide>
              <DownloadSummary downloads={content.descargas} />
            </SummaryRow>
          </SummaryPanel>
        </div>
      </div>

      {editing && (
        <EditSectionDialog
          key={editing.field}
          title={'Cambiar ' + FIELD_LABELS[editing.field].toLowerCase()}
          wide={['descripcion', 'tipo', 'visibilidad', 'creadores', 'galeria', 'descargas'].includes(editing.field)}
          saving={saving}
          savingText={imageDraft.uploadMessage || undefined}
          hasChanges={hasChanges}
          error={editing.field === 'creadores' && editError?.validation ? null : editError?.message}
          onClose={closeEditor}
          onSubmit={saveSection}
        >
          {renderEditor()}
        </EditSectionDialog>
      )}
    </div>
  );
}

export default function EditContent() {
  const { id } = useParams();
  const { user } = useAuth();
  return <ContentEditor key={[id, user?.id].join(':')} id={id} user={user} />;
}
