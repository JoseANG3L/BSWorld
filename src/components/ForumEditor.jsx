import { useId, useRef, useState } from 'react';
import { Eye, Link2, MessageSquarePlus, Pencil, Save, SendHorizontal, Trash2, X } from 'lucide-react';
import { getTypeFilterProps } from '../config/filterIcons';
import { useAuth } from '../context/AuthContext';
import { useContentImageDraft } from '../hooks/useContentImageDraft';
import { useToast } from '../hooks/useToast';
import { deleteForumPost, FORUM_CATEGORIES, isForumImageLink, saveForumPost } from '../services/forum';
import AvatarRenderer from './AvatarRenderer';
import ContentTabs from './ContentTabs';
import ImageFilePicker from './ImageFilePicker';
import ForumTopicContent from './ForumTopicContent';
import { EditSectionDialog } from './SectionEditor';

const tabs = [
  { id: 'write', label: 'Redactar', icon: Pencil },
  { id: 'preview', label: 'Vista previa', icon: Eye },
];
const field = 'block min-w-0 w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm font-normal text-gray-900 placeholder:text-gray-400 dark:border-transparent dark:bg-[#222529] dark:text-white';
const label = 'text-sm font-semibold text-gray-800 dark:text-gray-200';
const errorClass = 'text-xs text-red-600 dark:text-red-400';

function TextField({ name, value, onChange, maxLength, placeholder, multiline = false }) {
  const [touched, setTouched] = useState(false);
  const invalid = touched && !value.trim();
  const Input = multiline ? 'textarea' : 'input';
  return (
    <label className="block space-y-1.5">
      <span className="flex items-center justify-between gap-2">
        <span className={label}>{name}</span>
        <span aria-hidden="true" className="text-xs tabular-nums text-gray-500 dark:text-gray-400">{value.length}/{maxLength}</span>
      </span>
      <Input className={field + (multiline ? ' min-h-28 max-h-60 resize-y leading-relaxed [field-sizing:content]' : ' h-10')}
        value={value} onChange={e => onChange(e.target.value)} onBlur={() => setTouched(true)}
        aria-label={name} aria-invalid={invalid} rows={multiline ? 5 : undefined} maxLength={maxLength} placeholder={placeholder} required />
      {invalid && <span className={errorClass}>Escribe un {name.toLowerCase()}.</span>}
    </label>
  );
}

function TopicPreview({ author, title, content, category, image }) {
  return (
    <article className="min-h-52 min-w-0 space-y-3 py-1">
      <div className="flex items-center gap-2 text-sm font-semibold">
        <span className="h-8 w-8 shrink-0"><AvatarRenderer avatar={author?.avatar} name={author?.username} /></span>
        <span className="truncate" translate="no">{author?.username || 'Usuario'}</span>
      </div>
      <ForumTopicContent draft post={{ title: title.trim(), content: content.trim(), category, image_url: image.trim() }} />
    </article>
  );
}

