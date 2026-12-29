import { useOverlayBack } from '../hooks/useOverlayBack';
import { useVisibleViewport } from '../hooks/useVisibleViewport';
import React, { useState, useEffect, useRef } from 'react';
import { Save, Plus, Trash2, Image as ImageIcon, Tag, User, CheckCircle, X, ChevronRight, ChevronLeft, AlertTriangle, PlayCircle, FileText, Upload, Globe, Eye, Sparkles, Gamepad2, Edit3 } from 'lucide-react';
import { clsx } from 'clsx';
import { createContent, updateContent } from '../services/api';
import { supabase } from '../services/supabaseClient';
import { fetchUserProfile } from '../services/authProfile';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../hooks/useToast';
import { useContentImageDraft } from '../hooks/useContentImageDraft';
import { isContentImageLink } from '../services/contentImages';
import SimpleEditor from "../components/SimpleEditor";
import AvatarRenderer from '../components/AvatarRenderer';
import CreatorsInput from '../components/CreatorsInput';
import TagsInput from '../components/TagsInput';
import DownloadsInput from '../components/DownloadsInput';
import { CoverImageInput, SecondaryGalleryInput } from '../components/GalleryInput';
import { createPortal } from 'react-dom';
import { InlinePlaceholder } from '../components/Placeholder';
import PageHeader from '../components/PageHeader';
import ModTypeSelector from '../components/ModTypeSelector';
import VisibilitySelector from '../components/VisibilitySelector';
import UnsavedChangesDialog from '../components/UnsavedChangesDialog';
import PublicationSteps from '../components/PublicationSteps';
import { PublicationSummary, PublicationSummaryRow } from '../components/PublicationSummary';
import { DEFAULT_DOWNLOAD_LABEL } from '../config/downloadLabels';

const RECOMMENDED_TAGS = ["api 9", "api 8", "api 7", "api 6", "api 4", "divertido", "multijugador", "pvp"];

const SUBMISSION_ERROR_REASONS = {
  '42501': 'Tu cuenta no tiene permiso para guardar el contenido. Vuelve a iniciar sesión e inténtalo de nuevo.',
  '23503': 'No se encontró el perfil o una referencia asociada al mod.',
  '23505': 'Ya existe un registro con los mismos datos. Revisa la información e inténtalo de nuevo.',
  '23502': 'El servidor requiere un dato obligatorio que falta en el formulario.',
  '23514': 'Uno de los datos no cumple las condiciones de guardado.',
  '22P02': 'El formato de uno de los datos enviados no es válido.',
  '22001': 'Uno de los campos excede la longitud permitida.',
  PGRST116: 'El registro que intentas guardar no está disponible o no es accesible.',
  PGRST204: 'La configuración de la base de datos no admite uno de los campos enviados.',
};

function getSubmissionError(error, phase) {
  if (phase === 'images') return { message: `${error.message} Tus datos siguen en el formulario.` };
  const code = typeof error?.code === 'string' && /^[a-z0-9_]+$/i.test(error.code) ? error.code : '';
  const status = Number(error?.status);
  const reference = [code && `Código ${code}`, status >= 400 && status <= 599 && `HTTP ${status}`].filter(Boolean).join(' · ');
  const isNetworkError = /failed to fetch|network|timeout|timed out|connection/i.test(error?.message || '') || error?.name === 'AbortError';

  let reason = SUBMISSION_ERROR_REASONS[code];
  if (phase === 'profile' && code === '23505') reason = 'No se pudo crear el perfil porque su nombre u otro dato de registro ya está en uso.';
  if (!reason && (status === 429 || code === 'over_request_rate_limit')) reason = 'Se recibieron demasiadas solicitudes. Espera un momento y vuelve a intentarlo.';
  if (!reason && isNetworkError) reason = 'No se pudo conectar con el servidor. Comprueba tu conexión y vuelve a intentarlo.';
  if (!reason && status >= 500 && status <= 599) reason = 'El servidor devolvió un error interno al procesar el guardado. Vuelve a intentarlo en unos momentos.';
  if (!reason && phase === 'session') reason = 'No se pudo verificar tu sesión. Vuelve a iniciar sesión.';
  if (!reason && phase === 'profile') reason = 'No se pudo cargar o preparar tu perfil. Revisa la configuración de tu cuenta.';
  if (!reason) reason = reference
    ? 'El servidor no pudo guardar los datos del mod. Vuelve a intentarlo o comunica el código de error al soporte.'
    : 'Ocurrió un error inesperado al guardar los datos del mod. Vuelve a intentarlo.';

  return { message: `${reason} Tus datos siguen en el formulario.`, reference };
}

