import { useOverlayBack } from '../hooks/useOverlayBack';
import { useVisibleViewport } from '../hooks/useVisibleViewport';
import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Save, Plus, Trash2, Image as ImageIcon, Tag, User, CheckCircle, X, ChevronRight, ChevronLeft, AlertTriangle, PlayCircle, FileText, Upload, Globe, Eye, Sparkles, Gamepad2, Edit3 } from 'lucide-react';
import { clsx } from 'clsx';
import { createContent, updateContent } from '../services/api';
import { supabase } from '../services/supabaseClient';
import { fetchUserProfile } from '../services/authProfile';
import { useAuth } from '../context/AuthContext';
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

const SubirMod = ({ isOpen, onClose }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  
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

  // --- MODAL CONFIRMACIONES ---
  const [modal, setModal] = useState({
    isOpen: false, type: 'success', title: '', message: '', showCancel: false, confirmText: 'Aceptar', cancelText: 'Cancelar', onConfirm: null, onCancel: null, secondaryText: '', onSecondary: null
  });
  const closeModal = () => setModal(prev => ({ ...prev, isOpen: false }));
  const [confirmLeaving, setConfirmLeaving] = useState(false);

  // FORMULARIO CENTRALIZADO
  const [formData, setFormData] = useState({
    titulo: '',
    descripcion: '',
    tipo: 'complemento',
    imagen: '',
    estado: 'borrador',
    visibilidad: 'publico',
    tags: [],
    galeria: [], 
    descargas: [{ presetLabel: DEFAULT_DOWNLOAD_LABEL, label: DEFAULT_DOWNLOAD_LABEL, url: '' }]
  });

  const [hasChanges, setHasChanges] = useState(false);
  const [selectedCreators, setSelectedCreators] = useState([]);
  const [imagenUrlError, setImagenUrlError] = useState(false);

  const isValidUrl = (url) => {
    if (!url) return true; // URLs vacías son válidas (opcional)
    try {
      const urlObj = new URL(url);
      return urlObj.protocol === 'http:' || urlObj.protocol === 'https:';
    } catch {
      return false;
    }
  };

  const canNavigateToStep = (targetStep) => {
    if (targetStep > 0 && !formData.titulo.trim()) return false;
    if (targetStep > 2 && selectedCreators.length === 0) return false;
    if (targetStep > 4 && !formData.imagen.trim()) return false;
    return true;
  };

  const handleStepClick = (index) => {
    if (index > 0 && !formData.titulo.trim()) {
      setErrors(prev => ({ ...prev, titulo: true }));
      return;
    }
    if (index > 2 && selectedCreators.length === 0) {
      setErrors(prev => ({ ...prev, creadores: true }));
      return;
    }
    if (index > 4 && !formData.imagen.trim()) {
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
      setCurrentStep(0);
      setFormData({
        titulo: '',
        descripcion: '',
        tipo: 'complemento',
        imagen: '',
        estado: 'borrador',
        visibilidad: 'publico',
        tags: [],
        galeria: [],
        descargas: []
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
  }, [isOpen, user?.id, user?.uid]);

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
    
    if (name === 'imagen') {
      setImagenUrlError(!isValidUrl(value));
    }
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
    if (currentStep === 4 && !formData.imagen.trim()) {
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
    const hasTituloError = !formData.titulo.trim();
    const hasImagenError = !formData.imagen.trim();
    const hasCreadoresError = selectedCreators.length === 0;

    if (hasTituloError || hasImagenError || hasCreadoresError) {
      setErrors({ titulo: hasTituloError, imagen: hasImagenError, creadores: hasCreadoresError });
      setModal({ 
        isOpen: true, 
        type: 'error', 
        title: 'Campos incompletos', 
        message: 'Asegúrate de haber ingresado un nombre, al menos un creador y la imagen principal.',
        confirmText: 'Aceptar'
      });
      return;
    }
    
    submitting.current = true;
    setLoading(true);
    try {
      const { data: { user: authenticatedUser }, error: authError } = await supabase.auth.getUser();
      if (authError || !authenticatedUser || authenticatedUser.id !== user?.id) {
        setModal({ isOpen: true, type: 'error', title: 'Sesión no disponible', message: 'Vuelve a iniciar sesión para publicar tu mod.', confirmText: 'Aceptar' });
        return;
      }

      // La sesión puede estar disponible antes de que se haya creado el perfil público.
      const profile = await fetchUserProfile(authenticatedUser);
      if (savedSubmission.current && savedSubmission.current.ownerId !== authenticatedUser.id) {
        setModal({ isOpen: true, type: 'error', title: 'La cuenta ha cambiado', message: 'Abre un nuevo formulario para publicar con esta cuenta.', confirmText: 'Aceptar' });
        return;
      }
      let finalEstado;
      
      if (profile.role === 'admin') {
        if (action === 'draft') finalEstado = 'borrador';
        else if (action === 'publish') finalEstado = 'aceptado';
        else finalEstado = formData.estado || 'revision';
      } else {
        if (action === 'draft') finalEstado = 'borrador';
        else if (formData.visibilidad === 'privado') finalEstado = 'aceptado';
        else finalEstado = 'revision';
      }

      const processedDescargas = formData.descargas
        .filter(d => d.url?.trim())
        .map(d => ({ id: d.id, label: (d.label ?? d.nombre ?? DEFAULT_DOWNLOAD_LABEL).trim() || DEFAULT_DOWNLOAD_LABEL, url: d.url.trim(), count: 0 }));

      const payload = {
        titulo: formData.titulo,
        descripcion: formData.descripcion,
        tipo: formData.tipo,
        imagen: formData.imagen,
        galeria: formData.galeria.filter(url => url.trim() !== ''),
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

      const isDraft = action === 'draft';
      const isPublished = finalEstado === 'aceptado';

      setModal({
        isOpen: true,
        type: 'success',
        title: isDraft ? '¡Borrador guardado!' : (finalEstado === 'revision' ? '¡Enviado a revisión!' : '¡Publicación aceptada!'),
        message: isDraft ? 'Tu contenido se ha guardado como borrador.' : (finalEstado === 'revision' ? 'Tu mod está en revisión por los administradores.' : 'Tu contenido ha sido aceptado y publicado.'),
        showCancel: true,
        confirmText: 'Ver contenido',
        cancelText: profile.role === 'admin' ? 'Ir al panel' : 'Ir a mis mods',
        secondaryText: isPublished ? 'Guardar como borrador' : '',
        onConfirm: () => {
          closeModal();
          // La inserción fue confirmada por Supabase.
          if (contentId) {
            navigate(`/view/${contentId}`);
          }
          if (onClose) onClose();
        },
        onCancel: () => {
          closeModal();
          // Esperar un momento para asegurar que el contenido se procesó correctamente
          setTimeout(() => {
            navigate(profile.role === 'admin' ? '/admin' : '/mis-mods');
            if (onClose) onClose();
          }, 500);
        },
        onSecondary: isPublished ? () => {
          closeModal();
          handleSubmitForm('draft');
        } : null
      });
    } catch (error) { 
      console.error('Error al guardar el mod:', error);
      const message = error?.code === '42501'
        ? 'Tu cuenta no tiene los permisos necesarios para guardar este mod. Vuelve a iniciar sesión e inténtalo de nuevo.'
        : error?.code === '23503' || error?.code === '23505'
          ? 'No se pudo asociar el mod a tu perfil. Abre tu configuración de perfil y vuelve a intentarlo.'
          : 'No se pudo guardar el mod. Verifica tu conexión y vuelve a intentarlo. Los datos siguen en el formulario.';
      setModal({ isOpen: true, type: 'error', title: 'Error al guardar', message, confirmText: 'Aceptar' });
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
            canNavigate={canNavigateToStep} errors={errors} />
        </div>

        {/* CONTENIDO PRINCIPAL POR PASO */}
        <div className="flex-1 min-h-0 p-2 md:p-4 overflow-y-auto custom-scrollbar bg-white dark:bg-dark-bg">
          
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
                    "w-full px-4 py-3 text-base md:text-lg bg-white dark:bg-[#1D1F23] border rounded-2xl outline-none transition-all duration-300 shadow-sm font-medium",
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
                <p className="text-sm text-gray-500 dark:text-gray-400">Pega enlaces directos de tus capturas de pantalla o videos demostrativos.</p>
              </div>

              <div className="space-y-4">
                <CoverImageInput
                  mainImage={formData.imagen}
                  onMainImageChange={handleChange}
                  mainImageError={errors.imagen || (imagenUrlError && formData.imagen)}
                />
                <div className="border-t border-gray-100 pt-3 dark:border-transparent">
                  <SecondaryGalleryInput
                    gallery={formData.galeria}
                    onChange={(galeria) => setFormData(prev => ({ ...prev, galeria }))}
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
                  onChange={(newDownloads) => setFormData(prev => ({ 
                    ...prev, 
                    descargas: newDownloads.map(d => ({ nombre: d.label, url: d.url })) 
                  }))}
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
                <PublicationSummaryRow label="Nombre" onChange={() => setCurrentStep(0)}>
                  <h3 className="text-base font-bold text-gray-900 dark:text-white">{formData.titulo || 'Sin nombre'}</h3>
                </PublicationSummaryRow>
                <PublicationSummaryRow label="Categoría" onChange={() => setCurrentStep(1)}>
                  <h3 className="text-sm font-bold capitalize text-gray-900 dark:text-white">{formData.tipo || 'Sin categoría'}</h3>
                </PublicationSummaryRow>
                <PublicationSummaryRow label="Creadores" onChange={() => setCurrentStep(2)}>
                  <p className="mt-0.5 text-sm font-semibold text-gray-800 dark:text-gray-200">
                    {selectedCreators.map(c => c.nombre).join(', ') || 'Sin creadores asignados'}
                  </p>
                </PublicationSummaryRow>
                <PublicationSummaryRow label="Multimedia" onChange={() => setCurrentStep(4)}>
                  <p className="mt-0.5 text-sm font-semibold text-gray-800 dark:text-gray-200">
                    Portada: {formData.imagen ? 'Configurada' : 'Falta configurar'} • Galería: {formData.galeria.length} elementos
                  </p>
                </PublicationSummaryRow>
                <PublicationSummaryRow label="Descargas & Tags" changeLabel="Cambiar descargas y etiquetas" onChange={() => setCurrentStep(5)}>
                  <p className="mt-0.5 text-sm font-semibold text-gray-800 dark:text-gray-200">
                    {formData.descargas.filter(d => d.url).length} enlaces directos • {formData.tags.length} etiquetas
                  </p>
                </PublicationSummaryRow>
                <PublicationSummaryRow label="Visibilidad" onChange={() => setCurrentStep(6)} last>
                  <p className="mt-0.5 text-sm font-bold capitalize text-gray-800 dark:text-gray-200">{formData.visibilidad}</p>
                </PublicationSummaryRow>
              </PublicationSummary>
            </div>
          )}
        </div>

        {/* FOOTER FIJO CON NAVEGACIÓN Y BOTONES DE ACCIÓN */}
        <div className="flex-shrink-0 bg-white dark:bg-dark-bg border-t border-gray-200 dark:border-gray-800 px-4 py-3">
          <div className="flex gap-3 justify-between items-center">
            <button 
              type="button" 
              onClick={handlePrevStep} 
              disabled={currentStep === 0} 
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
                <div className={clsx(
                  "p-3 rounded-xl shrink-0",
                  modal.type === 'success' ? "bg-green-100 dark:bg-green-900/30" :
                  modal.type === 'error' ? "bg-red-100 dark:bg-red-900/30" :
                  modal.type === 'warning' ? "bg-yellow-100 dark:bg-yellow-900/30" :
                  "bg-blue-100 dark:bg-blue-900/30"
                )}>
                  {modal.type === 'success' && <CheckCircle size={24} className="text-green-500" />}
                  {modal.type === 'error' && <AlertTriangle size={24} className="text-red-500" />}
                  {modal.type === 'warning' && <AlertTriangle size={24} className="text-yellow-500" />}
                  {modal.type === 'info' && <Info size={24} className="text-blue-500" />}
                </div>
                <div className="flex-1">
                  <h3 className="text-lg font-black text-gray-900 dark:text-white mb-1">{modal.title}</h3>
                  <p className="text-sm text-gray-500 dark:text-gray-400 leading-relaxed">{modal.message}</p>
                </div>
              </div>

              {/* Botones */}
              <div className={clsx(
                "flex gap-2 mt-6",
                modal.secondaryText ? "flex-col" : "flex"
              )}>
                {modal.secondaryText && (
                  <button 
                    onClick={modal.onSecondary || closeModal}
                    className="w-full px-4 py-2.5 bg-primary-50 dark:bg-primary-950/20 text-primary-600 dark:text-primary-400 border border-primary-200 dark:border-primary-800 rounded-xl text-xs font-bold hover:bg-primary-100 dark:hover:bg-primary-950/40 transition-colors"
                  >
                    {modal.secondaryText}
                  </button>
                )}
                <button 
                  onClick={modal.onConfirm || closeModal}
                  className={clsx(
                    "px-4 py-2.5 rounded-xl text-white text-xs font-bold transition-colors",
                    modal.secondaryText ? "w-full" : "flex-1",
                    modal.type === 'success' ? "bg-green-600 hover:bg-green-700" :
                    modal.type === 'error' ? "bg-red-600 hover:bg-red-700" :
                    modal.type === 'warning' ? "bg-yellow-600 hover:bg-yellow-700" :
                    "bg-primary-600 hover:bg-primary-700"
                  )}
                >
                  {modal.confirmText}
                </button>
                {modal.showCancel && (
                  <button 
                    onClick={modal.onCancel || closeModal}
                    className={clsx(
                      "px-4 py-2.5 bg-gray-100 dark:bg-[#1D1F23] text-gray-700 dark:text-gray-200 rounded-xl text-xs font-bold hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors",
                      modal.secondaryText ? "w-full" : "flex-1"
                    )}
                  >
                    {modal.cancelText}
                  </button>
                )}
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
