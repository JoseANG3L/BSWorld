import { createElement } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import ContentListLink from './ContentListLink';
import logoLight from '../assets/logo-light.webp?no-inline';
import logoDark from '../assets/logo-dark.webp?no-inline';
import {
  Home, Gamepad2, Server, MessagesSquare, Upload, Info, Mail, HelpCircle, FileText, Shield, Cookie, LibraryBig,
  Scale, Heart, Github, Twitter, Instagram, Facebook, Youtube,
} from 'lucide-react';

const groups = [
  {
    title: 'Navegación',
    links: [
      { label: 'Inicio', to: '/', icon: Home },
      { label: 'Mods', to: '/mods', icon: Gamepad2 },
      { label: 'Colecciones', to: '/colecciones', icon: LibraryBig },
      { label: 'Servidores', to: '/servidores', icon: Server },
      { label: 'Foro', to: '/foro', icon: MessagesSquare },
      { label: 'Subir Mod', to: '/subir', icon: Upload },
    ],
  },
  {
    title: 'Recursos',
    links: [
      { label: 'Acerca de', to: '/acerca-de', icon: Info },
      { label: 'Contacto', to: '/contacto', icon: Mail },
      { label: 'Ayuda', to: '/ayuda', icon: HelpCircle },
      { label: 'Términos', to: '/terminos', icon: FileText },
    ],
  },
  {
    title: 'Legal',
    links: [
      { label: 'Privacidad', to: '/privacidad', icon: Shield },
      { label: 'Cookies', to: '/cookies', icon: Cookie },
      { label: 'Licencias', to: '/licencias', icon: Scale },
    ],
  },
];

const socialLinks = [
  { label: 'Youtube', url: 'https://www.youtube.com/c/@JoseANG3LYT', icon: Youtube },
  { label: 'GitHub', url: 'https://github.com/JoseANG3L', icon: Github },
  { label: 'Instagram', url: 'https://www.instagram.com/ijoseang3l/', icon: Instagram },
  { label: 'Facebook', url: 'https://www.facebook.com/jose.angel.625627/', icon: Facebook },
  { label: 'X', url: 'https://x.com/byANG3L_HD', icon: Twitter },
];

export default function Footer() {
  const location = useLocation();
  const returnTo = location.pathname + location.search + location.hash;

  return (
    <footer className="border-t border-gray-200 bg-gray-50 pb-[calc(1rem+env(safe-area-inset-bottom))] text-gray-600 dark:border-white/10 dark:bg-[#171717] dark:text-gray-400 lg:pb-0">
      <div className="mx-auto max-w-screen-2xl px-4 sm:px-6 lg:px-12">
        <div className="grid grid-cols-2 gap-x-3 gap-y-5 py-6 min-[360px]:grid-cols-3 sm:gap-x-6 lg:grid-cols-[minmax(0,1.5fr)_repeat(3,minmax(0,1fr))] lg:gap-x-10 lg:py-9">
          <div className="col-span-full min-w-0 border-b border-gray-200 pb-5 dark:border-white/10 lg:col-span-1 lg:border-0 lg:pb-0">
            <ContentListLink to="/" aria-label="BombSquad World, inicio" className="inline-flex rounded-md focus-visible:outline-primary-500">
              <img src={logoLight} alt="" width={2161} height={555} loading="lazy" className="h-auto w-40 dark:hidden sm:w-44" />
              <img src={logoDark} alt="" width={2161} height={555} loading="lazy" className="hidden h-auto w-40 dark:block sm:w-44" />
            </ContentListLink>
            <p className="mt-2 max-w-xs text-sm leading-relaxed">
              Descubre, comparte y descarga mods de BombSquad en una comunidad de jugadores y creadores.
            </p>
            <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Redes sociales">
              {socialLinks.map(({ label, url, icon }) => (
                <a key={label} href={url} target="_blank" rel="noopener noreferrer" aria-label={label}
                  className="grid h-10 w-10 place-items-center rounded-xl border border-gray-200 bg-white text-gray-600 transition-colors hover:border-primary-200 hover:bg-primary-50 hover:text-primary-700 focus-visible:outline-primary-500 dark:border-white/10 dark:bg-dark-surface dark:text-gray-300 dark:hover:border-primary-500/40 dark:hover:bg-primary-500/10 dark:hover:text-primary-300 lg:h-9 lg:w-9">
                  {createElement(icon, { size: 17, 'aria-hidden': true })}
                </a>
              ))}
            </div>
          </div>

          {groups.map(({ title, links }) => (
            <nav key={title} aria-label={title} className="min-w-0">
              <h4 className="mb-2 text-sm font-bold text-gray-900 dark:text-white">{title}</h4>
              <ul>
                {links.map(({ label, to, icon }) => (
                  <li key={to}>
                    <ContentListLink as={NavLink} to={to} end state={to === '/subir' ? { returnTo } : undefined}
                      className="group inline-flex min-h-10 max-w-full items-center gap-1.5 rounded-md text-xs font-medium transition-colors hover:text-primary-700 focus-visible:outline-primary-500 aria-[current=page]:font-semibold aria-[current=page]:text-primary-700 dark:hover:text-primary-300 dark:aria-[current=page]:text-primary-300 sm:gap-2 sm:text-sm lg:min-h-8">
                      {createElement(icon, { size: 15, 'aria-hidden': true, className: 'shrink-0 text-gray-400 group-hover:text-current group-aria-[current=page]:text-current dark:text-gray-500' })}
                      <span>{label}</span>
                    </ContentListLink>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="flex flex-col items-center justify-between gap-x-6 gap-y-2 border-t border-gray-200 py-3.5 text-center text-xs dark:border-white/10 sm:flex-row sm:text-left">
          <p>© {new Date().getFullYear()} BSWorld · Todos los derechos reservados</p>
        </div>
      </div>
    </footer>
  );
}
