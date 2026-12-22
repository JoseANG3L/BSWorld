import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { HelpCircle, ChevronDown, Download, Upload, User, ShieldCheck, MessageSquare, Search, Edit, Eye, Bell, Users, Settings } from 'lucide-react';
import { clsx } from 'clsx';
import InfoPage, { InfoHero, InfoSection } from '../components/InfoPage';
import { FEATURES } from '../config/features';

const FAQS = [
  {
    icon: Download,
    q: '¿Cómo descargo un mod?',
    a: 'Abre la ficha del mod, consulta su descripción y elige un enlace de la sección Descargas. Se abrirá el servicio donde el autor aloja el archivo. Puedes descargar contenido público sin iniciar sesión.',
  },
  {
    icon: Search,
    q: '¿Cómo encuentro un mod o un creador?',
    a: 'Explora las categorías desde Mods o usa la búsqueda general para encontrar contenido y usuarios. Puedes filtrar por tipo y ordenar por fecha, nombre, vistas o descargas. Desplázate por el catálogo para que se cargue automáticamente más contenido.',
  },
  {
    icon: Download,
    q: '¿Qué significan las etiquetas de descarga?',
    a: 'Las etiquetas API identifican la compatibilidad indicada por el creador. Por ejemplo, hay etiquetas API 9 para 1.7.44+ y 1.7.37+, API 8 para 1.7.20+, API 7 para 1.7.5+, y opciones para versiones anteriores. También existen etiquetas por plataforma y nombres personalizados. Consulta siempre las indicaciones de instalación del autor.',
  },
  {
    icon: Upload,
    q: '¿Cómo subo mi mod?',
    a: 'Inicia sesión y pulsa Subir en la barra superior o en el menú inferior móvil. Completa los pasos de nombre, tipo, créditos, descripción, multimedia, descargas, etiquetas y visibilidad. El título, la portada y al menos un creador son obligatorios. Revisa el resumen y publica o guarda un borrador.',
  },
  {
    icon: User,
    q: '¿Necesito una cuenta?',
    a: 'Puedes consultar y descargar contenido público como visitante. Para publicar, comentar, dar Me gusta, seguir usuarios o consultar tus notificaciones necesitas una cuenta. Puedes registrarte con correo y contraseña o iniciar sesión con Google, GitHub o Discord.',
  },
  {
    icon: ShieldCheck,
    q: '¿Qué significan los estados de mis publicaciones?',
    a: 'Un borrador está pendiente de publicación. Un mod público o no listado nuevo de un usuario pasa a revisión antes de ser aceptado. El contenido privado puede guardarse directamente. Los administradores gestionan las revisiones y los cambios de estado. Consulta el resultado en Mis Mods y tus notificaciones.',
  },
  {
    icon: Eye,
    q: '¿Cuál es la diferencia entre Público, Privado y No listado?',
    a: 'El contenido público aceptado aparece en el catálogo. El privado se reserva al usuario que lo publicó y a los administradores. No listado excluye el contenido del catálogo y está pensado para compartirlo mediante su enlace, sujeto a los permisos y al estado de la publicación.',
  },
  {
    icon: Edit,
    q: '¿Cómo edito un mod publicado?',
    a: 'Entra en Mis Mods, pulsa Editar y usa Cambiar en el apartado que quieras modificar. Guarda cada apartado por separado. La fecha de creación se conserva y se registra la última modificación. Las publicaciones aceptadas conservan su estado al editarse; el contenido pendiente sigue el flujo de revisión.',
  },
  {
    icon: Download,
    q: '¿Qué pasa si cambio un enlace de descarga?',
    a: 'Puedes editar la etiqueta o la URL de una descarga existente y conservar su contador. Al eliminar una descarga y añadir otra, el nuevo elemento tiene su propio contador. El total del mod se calcula a partir de sus descargas vigentes.',
  },
  {
    icon: Users,
    q: '¿Cómo sigo a un creador?',
    a: 'Abre su perfil y pulsa Seguir. Desde Seguidores o Seguidos puedes buscar usuarios por su nombre y gestionar a quién sigues. Recibirás notificaciones cuando una persona a la que sigues publique por primera vez un mod público.',
  },
  {
    icon: Bell,
    q: '¿Cómo funcionan las notificaciones?',
    a: 'La campana muestra tus avisos de publicaciones, actividad de tus mods y cambios de estado. En Notificaciones puedes buscar, filtrar por fecha o lectura, marcar avisos como leídos y eliminarlos.',
  },
  {
    icon: Settings,
    q: '¿Dónde cambio mi avatar o los datos de mi perfil?',
    a: 'Abre el menú de tu cuenta y selecciona Configuración. Allí puedes cambiar tu nombre de usuario, descripción, avatar, redes sociales y contraseña. Para consultas sobre la eliminación completa de cuenta o datos, utiliza Contacto.',
  },
  {
    icon: MessageSquare,
    q: '¿Cómo reporto un problema con un mod, colección o usuario?',
    a: 'Para reportar un mod o una colección, inicia sesión, abre el menú de su tarjeta y selecciona Reportar. Elige un motivo, añade los detalles del problema y envía el reporte para que lo revise un administrador. Para reportar un usuario, usa Contacto o Discord e indica su nombre y los detalles del problema.',
  },
];

const FaqItem = ({ icon: Icon, q, a, open, onToggle }) => (
  <div className="border-b border-gray-200 last:border-b-0 dark:border-gray-800">
    <button
      type="button"
      aria-expanded={open}
      onClick={onToggle}
      className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors"
    >
      <span className="p-2 rounded-lg bg-primary-50 dark:bg-primary-900/20 text-primary-600 dark:text-primary-400 shrink-0">
        {React.createElement(Icon, { size: 16, "aria-hidden": true })}
      </span>
      <span className="flex-1 text-sm font-bold text-gray-900 dark:text-white">{q}</span>
      <ChevronDown size={16} className={clsx('text-gray-400 transition-transform duration-200 shrink-0', open && 'rotate-180')} />
    </button>
    {open && (
      <p className="px-4 pb-4 pl-[60px] text-sm text-gray-600 dark:text-gray-300 leading-relaxed">{a}</p>
    )}
  </div>
);

const Ayuda = () => {
  const [openIndex, setOpenIndex] = useState(0);

  return (
    <InfoPage>
      <InfoHero
        icon={HelpCircle}
        title="Ayuda"
        desc="Guía para descubrir mods, publicar contenido, gestionar tu cuenta y participar en BSWorld."
      />
      <div className="mb-6 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm dark:border-transparent dark:bg-dark-surface">
        {FAQS.map((f, i) => (
          <FaqItem
            key={i}
            icon={f.icon}
            q={f.q}
            a={f.a}
            open={openIndex === i}
            onToggle={() => setOpenIndex(openIndex === i ? -1 : i)}
          />
        ))}
      </div>
      <InfoSection title="¿No encuentras respuesta?">
        <p>
          Escríbenos desde la página de{' '}
          <Link to="/contacto" className="text-primary-600 dark:text-primary-400 font-semibold hover:underline">
            Contacto
          </Link>
          {FEATURES.comunidad ? (
            <>
              {' '}o pregunta en la{' '}
              <Link to="/comunidad" className="text-primary-600 dark:text-primary-400 font-semibold hover:underline">
                Comunidad
              </Link>
              , donde otros usuarios y el equipo pueden ayudarte.
            </>
          ) : (
            ' para recibir ayuda.'
          )}
        </p>
      </InfoSection>
    </InfoPage>
  );
};

export default Ayuda;
