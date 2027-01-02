import { useId, useRef, useState } from 'react';
import { Check, FileText, Images, Link2, MessageSquarePlus, Pencil, Plus, Save, SendHorizontal, ShieldCheck, Trash2, Undo2 } from 'lucide-react';
import ContentTabs from './ContentTabs';
import CreatorsInput from './CreatorsInput';
import { CoverImageInput, SecondaryGalleryInput } from './GalleryInput';
import { EditSectionDialog } from './SectionEditor';
import { useContentImageDraft } from '../hooks/useContentImageDraft';
import { useToast } from '../hooks/useToast';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../services/supabaseClient';
import { profileChanges, profileFields, serverImageLinkError, serverUrl, submitServerProfile } from '../services/serverProfiles';
import defaultBanner from '../assets/banner-server.webp';

const fieldClass = 'block w-full min-w-0 rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 dark:border-transparent dark:bg-[#222529] dark:text-white';
const labelClass = 'mb-1.5 block text-sm font-semibold text-gray-800 dark:text-gray-200';
const fieldNames = { banner: 'Banner', description: 'Descripción', creators: 'Creadores', links: 'Redes', images: 'Imágenes' };
const editorTabs = [
  { id: 'data', label: 'Datos y redes', icon: FileText },
  { id: 'media', label: 'Imágenes', icon: Images }
];