export default function ForumEditor({ post, onClose, onSaved, deleting = false }) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const tabId = useId();
  const [tab, setTab] = useState('write');
  const [title, setTitle] = useState(post?.title ?? '');
  const [content, setContent] = useState(post?.content ?? '');
  const [category, setCategory] = useState(post?.category || 'General');
  const [image, setImage] = useState(post?.image_url ?? '');
  const [fileError, setFileError] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);
  const imageDraft = useContentImageDraft();
  const file = imageDraft.files.get(image)?.file;
  const reply = Boolean(post?.parent_id);
  const topic = !deleting && !reply;
  const subject = reply ? 'respuesta' : 'tema';
  const invalidImage = topic && !file && image.trim() && !isForumImageLink(image.trim());
  const changed = content.trim() !== (post?.content ?? '').trim() || (topic && (
    title.trim() !== (post?.title ?? '').trim() || image.trim() !== (post?.image_url ?? '').trim() ||
    category !== (post?.category || 'General')
  ));
  const canSave = deleting || Boolean(changed && content.trim() && (reply || title.trim()) && !invalidImage);
  const HeadingIcon = post ? Pencil : MessageSquarePlus;
  const heading = deleting ? 'Eliminar ' + subject : (
    <span className="flex items-center gap-2">
      <HeadingIcon size={19} aria-hidden="true" className="text-primary-600 dark:text-primary-300" />
      {post ? 'Editar ' + subject : 'Crear tema'}
    </span>
  );

  function changeImage(value) {
    imageDraft.discard(image);
    setFileError('');
    setImage(value);
  }

  function pickImage(files) {
    const { urls, errors } = imageDraft.selectFiles(files);
    if (urls.length) changeImage(urls[0]);
    else setFileError(errors[0]);
  }

  async function submit(event) {
    event.preventDefault();
    if (!user || pending.current || !canSave) return;
    pending.current = true;
    setSaving(true);
    setError('');
    try {
      if (deleting) {
        await deleteForumPost(post.id);
        onSaved(null);
        return;
      }
      const imageUrl = file ? (await imageDraft.resolveForSave([image], user.id))[0] : image.trim();
      const saved = await saveForumPost({ userId: user.id, post, title, content, category, imageUrl });
      showToast(post ? 'Cambios guardados.' : 'Tema publicado.', 'success');
      onSaved({ ...saved, content: content.trim(), ...(topic && { title: title.trim(), category, image_url: imageUrl || null }) });
    } catch (cause) {
      setError(cause.code ? 'No se pudo guardar el cambio. Comprueba tus permisos e inténtalo de nuevo.' : cause.message);
      pending.current = false;
      setSaving(false);
    }
  }

  return (
    <EditSectionDialog title={heading} hasChanges={canSave} hasUnsavedChanges={changed}
      danger={deleting} saving={saving} onClose={onClose} onSubmit={submit}
      footerNote={error && <p role="alert" className={errorClass}>{error}</p>}
      confirmText={deleting ? 'Eliminar' : <span>{post ? 'Guardar' : 'Publicar'}<span className="max-[374px]:sr-only">{post ? ' cambios' : ' tema'}</span></span>}
      confirmIcon={deleting ? Trash2 : post ? Save : SendHorizontal}
      savingText={imageDraft.uploadMessage || (deleting ? 'Eliminando…' : post ? 'Guardando…' : 'Publicando…')}>
      {deleting ? (
        <p className="text-sm">{reply ? '¿Quieres eliminar esta respuesta?' : '¿Quieres eliminar este tema y sus respuestas?'} Esta acción no se puede deshacer.</p>
      ) : (
        <>
          {topic && <ContentTabs tabs={tabs} active={tab} onChange={setTab} label="Editor del tema"
            idPrefix={tabId} panelId={`${tabId}-panel`} stretch />}
          <div role={topic ? 'tabpanel' : undefined} id={`${tabId}-panel`} aria-labelledby={topic ? `${tabId}-${tab}` : undefined}>
            <div hidden={tab !== 'write'} className="space-y-4">
              {topic && <TextField name="Título" value={title} onChange={setTitle} maxLength={150} placeholder="¿De qué quieres hablar?" />}
              <TextField name="Mensaje" value={content} onChange={setContent} maxLength={5000} multiline placeholder="Comparte tu pregunta, idea o proyecto…" />
              {topic && (
                <>
                  <fieldset className="min-w-0">
                    <legend className={label + ' mb-1.5'}>Categoría</legend>
                    <div className="grid grid-cols-2 gap-1.5 min-[380px]:grid-cols-3">
                      {[...new Set([...FORUM_CATEGORIES, post?.category].filter(Boolean))].map(name => {
                        const { icon: Icon } = getTypeFilterProps(name);
                        return (
                          <button key={name} type="button" aria-pressed={category === name} onClick={() => setCategory(name)}
                            className="flex min-h-10 min-w-0 items-center justify-center gap-1.5 rounded-xl border border-gray-300 px-1 text-xs font-semibold text-gray-700 transition-colors hover:bg-gray-50 focus-visible:outline-primary-500 aria-pressed:border-primary-500 aria-pressed:bg-primary-50 aria-pressed:text-primary-700 dark:border-transparent dark:bg-[#222529] dark:text-gray-300 dark:hover:bg-white/10 dark:aria-pressed:border-primary-400 dark:aria-pressed:bg-primary-500/15 dark:aria-pressed:text-primary-300">
                            <Icon size={15} aria-hidden="true" className="shrink-0" /><span className="truncate">{name}</span>
                          </button>
                        );
                      })}
                    </div>
                  </fieldset>
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className={label}>Imagen <span className="font-normal text-gray-500 dark:text-gray-400">(opcional)</span></p>
                      {image && <button type="button" onClick={() => changeImage('')} className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 dark:text-red-400">
                        <X size={14} aria-hidden="true" /> Quitar imagen
                      </button>}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <ImageFilePicker label={image ? 'Cambiar imagen' : 'Elegir imagen'} onPick={pickImage} />
                      {file ? <span className="flex min-w-0 flex-1 basis-32 items-center gap-2 text-xs">
                        <img src={image} alt="" className="h-10 w-12 shrink-0 rounded-lg object-cover" /><span className="truncate">{file.name}</span>
                      </span> : (
                        <label className="relative min-w-0 flex-1 basis-32">
                          <Link2 size={16} aria-hidden="true" className="absolute left-3 top-3.5 text-gray-400" />
                          <input type="url" maxLength={2048} aria-label="Enlace de imagen" aria-invalid={Boolean(invalidImage)}
                            className={field + ' h-11 pl-9'} placeholder="Enlace HTTPS" value={image} onChange={e => changeImage(e.target.value)} />
                        </label>
                      )}
                    </div>
                    {(fileError || invalidImage) && <p role="alert" className={errorClass}>{fileError || 'Usa un enlace de imagen válido que empiece por https://.'}</p>}
                    <p className="text-xs text-gray-500 dark:text-gray-400">JPG, PNG, WebP, GIF o AVIF · Máximo 6 MB por archivo.</p>
                  </div>
                </>
              )}
            </div>
            {tab === 'preview' && (
              <>
                <TopicPreview author={post?.users || user} title={title} content={content} category={category}
                  image={invalidImage ? '' : image} />
                {(fileError || invalidImage) && <p role="alert" className={errorClass}>
                  {fileError || 'Revisa el enlace de imagen en Redactar.'}
                </p>}
              </>
            )}
          </div>
        </>
      )}
    </EditSectionDialog>
  );
}