const SubirMod = ({ isOpen, onClose }) => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const imageDraft = useContentImageDraft();
  const clearImageDraft = imageDraft.clear;
  
  const [loading, setLoading] = useState(false);
  const submitting = useRef(false);
  const savedSubmission = useRef(null);
  const [currentStep, setCurrentStep] = useState(0);
  const visibleViewport = useVisibleViewport(isOpen);

  // --- CONTROL DE ERRORES VISUALES EN ROJO ---
  const [errors, setErrors] = useState({
    titulo: false,
    imagen: false,
    creadores: false
  });

  // --- MODAL DE ERRORES ---
  const [modal, setModal] = useState({ isOpen: false, title: '', message: '', reference: '' });
  const closeModal = () => setModal(prev => ({ ...prev, isOpen: false }));
  const [confirmLeaving, setConfirmLeaving] = useState(false);

  // FORMULARIO CENTRALIZADO
  const [formData, setFormData] = useState({
    titulo: '',
    descripcion: '',
    tipo: 'complemento',
    imagen: '',
    visibilidad: 'publico',
    tags: [],
    galeria: [], 
    descargas: [{ presetLabel: DEFAULT_DOWNLOAD_LABEL, label: DEFAULT_DOWNLOAD_LABEL, url: '' }]
  });

  const [hasChanges, setHasChanges] = useState(false);
  const [selectedCreators, setSelectedCreators] = useState([]);
  const validCover = imageDraft.files.has(formData.imagen) || isContentImageLink(formData.imagen);

  const canNavigateToStep = (targetStep) => {
    if (targetStep > 0 && !formData.titulo.trim()) return false;
    if (targetStep > 2 && selectedCreators.length === 0) return false;
    if (targetStep > 4 && !validCover) return false;
    return true;
  };

  const handleStepClick = (index) => {
    if (loading) return;
    if (index > 0 && !formData.titulo.trim()) {
      setErrors(prev => ({ ...prev, titulo: true }));
      return;
    }
    if (index > 2 && selectedCreators.length === 0) {
      setErrors(prev => ({ ...prev, creadores: true }));
      return;
    }
    if (index > 4 && !validCover) {
      setErrors(prev => ({ ...prev, imagen: true }));
      return;
    }
    setCurrentStep(index);
  };

  const steps = [
    { id: 'titulo', label: 'Nombre', icon: FileText },
    { id: 'tipo', label: 'Categoría', icon: Gamepad2 },
    { id: 'creadores', label: 'Creadores', icon: User },
    { id: 'descripcion', label: 'Detalles', icon: Edit3 },
    { id: 'imagenes', label: 'Multimedia', icon: ImageIcon },
    { id: 'descargas', label: 'Archivos', icon: Upload },
    { id: 'visibilidad', label: 'Privacidad', icon: Globe },
    { id: 'resumen', label: 'Finalizar', icon: CheckCircle },
  ];

  // Bloqueo estricto del scroll en el cuerpo y documento
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      document.documentElement.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
      document.documentElement.style.overflow = 'unset';
      clearImageDraft();
      setCurrentStep(0);
      setFormData({
        titulo: '',
        descripcion: '',
        tipo: 'complemento',
        imagen: '',
        visibilidad: 'publico',
        tags: [],
        galeria: [],
        descargas: [{ presetLabel: DEFAULT_DOWNLOAD_LABEL, label: DEFAULT_DOWNLOAD_LABEL, url: '' }]
      });
      setHasChanges(false);
      savedSubmission.current = null;
      setConfirmLeaving(false);
      setSelectedCreators([]);
      setErrors({ titulo: false, imagen: false, creadores: false });
    }
    return () => {
      document.body.style.overflow = 'unset';
      document.documentElement.style.overflow = 'unset';
    };
  }, [isOpen, user?.id, user?.uid, clearImageDraft]);

  useEffect(() => {
    const hasData = formData.titulo || formData.descripcion || formData.imagen
      || formData.tipo !== 'complemento' || formData.visibilidad !== 'publico'
      || formData.tags.length > 0 || formData.galeria.length > 0
      || formData.descargas.some(d => d.url) || selectedCreators.length > 0;
    setHasChanges(Boolean(hasData));
  }, [formData, selectedCreators]);

  useEffect(() => {
    if (formData.titulo) setErrors(prev => ({ ...prev, titulo: false }));
    if (formData.imagen) setErrors(prev => ({ ...prev, imagen: false }));
    if (selectedCreators.length > 0) setErrors(prev => ({ ...prev, creadores: false }));
  }, [formData.titulo, formData.imagen, selectedCreators]);

  const handleClose = () => {
    if (loading) return;
    if (hasChanges) {
      setConfirmLeaving(true);
    } else {
      if (onClose) onClose();
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleDescriptionChange = (value) => setFormData(prev => ({ ...prev, descripcion: value }));

  const handleNextStep = () => {
    if (currentStep === 0 && !formData.titulo.trim()) {
      setErrors(prev => ({ ...prev, titulo: true }));
      return;
    }
    if (currentStep === 2 && selectedCreators.length === 0) {
      setErrors(prev => ({ ...prev, creadores: true }));
      return;
    }
    if (currentStep === 4 && !validCover) {
      setErrors(prev => ({ ...prev, imagen: true }));
      return;
    }
    if (currentStep < steps.length - 1) {
      setCurrentStep(currentStep + 1);
    }
  };

  const handlePrevStep = () => {
    if (currentStep > 0) setCurrentStep(currentStep - 1);
  };

  const handleSubmitForm = async (action) => {
    if (submitting.current) return;
    const isDraft = action === 'draft';
    const errorTitle = isDraft ? 'No se pudo guardar el borrador' : 'No se pudo publicar el mod';
    const hasTituloError = !formData.titulo.trim();
    const hasImagenError = !validCover;
    const hasCreadoresError = selectedCreators.length === 0;

    if (hasTituloError || hasImagenError || hasCreadoresError) {
      const missingFields = [hasTituloError && 'nombre del mod', hasCreadoresError && 'al menos un creador', hasImagenError && 'un archivo o enlace válido para la portada'].filter(Boolean);
      setErrors({ titulo: hasTituloError, imagen: hasImagenError, creadores: hasCreadoresError });
      setModal({ 
        isOpen: true, 
        title: 'Campos incompletos', 
        message: `Completa los siguientes campos (${missingFields.join(', ')}) antes de guardar. Tus datos siguen en el formulario.`
      });
      return;
    }
    
    submitting.current = true;
    setLoading(true);
    let phase = 'session';
    try {
      const { data: { user: authenticatedUser }, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!authenticatedUser || authenticatedUser.id !== user?.id) {
        setModal({ isOpen: true, title: errorTitle, message: 'La sesión ya no está disponible o la cuenta ha cambiado. Vuelve a iniciar sesión. Tus datos siguen en el formulario.' });
        return;
      }

      // La sesión puede estar disponible antes de que se haya creado el perfil público.
      phase = 'profile';
      const profile = await fetchUserProfile(authenticatedUser);
      if (savedSubmission.current && savedSubmission.current.ownerId !== authenticatedUser.id) {
        setModal({ isOpen: true, title: errorTitle, message: 'La cuenta ha cambiado desde que se guardó el mod. Abre un nuevo formulario para publicar con esta cuenta.' });
        return;
      }
      const finalEstado = isDraft ? 'borrador'
        : profile.role === 'admin' || formData.visibilidad === 'privado' ? 'aceptado' : 'revision';

      const processedDescargas = formData.descargas
        .filter(d => d.url?.trim())
        .map(d => ({
          id: d.id,
          label: (d.label ?? d.nombre ?? DEFAULT_DOWNLOAD_LABEL).trim() || DEFAULT_DOWNLOAD_LABEL,
          ...(d.variant?.trim() && { variant: d.variant.trim() }),
          url: d.url.trim(),
          count: 0
        }));

      phase = 'images';
      const [imagen, ...galeria] = await imageDraft.resolveForSave(
        [formData.imagen, ...formData.galeria].map(url => url.trim()).filter(Boolean),
        authenticatedUser.id,
      );

      phase = 'save';
      const payload = {
        titulo: formData.titulo,
        descripcion: formData.descripcion,
        tipo: formData.tipo,
        imagen,
        galeria,
        redes: [], 
        creadores: selectedCreators.map(c => ({ nombre: c.nombre, uid: c.uid || null })),
        tags: [formData.tipo, ...formData.tags],
        descargas: processedDescargas,
        aporte: authenticatedUser.id,
        estado: finalEstado,
        visibilidad: formData.visibilidad
      };

      let contentId = savedSubmission.current?.id;
      if (contentId) {
        await updateContent(contentId, payload);
      } else {
        contentId = await createContent(payload);
        savedSubmission.current = { id: contentId, ownerId: authenticatedUser.id };
      }
      setHasChanges(false);

      let message = 'Mod publicado correctamente.';
      if (finalEstado === 'borrador') message = 'Borrador guardado correctamente.';
      else if (finalEstado === 'revision') message = 'Mod enviado a revisión correctamente.';
      else if (formData.visibilidad === 'privado') message = 'Mod privado guardado correctamente.';
      else if (formData.visibilidad === 'no-listado') message = 'Mod no listado publicado correctamente.';

      closeModal();
      showToast(message, finalEstado === 'revision' ? 'info' : 'success');
      onClose?.();
    } catch (error) { 
      console.error('Error al guardar el mod:', error);
      const { message, reference } = getSubmissionError(error, phase);
      setModal({ isOpen: true, title: errorTitle, message, reference });
    } finally { 
      submitting.current = false;
      setLoading(false); 
    }
  };

  useOverlayBack(isOpen, handleClose);
  useOverlayBack(isOpen && modal.isOpen, closeModal);

  if (!isOpen) return null;

  return createPortal(
    <div
      className="fixed p-0 md:p-4 inset-x-0 top-0 h-[100dvh] w-screen bg-black/80 backdrop-blur-sm flex items-center justify-center z-[99999] overflow-hidden animate-fade-in-up"
      style={{
        animationDuration: '200ms',
        ...(visibleViewport && {
          height: `${visibleViewport.height}px`,
          top: `${visibleViewport.top}px`,
        }),
      }}
    >

      <div className="w-full md:max-w-5xl h-full flex flex-col bg-white dark:bg-dark-bg rounded-none md:rounded-2xl overflow-hidden animate-fade-in-up" style={{ animationDuration: '200ms' }}>
        
        {/* HEADER SIMPLE */}
        <div className="flex-shrink-0 bg-white dark:bg-dark-bg border-b border-gray-200 dark:border-gray-800 px-2 md:px-4 pt-1.5 md:p-3">
          <div className="flex items-center justify-between mb-2">
            <PageHeader title="Subir Mod" icon={Upload} gradientClass="from-primary-500 to-primary-600" />
            <button type="button" onClick={handleClose} className="p-2 rounded-xl text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors">
              <X size={22} />
            </button>
          </div>
          
          <PublicationSteps steps={steps} currentStep={currentStep} onChange={handleStepClick}
            canNavigate={canNavigateToStep} errors={errors} disabled={loading} />
        </div>

        {/* CONTENIDO PRINCIPAL POR PASO */}
        <div inert={loading} className="flex-1 min-h-0 p-2 md:p-4 overflow-y-auto custom-scrollbar bg-white dark:bg-dark-bg">
          
          {/* PASO 1: NOMBRE */}
          {currentStep === 0 && (
            <div className="animate-fade-in-up" style={{ animationDuration: '200ms' }}>
              <div className="text-center md:text-left mb-3 md:mb-4">
                <h2 className="text-2xl font-black text-gray-900 dark:text-white mb-1">¿Cómo se llama tu mod?</h2>
                <p className="text-sm text-gray-500 dark:text-gray-400">Ingresa un título claro y llamativo para que la comunidad lo encuentre rápidamente.</p>
              </div>

              <div className="space-y-2">
                <input 
                  type="text" 
                  name="titulo" 
                  value={formData.titulo} 
                  onChange={handleChange} 
                  autoFocus
                  placeholder="Ej: Mi Nuevo Super Mod..." 
                  className={clsx(
                    "w-full px-4 py-3 text-base md:text-lg bg-white dark:bg-[#222529] border rounded-2xl outline-none transition-all duration-300 shadow-sm font-medium",
                    errors.titulo ? "border-red-500" : "border-gray-300 dark:border-transparent dark:text-white"
                  )} 
                />
                {errors.titulo && <p className="text-center md:text-left text-xs text-red-500 font-semibold">El nombre del mod es obligatorio.</p>}
              </div>
            </div>
          )}

          {/* PASO 2: TIPO DE MOD CON TARJETAS INTERACTIVAS */}
          {currentStep === 1 && (
            <div className="animate-fade-in-up" style={{ animationDuration: '200ms' }}>
              <ModTypeSelector value={formData.tipo} onChange={tipo => setFormData(prev => ({ ...prev, tipo }))} />
            </div>
          )}

          {/* PASO 3: CREADORES */}
          {currentStep === 2 && (
            <div className="animate-fade-in-up" style={{ animationDuration: '200ms' }}>
              <div className="text-center md:text-left mb-3 md:mb-4">
                <h2 className="text-2xl font-black text-gray-900 dark:text-white mb-1">Créditos y Autores</h2>
                <p className="text-sm text-gray-500 dark:text-gray-400">Añade a los usuarios que participaron o crearon este mod.</p>
              </div>

              <CreatorsInput
                creators={selectedCreators}
                onChange={setSelectedCreators}
                error={errors.creadores}
                placeholder="Buscar usuario..."
                withBorder={false}
              />
            </div>
          )}

          {/* PASO 4: DESCRIPCIÓN */}
          {currentStep === 3 && (
            <div className="animate-fade-in-up" style={{ animationDuration: '200ms' }}>
              <div className="text-center md:text-left mb-3 md:mb-4">
                <h2 className="text-2xl font-black text-gray-900 dark:text-white mb-1">Descripción e Instrucciones</h2>
                <p className="text-sm text-gray-500 dark:text-gray-400">Detalla las funciones, cómo instalarlo o los créditos extendidos.</p>
              </div>

              <SimpleEditor value={formData.descripcion} onChange={handleDescriptionChange} />
            </div>
          )}

          {/* PASO 5: MULTIMEDIA */}
          {currentStep === 4 && (
            <div className="animate-fade-in-up" style={{ animationDuration: '200ms' }}>
              <div className="text-center md:text-left mb-3 md:mb-4">
                <h2 className="text-2xl font-black text-gray-900 dark:text-white mb-1">Imagen Principal y Galería</h2>
                <p className="text-sm text-gray-500 dark:text-gray-400">Elige imágenes de tu dispositivo o agrega enlaces a imágenes y videos.</p>
              </div>

              <div className="space-y-4">
                <CoverImageInput
                  mainImage={formData.imagen}
                  onMainImageChange={imagen => setFormData(prev => ({ ...prev, imagen }))}
                  mainImageError={errors.imagen}
                  imageDraft={imageDraft}
                />
                <div className="border-t border-gray-100 pt-3 dark:border-transparent">
                  <SecondaryGalleryInput
                    gallery={formData.galeria}
                    onChange={(galeria) => setFormData(prev => ({ ...prev, galeria }))}
                    imageDraft={imageDraft}
                  />
                </div>
              </div>
            </div>
          )}

          {/* PASO 6: ARCHIVOS Y ETIQUETAS */}
          {currentStep === 5 && (
            <div className="animate-fade-in-up" style={{ animationDuration: '200ms' }}>
              <div className="text-center md:text-left mb-3 md:mb-4">
                <h2 className="text-2xl font-black text-gray-900 dark:text-white mb-1">Archivos de Descarga y Tags</h2>
                <p className="text-sm text-gray-500 dark:text-gray-400">Configura los enlaces para obtener el contenido y sus etiquetas.</p>
              </div>

              <div className="flex flex-col gap-3 md:gap-4">
                {/* Enlaces de descarga */}
                <DownloadsInput
                  downloads={formData.descargas}
                  onChange={descargas => setFormData(prev => ({ ...prev, descargas }))}
                  withBorder={false}
                />

                {/* Tags */}
                <TagsInput
                  tags={[formData.tipo, ...formData.tags.filter(tag => tag !== formData.tipo)]}
                  onChange={(tags) => setFormData(prev => ({ ...prev, tags: tags.filter(tag => tag !== formData.tipo) }))}
                  fixedTags={[formData.tipo]}
                  withBorder={false}
                />
              </div>
            </div>
          )}

          {/* PASO 7: PRIVACIDAD */}
          {currentStep === 6 && (
            <div className="animate-fade-in-up" style={{ animationDuration: '200ms' }}>
              <VisibilitySelector value={formData.visibilidad} onChange={visibilidad => setFormData(prev => ({ ...prev, visibilidad }))} />
            </div>
          )}

          {/* PASO 8: RESUMEN Y FINALIZAR (LISTADO DE MODIFICACIONES Y EDICIÓN RÁPIDA) */}
          {currentStep === 7 && (
            <div className="animate-fade-in-up" style={{ animationDuration: '200ms' }}>
              <div className="text-center md:text-left mb-3 md:mb-4">
                <h2 className="text-2xl font-black text-gray-900 dark:text-white mb-1">Resumen de la Publicación</h2>
                <p className="text-sm text-gray-500 dark:text-gray-400">Revisa la lista de modificaciones y presiona publicar si todo está correcto.</p>
              </div>

              <PublicationSummary>
                <PublicationSummaryRow label="Nombre" disabled={loading} onChange={() => setCurrentStep(0)}>
                  <h3 className="text-base font-bold text-gray-900 dark:text-white">{formData.titulo || 'Sin nombre'}</h3>
                </PublicationSummaryRow>
                <PublicationSummaryRow label="Categoría" disabled={loading} onChange={() => setCurrentStep(1)}>
                  <h3 className="text-sm font-bold capitalize text-gray-900 dark:text-white">{formData.tipo || 'Sin categoría'}</h3>
                </PublicationSummaryRow>
                <PublicationSummaryRow label="Creadores" disabled={loading} onChange={() => setCurrentStep(2)}>
                  <p className="mt-0.5 text-sm font-semibold text-gray-800 dark:text-gray-200">
                    {selectedCreators.map(c => c.nombre).join(', ') || 'Sin creadores asignados'}
                  </p>
                </PublicationSummaryRow>
                <PublicationSummaryRow label="Multimedia" disabled={loading} onChange={() => setCurrentStep(4)}>
                  <p className="mt-0.5 text-sm font-semibold text-gray-800 dark:text-gray-200">
                    Portada: {formData.imagen ? 'Configurada' : 'Falta configurar'} • Galería: {formData.galeria.length} elementos
                  </p>
                </PublicationSummaryRow>
                <PublicationSummaryRow label="Descargas & Tags" disabled={loading} changeLabel="Cambiar descargas y etiquetas" onChange={() => setCurrentStep(5)}>
                  <p className="mt-0.5 text-sm font-semibold text-gray-800 dark:text-gray-200">
                    {formData.descargas.filter(d => d.url).length} enlaces directos • {formData.tags.length} etiquetas
                  </p>
                </PublicationSummaryRow>
                <PublicationSummaryRow label="Visibilidad" disabled={loading} onChange={() => setCurrentStep(6)} last>
                  <p className="mt-0.5 text-sm font-bold capitalize text-gray-800 dark:text-gray-200">{formData.visibilidad}</p>
                </PublicationSummaryRow>
              </PublicationSummary>
            </div>
          )}
        </div>

        {/* FOOTER FIJO CON NAVEGACIÓN Y BOTONES DE ACCIÓN */}
        <div className="flex-shrink-0 bg-white dark:bg-dark-bg border-t border-gray-200 dark:border-gray-800 px-4 py-3">
          {imageDraft.uploadMessage && (
            <p role="status" className="mb-2 text-right text-xs font-medium text-gray-600 dark:text-gray-300">{imageDraft.uploadMessage}</p>
          )}
          <div className="flex gap-3 justify-between items-center">
            <button 
              type="button" 
              onClick={handlePrevStep} 
              disabled={loading || currentStep === 0}
              className="h-10 px-4 bg-white dark:bg-[#2a2d34] border border-gray-300 dark:border-transparent text-gray-700 dark:text-white rounded-xl text-sm font-bold flex items-center gap-1 shadow-sm disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <ChevronLeft size={16} /> Anterior
            </button>
            
            <div className="flex gap-2">
              {currentStep < steps.length - 1 ? (
                <button 
                  type="button" 
                  onClick={handleNextStep} 
                  className="h-10 px-6 bg-primary-600 hover:bg-primary-700 text-white rounded-xl text-sm font-bold flex items-center gap-1.5 shadow-sm transition-colors"
                >
                  Siguiente <ChevronRight size={16} />
                </button>
              ) : (
                <>
                  {user?.role === 'admin' ? (
                    <button 
                      type="button" 
                      onClick={() => handleSubmitForm('publish')} 
                      disabled={loading} 
                      className="px-6 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-xl text-sm font-bold flex items-center gap-1.5 shadow-sm disabled:opacity-50 transition-colors"
                    >
                      {loading ? <InlinePlaceholder size={16} /> : <Save size={16} />} Publicar Mod
                    </button>
                  ) : (
                    <>
                      <button 
                        type="button" 
                        onClick={() => handleSubmitForm('draft')} 
                        disabled={loading} 
                        className="px-4 py-2 bg-gray-100 dark:bg-[#1D1F23] text-gray-700 dark:text-gray-200 font-bold text-sm rounded-xl hover:bg-gray-200 dark:hover:bg-gray-800 transition-all flex items-center gap-1.5 shadow-sm disabled:opacity-50"
                      >
                        <FileText size={16} /> Borrador
                      </button>
                      <button 
                        type="button" 
                        onClick={() => handleSubmitForm('pending')} 
                        disabled={loading} 
                        className="px-6 py-2 bg-primary-600 hover:bg-primary-700 text-white font-bold text-sm rounded-xl transition-all flex items-center gap-1.5 shadow-sm disabled:opacity-50"
                      >
                        {loading ? <InlinePlaceholder size={16} /> : <Upload size={16} />} Publicar
                      </button>
                    </>
                  )}
                </>
              )}
            </div>
          </div>
        </div>

      </div>

      {confirmLeaving && (
        <UnsavedChangesDialog
          onContinue={() => setConfirmLeaving(false)}
          onDiscard={() => {
            setConfirmLeaving(false);
            onClose?.();
          }}
          onSaveDraft={() => {
            setConfirmLeaving(false);
            handleSubmitForm('draft');
          }}
        />
      )}

      {/* CUSTOM MODAL - MISMO ESTILO QUE LA PÁGINA */}
      {modal.isOpen && createPortal(
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4">
          <div 
            className="absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity animate-fade-in" 
            onClick={closeModal}
          ></div>
          <div className="relative bg-white dark:bg-[#1e1e1e] rounded-2xl shadow-2xl w-full max-w-md overflow-hidden transform transition-all animate-scale-up border border-gray-200 dark:border-gray-700 z-50">
            <button onClick={closeModal} className="absolute top-3 right-3 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors">
              <X size={20} />
            </button>

            <div className="p-6">
              {/* Icono y Título */}
              <div className="flex items-start gap-4 mb-4">
                <div className="p-3 rounded-xl shrink-0 bg-red-100 dark:bg-red-900/30">
                  <AlertTriangle size={24} className="text-red-500" />
                </div>
                <div className="flex-1">
                  <h3 className="text-lg font-black text-gray-900 dark:text-white mb-1">{modal.title}</h3>
                  <p className="text-sm text-gray-500 dark:text-gray-400 leading-relaxed">{modal.message}</p>
                  {modal.reference && <p translate="no" className="mt-2 break-all font-mono text-xs text-gray-500 dark:text-gray-400">{modal.reference}</p>}
                </div>
              </div>

              <div className="mt-6">
                <button 
                  type="button"
                  onClick={closeModal}
                  className="w-full px-4 py-2.5 rounded-xl text-white text-xs font-bold bg-red-600 hover:bg-red-700 transition-colors"
                >
                  Aceptar
                </button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>,
    document.body
  );
};

export default SubirMod;
