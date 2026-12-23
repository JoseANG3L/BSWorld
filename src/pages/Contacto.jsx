import React, { useState } from 'react';
import {
  Mail, MessageSquare, Send, HelpCircle,
  User, ChevronDown, ExternalLink
} from 'lucide-react';
import { clsx } from 'clsx';
import InfoPage, { InfoHero, InfoLink } from '../components/InfoPage';

const CONTACT_EMAIL = 'bsworld.info1@gmail.com';
const CONTACT_TOPICS = [
  'Ayuda con mi cuenta',
  'Error de la plataforma',
  'Publicación o descarga de un mod',
  'Reporte de contenido o usuario',
  'Autoría, copyright o privacidad',
  'Colaboración',
  'Otro'
];

// --- COMPONENTE: TARJETA DE CONTACTO RÁPIDO ---
const ContactOption = ({ icon: Icon, title, value, link, color, description }) => (
  <a 
    href={link}
    target={link.startsWith('mailto:') ? undefined : '_blank'}
    rel="noopener noreferrer"
    className="group flex items-start gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm dark:border-transparent dark:bg-dark-surface md:p-6 hover:border-primary-400 dark:hover:bg-white/10"
  >
    <div className={clsx("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white", color)}>
      {React.createElement(Icon, { size: 24, "aria-hidden": true })}
    </div>
    <div className="min-w-0 flex-1 break-words">
      <h3 className="font-bold text-gray-900 dark:text-white flex items-center gap-2">
        {title}
        <ExternalLink size={14} className="opacity-0 group-hover:opacity-50 transition-opacity" />
      </h3>
      <p className="text-sm font-medium text-primary-600 dark:text-primary-400 mb-1">{value}</p>
      <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">{description}</p>
    </div>
  </a>
);

// --- COMPONENTE: FAQ ACORDEÓN ---
const FAQItem = ({ question, answer }) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="border-b border-gray-300 dark:border-gray-700 last:border-0">
      <button 
        type="button" aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
        className="w-full py-4 flex items-center justify-between text-left group"
      >
        <span className={clsx("font-semibold text-sm transition-colors", isOpen ? "text-primary-600 dark:text-primary-400" : "text-gray-700 dark:text-gray-200 group-hover:text-primary-500")}>
          {question}
        </span>
        <ChevronDown size={18} className={clsx("text-gray-400 transition-transform duration-300", isOpen && "rotate-180 text-primary-500")} />
      </button>
      
      {isOpen && (
        <p className="pb-4 text-sm leading-relaxed text-gray-600 dark:text-gray-300">
          {answer}
        </p>
      )}
    </div>
  );
};

// --- COMPONENTE: INPUT CON ICONO ---
const InputGroup = ({ icon: Icon, label, ...props }) => (
  <label className="block">
    <span className="mb-1.5 block text-xs font-semibold text-gray-700 dark:text-gray-300">{label}</span>
    <div className="relative group">
      <div className="pointer-events-none absolute left-3 top-2.5 text-gray-400 group-focus-within:text-primary-500 transition-colors">
        {React.createElement(Icon, { size: 20, "aria-hidden": true })}
      </div>
      <input
        {...props}
        className="search-field w-full bg-gray-50 py-2.5 pl-10 pr-3 text-sm text-gray-900 dark:bg-[#222529] dark:text-white placeholder:text-gray-400"
      />
    </div>
  </label>
);