function EditorFooter({ suggest, changed, onUndo, saving, error }) {
  if (error) return <p role="alert" className="text-sm font-medium text-red-600 dark:text-red-400">{error}</p>;
  if (!changed.length) return (
    <p className="flex items-start gap-2 text-xs leading-5 text-gray-600 dark:text-gray-400">
      <ShieldCheck size={16} className="mt-0.5 shrink-0 text-primary-600 dark:text-primary-300" aria-hidden="true" />
      {suggest ? 'Un administrador revisará tu propuesta antes de publicarla.' : 'Los cambios se publicarán en la ficha del servidor al guardar.'}
    </p>
  );
  return (
    <div className="flex max-h-20 flex-wrap items-center gap-1.5 overflow-y-auto text-xs">
      <span role="status" className="mr-1 font-medium text-gray-600 dark:text-gray-300">
        {changed.length === 1 ? '1 cambio' : `${changed.length} cambios`}
      </span>
      {changed.map(key => (
        <button type="button" key={key} onClick={() => onUndo(key)} disabled={saving}
          aria-label={`Deshacer cambios en ${fieldNames[key]}`} title={`Deshacer cambios en ${fieldNames[key]}`}
          className="inline-flex min-h-8 items-center gap-1.5 rounded-lg bg-primary-50 px-2 font-semibold text-primary-700 transition-colors hover:bg-primary-100 dark:bg-primary-500/15 dark:text-primary-300 dark:hover:bg-primary-500/25">
          {fieldNames[key]} <Undo2 size={14} aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}

function ServerLinksInput({ links, onChange }) {
  const values = links.length ? links : [''];
  const inputs = useRef([]);
  function addLink() {
    const empty = values.findIndex(link => !link.trim());
    if (empty < 0) onChange([...values, '']);
    requestAnimationFrame(() => inputs.current[empty < 0 ? values.length : empty]?.focus());
  }

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">Redes y enlaces</h3>
        <button type="button" onClick={addLink}
          className="inline-flex min-h-8 items-center gap-1 text-xs font-semibold text-primary-600 hover:underline dark:text-primary-300">
          <Plus size={16} aria-hidden="true" /> Añadir enlace
        </button>
      </div>
      <div className="space-y-2">
        {values.map((value, index) => {
          const invalid = Boolean(value.trim() && !serverUrl(value));
          return (
            <div key={index} className="flex items-start gap-2">
              <div className="relative min-w-0 flex-1">
                <Link2 className="pointer-events-none absolute left-3 top-3 text-gray-400" size={16} aria-hidden="true" />
                <input type="url" ref={input => { inputs.current[index] = input; }} className={`${fieldClass} h-10 pl-9`}
                  aria-label={`Enlace ${index + 1}`} aria-invalid={invalid} placeholder="https://discord.gg/…" value={value}
                  onChange={event => onChange(values.map((link, i) => i === index ? event.target.value : link))} />
                {invalid && <p role="alert" className="mt-1 text-xs text-red-600 dark:text-red-400">Escribe un enlace válido que empiece por https://.</p>}
              </div>
              {(value || values.length > 1) && <button type="button" aria-label={`Eliminar enlace ${index + 1}`}
                className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-gray-500 transition-colors hover:bg-red-500/10 hover:text-red-600 dark:text-gray-400 dark:hover:text-red-400"
                onClick={() => onChange(values.filter((_, i) => i !== index))}><Trash2 size={17} /></button>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function currentValue(profile, key) {
  if (key === 'creators') return profile.creators.map(item => item.nombre).join(', ');
  if (key === 'description' || key === 'banner') return profile[key];
  return profile[key].join('\n');
}

export default function ServerProfileEditor({ server, profile, proposal, reviewId, suggestion = false, onClose, onSaved }) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const suggest = suggestion || user?.role !== 'admin';
  const tabbed = !reviewId;
  const initial = proposal || profile;
  const [draft, setDraft] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('data');
  const tabId = useId();
  const pending = useRef(false);
  const imageDraft = useContentImageDraft();
  const changed = Object.keys(profileChanges(profile, draft));
  const dirty = proposal ? Object.keys(profileChanges(initial, draft)).length > 0 : changed.length > 0;
  const update = (key, value) => {
    setError('');
    setDraft(previous => ({ ...previous, [key]: value }));
  };
  const undo = key => {
    if (key === 'banner') imageDraft.discard(draft.banner);
    if (key === 'images') draft.images.forEach(imageDraft.discard);
    update(key, initial[key]);
  };
  const TitleIcon = suggest ? MessageSquarePlus : Pencil;
  const title = reviewId ? 'Revisar sugerencia' : (
    <span className="flex items-center gap-2">
      <TitleIcon size={19} className="text-primary-600 dark:text-primary-300" aria-hidden="true" />
      {suggest ? 'Sugerir cambios' : 'Editar servidor'}
    </span>
  );
  const confirmText = reviewId ? 'Publicar cambios' : (
    <span>{suggest ? 'Enviar' : 'Guardar'}<span className="max-[374px]:sr-only">{suggest ? ' sugerencia' : ' cambios'}</span></span>
  );

  async function submit(event) {
    event.preventDefault();
    if (!changed.length || pending.current || !user) return;
    const fields = profileFields(draft);
    const media = [fields.banner, ...fields.images];
    const invalidLinks = fields.links.some(link => !serverUrl(link));
    if (invalidLinks || media.some(src => src && !imageDraft.files.has(src) && serverImageLinkError(src))) {
      const form = event.currentTarget;
      setTab(invalidLinks ? 'data' : 'media');
      requestAnimationFrame(() => {
        const invalid = form.querySelector('input[aria-invalid="true"]');
        invalid?.focus({ preventScroll: true });
        invalid?.scrollIntoView({ block: 'center' });
      });
      return;
    }
    pending.current = true;
    setSaving(true);
    setError('');
    try {
      [fields.banner, ...fields.images] = await imageDraft.resolveForSave(media, user.id);
      await submitServerProfile(supabase, { server, profile, fields, suggest, reviewId });
      showToast(reviewId ? 'Sugerencia publicada.' : suggest ? 'Sugerencia enviada a revisión.' : 'Ficha del servidor actualizada.', 'success');
      onSaved(suggest ? null : { ...fields, creators: draft.creators });
    } catch (err) {
      if (err.code === '23505') setError('Ya tienes una sugerencia pendiente de revisión para este servidor.');
      else if (err.code === '40001') setError('Otro administrador ya revisó esta sugerencia.');
      else if (err.code === '42501') setError('No tienes permiso para realizar esta acción.');
      else setError(suggest ? 'No se pudo enviar la sugerencia. Inténtalo de nuevo.' : 'No se pudieron guardar los cambios. Inténtalo de nuevo.');
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }

  const bannerInput = (
    <CoverImageInput banner fallbackImage={defaultBanner} mainImage={draft.banner} onMainImageChange={value => update('banner', value)}
      getLinkError={serverImageLinkError} imageDraft={imageDraft} />
  );

  return (
    <EditSectionDialog title={title} wide={!tabbed} onClose={onClose} onSubmit={submit} error={!tabbed && error} saving={saving}
      hasChanges={Boolean(user && changed.length)} hasUnsavedChanges={dirty}
      footerNote={tabbed && <EditorFooter suggest={suggest} changed={changed} onUndo={undo} saving={saving} error={error} />}
      confirmIcon={reviewId ? Check : suggest ? SendHorizontal : Save}
      confirmText={confirmText}
      savingText={imageDraft.uploadMessage || (suggest ? 'Enviando…' : 'Guardando…')}>
      <div className="flex min-w-0 items-center gap-3">
        {tabbed && <img src={profile.banner || defaultBanner} alt="" referrerPolicy="no-referrer"
          className="h-11 w-16 shrink-0 rounded-xl object-cover" onError={event => {
            if (event.currentTarget.getAttribute('src') !== defaultBanner) event.currentTarget.src = defaultBanner;
          }} />}
        <div className="min-w-0">
          <p className="line-clamp-2 break-words text-sm font-bold" title={server.name}>{server.name}</p>
          <p className="mt-0.5 break-all text-xs text-gray-500 dark:text-gray-400">{server.id}</p>
        </div>
      </div>
      {tabbed && <ContentTabs tabs={editorTabs} active={tab} stretch onChange={setTab}
        label={suggest ? 'Secciones de la sugerencia' : 'Secciones del servidor'} idPrefix={tabId} panelId={`${tabId}-panel`} />}
      {reviewId && (
        <div className="space-y-2 text-sm text-gray-600 dark:text-gray-300">
          <p>Revisa la propuesta en los campos de abajo. Puedes corregirla antes de publicar.</p>
          {Object.keys(profileChanges(profile, proposal)).map(key => (
            <details key={key}>
              <summary className="cursor-pointer font-medium">{fieldNames[key]} · Ver versión actual</summary>
              <p className="mt-1 whitespace-pre-wrap text-xs [overflow-wrap:anywhere]">{currentValue(profile, key) || 'Sin datos'}</p>
            </details>
          ))}
          {!changed.length && <p>La ficha ya coincide con esta propuesta.</p>}
        </div>
      )}
      {!tabbed && bannerInput}
      <div id={`${tabId}-panel`} role={tabbed ? 'tabpanel' : undefined} aria-labelledby={tabbed ? `${tabId}-${tab}` : undefined}>
        <div hidden={tabbed && tab !== 'data'} className="space-y-4">
          <label className="block">
            <span className={labelClass}>Descripción</span>
            <textarea rows={tabbed ? 3 : 4} placeholder="Describe los modos de juego, las reglas o los horarios…" value={draft.description}
              onChange={event => update('description', event.target.value)}
              className={`${fieldClass} min-h-20 resize-y leading-relaxed ${tabbed ? 'max-h-52 [field-sizing:content]' : ''}`} />
          </label>
          <div>
            <p className={labelClass}>Creadores del servidor</p>
            <CreatorsInput creators={draft.creators} onChange={value => update('creators', value)}
              inlineSuggestions withBorder={false} showAddButton={tabbed} placeholder={tabbed ? 'Buscar creador' : 'Buscar o añadir un creador'} />
            <p className="mt-1.5 text-xs text-gray-500 dark:text-gray-400">
              Selecciona un perfil o escribe un nombre y pulsa {tabbed ? '«Añadir»' : 'Enter'}.
            </p>
          </div>
          <ServerLinksInput links={draft.links} onChange={links => update('links', links)} />
        </div>
        <div hidden={tabbed && tab !== 'media'} className={tabbed ? 'space-y-5' : 'mt-4 space-y-4'}>
          {tabbed && bannerInput}
          <SecondaryGalleryInput title="Imágenes del servidor" placeholder="Enlace URL de la imagen" imageDraft={imageDraft}
            getLinkError={serverImageLinkError} gallery={draft.images} onChange={images => update('images', images)} />
        </div>
      </div>
    </EditSectionDialog>
  );
}