const Contacto = () => {
  const [prepared, setPrepared] = useState(false);

  const handleSubmit = (event) => {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const subject = 'BSWorld - ' + fields.get('topic');
    const body = [
      'Nombre: ' + String(fields.get('name')).trim(),
      'Correo de contacto: ' + String(fields.get('email')).trim(),
      '',
      String(fields.get('message')).trim()
    ].join('\n');

    setPrepared(true);
    window.location.href = 'mailto:' + CONTACT_EMAIL + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
  };

  return (
    <InfoPage wide>
      <InfoHero icon={Mail} title="Contacto"
        desc="Contacta con BSWorld para resolver problemas de cuenta, publicaciones, enlaces de descarga, reportes de contenido o consultas sobre privacidad y autoría." />

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12 lg:gap-6">
        
        {/* --- COLUMNA IZQUIERDA: FORMULARIO (7 cols) --- */}
        <div className="lg:col-span-7">
          <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm dark:border-transparent dark:bg-dark-surface md:p-6">
            
              <form onSubmit={handleSubmit} onChange={() => setPrepared(false)} className="flex flex-col gap-3 md:gap-4 relative z-10">
                <div>
                    <h3 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
                        Prepara tu consulta
                    </h3>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Completa los datos para abrir un borrador en tu aplicación de correo y enviarlo a BSWorld.</p>
                </div>


                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-5">
                  <InputGroup icon={User} label="Nombre o usuario" name="name" type="text" required autoComplete="name" placeholder="Tu nombre" />
                  <InputGroup icon={Mail} label="Correo de contacto" name="email" type="email" required autoComplete="email" placeholder="tu@email.com" />
                </div>

                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-gray-700 dark:text-gray-300">Motivo de contacto</span>
                  <div className="relative group">
                    <div className="pointer-events-none absolute left-3 top-2.5 text-gray-400">
                        <HelpCircle size={20} />
                    </div>
                    <select name="topic" defaultValue={CONTACT_TOPICS[0]} required className="search-field w-full cursor-pointer appearance-none bg-gray-50 px-10 py-2.5 text-sm text-gray-900 dark:bg-[#222529] dark:text-white">
                        {CONTACT_TOPICS.map(topic => <option key={topic} value={topic}>{topic}</option>)}
                    </select>
                    <ChevronDown className="absolute right-3 top-3 text-gray-400 pointer-events-none" size={18} />
                  </div>
                </label>

                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-gray-700 dark:text-gray-300">Mensaje</span>
                  <div className="relative group">
                    <div className="pointer-events-none absolute left-3 top-2.5 text-gray-400 group-focus-within:text-primary-500 transition-colors">
                        <MessageSquare size={20} />
                    </div>
                    <textarea 
                        name="message" rows="5" required
                        placeholder="Describe el problema e incluye el enlace del mod o la página, si corresponde."
                        className="search-field w-full bg-gray-50 py-2.5 pl-10 pr-3 text-sm text-gray-900 dark:bg-[#222529] resize-y dark:text-white placeholder:text-gray-400"
                    ></textarea>
                  </div>
                </label>

                <p className="text-xs leading-relaxed text-gray-500 dark:text-gray-400">Incluye los pasos para reproducir un error o el nombre del usuario afectado. Evita enviar contraseñas o códigos de acceso.</p>

                <button 
                  type="submit"
                  className="min-h-10 rounded-xl bg-primary-600 px-5 text-sm font-semibold text-white flex items-center justify-center gap-2 transition-colors hover:bg-primary-700 sm:self-start"
                >
                  <Send size={17} aria-hidden="true" /> Abrir borrador de correo
                </button>
                {prepared && (
                  <p role="status" className="rounded-lg bg-primary-50 p-3 text-sm text-primary-700 dark:bg-primary-500/10 dark:text-primary-300">
                    Revisa el borrador en tu aplicación de correo y envíalo. Si tu navegador no abre el correo, puedes escribir directamente a {CONTACT_EMAIL}.
                  </p>
                )}
              </form>
          </div>
        </div>

        {/* --- COLUMNA DERECHA: INFO & FAQ (5 cols) --- */}
        <div className="lg:col-span-5 flex flex-col gap-4 md:gap-6">
          
          {/* Tarjetas de Contacto */}
          <div className="flex flex-col gap-4">
            <ContactOption 
              icon={MessageSquare} 
              title="Discord" 
              value="Unirse a la Comunidad" 
              description="Comparte dudas, solicita ayuda y conversa con otros miembros de la comunidad."
              link="https://discord.com/invite/uvzub83GcP"
              color="bg-[#5865F2]"
            />
            <ContactOption 
              icon={Mail} 
              title="Correo Electrónico" 
              value={CONTACT_EMAIL}
              description="Soporte de cuentas y publicaciones, reportes de autoría y consultas de privacidad."
              link={'mailto:' + CONTACT_EMAIL}
              color="bg-gradient-to-br from-pink-500 to-rose-500"
            />
          </div>

          {/* FAQ Accordion */}
          <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm dark:border-transparent dark:bg-dark-surface md:p-6">
            <h3 className="font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
              <HelpCircle className="text-primary-500" size={20} />
              Preguntas Frecuentes
            </h3>
            
            <div className="flex flex-col">
                <FAQItem 
                  question="¿Cómo subo mis mods?"
                  answer="Inicia sesión y pulsa Subir. Completa los datos de tu mod, añade las imágenes y los enlaces de descarga y elige su visibilidad. Puedes consultar el estado desde Mis Mods."
                />
                <FAQItem 
                  question="¿Cómo reporto un enlace roto o archivo sospechoso?"
                  answer="Inicia sesión, abre el menú de la tarjeta del mod, pulsa Reportar y selecciona el motivo. Puedes indicar cuál enlace de descarga presenta el problema."
                />
                <FAQItem 
                  question="¿Dónde gestiono mi cuenta?"
                  answer="Puedes editar tu perfil, avatar, redes sociales y contraseña desde Configuración. Contacta por correo si necesitas ayuda con el acceso o la eliminación de tus datos."
                />
            </div>
            <div className="pt-3 text-sm"><InfoLink to="/ayuda">Ver más respuestas en Ayuda</InfoLink></div>
          </div>

        </div>
      </div>
    </InfoPage>
  );
};

export default Contacto;
