import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, FileText, Github, Globe2, Instagram, Link2, Users, Youtube } from 'lucide-react';
import { FaDiscord, FaFacebook, FaTelegramPlane, FaTiktok, FaTwitch, FaWhatsapp } from 'react-icons/fa';
import { serverLinks } from '../services/serverProfiles';
import AvatarRenderer from './AvatarRenderer';
import { Placeholder, PlaceholderGroup } from './Placeholder';
import ServerGallery from './ServerGallery';

const heading = 'mb-3 flex items-center gap-2 text-base font-bold text-gray-900 dark:text-white';
const accent = 'shrink-0 text-primary-600 dark:text-primary-300';
const networks = {
  Discord: [FaDiscord, 'text-indigo-500 dark:text-indigo-400'],
  Telegram: [FaTelegramPlane, 'text-sky-500'],
  WhatsApp: [FaWhatsapp, 'text-green-600 dark:text-green-400'],
  YouTube: [Youtube, 'text-red-500'],
  Instagram: [Instagram, 'text-pink-500'],
  Facebook: [FaFacebook, 'text-blue-500'],
  TikTok: [FaTiktok, 'text-gray-900 dark:text-white'],
  GitHub: [Github, 'text-gray-900 dark:text-white'],
  Twitch: [FaTwitch, 'text-purple-500']
};

function ServerCreators({ creators }) {
  return (
    <section aria-labelledby="server-creators">
      <h2 id="server-creators" className={heading}><Users className={accent} size={18} aria-hidden="true" />Creadores del servidor</h2>
      <ul className="flex flex-wrap gap-x-5 gap-y-3">
        {creators.map((creator, index) => {
          const name = creator.nombre;
          const content = <>
            <span className="h-8 w-8 shrink-0 overflow-hidden rounded-full"><AvatarRenderer avatar={creator.imagen} name={name} /></span>
            <span className="min-w-0 break-words">{name}</span>
          </>;
          return (
            <li className="min-w-0 text-sm font-semibold text-gray-800 dark:text-gray-200" key={creator.uid || index}>
              {creator.uid && creator.registered !== false
                ? <Link className="flex items-center gap-2 hover:text-primary-600 dark:hover:text-primary-300" to={`/u/${encodeURIComponent(name)}`}>{content}</Link>
                : <span className="flex items-center gap-2">{content}</span>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function ServerNetworks({ links }) {
  return (
    <section aria-labelledby="server-social">
      <h2 id="server-social" className={heading}><Link2 className={accent} size={18} aria-hidden="true" />Redes y enlaces</h2>
      <div className="flex flex-wrap gap-x-5 gap-y-2">
        {links.map(({ name, href }, index) => {
          const [Icon, color] = Object.hasOwn(networks, name) ? networks[name] : [Globe2, accent];
          return (
            <a key={index} href={href} target="_blank" rel="noopener noreferrer nofollow" title={href}
              className="inline-flex min-h-8 min-w-0 items-center gap-2 text-sm font-medium text-gray-700 transition-colors hover:text-primary-600 dark:text-gray-200 dark:hover:text-primary-300">
              <Icon size={18} className={`shrink-0 ${color}`} aria-hidden="true" /><span className="truncate">{name}</span>
              <ExternalLink size={13} className="shrink-0 text-gray-400" aria-hidden="true" />
            </a>
          );
        })}
      </div>
    </section>
  );
}

export default function ServerProfile({ server, profile, error, onRetry }) {
  const [expanded, setExpanded] = useState(false);

  if (!profile && !error) return (
    <PlaceholderGroup label="Cargando ficha del servidor" className="space-y-3">
      <Placeholder className="h-5 w-36 rounded" />
      <Placeholder className="h-4 w-3/4 rounded" />
    </PlaceholderGroup>
  );

  const links = serverLinks(profile?.links || [], !profile && server.publicLink);
  const description = profile?.description || '';
  const long = description.length > 350 || description.split('\n').length > 6;
  const images = profile?.images || [];
  const creators = profile?.creators || [];
  const hasCommunity = creators.length > 0 || links.length > 0;
  return (
    <div className={images.length ? 'grid min-w-0 items-start gap-6 md:grid-cols-2 md:gap-8' : 'min-w-0'}>
      {images.length > 0 && <ServerGallery key={JSON.stringify(images)} images={images} name={server.name} />}
      <div className={`grid min-w-0 items-start gap-6 ${!images.length && hasCommunity ? 'md:grid-cols-2 md:gap-8' : ''}`}>
        <section aria-labelledby="server-description">
          <h2 id="server-description" className={heading}>
            <FileText size={18} className={accent} aria-hidden="true" />Descripción
          </h2>
          {description && (
            <>
              <p id="server-description-text" className="whitespace-pre-wrap break-words text-sm leading-relaxed text-gray-700 dark:text-gray-300">
                {long && !expanded ? description.split('\n').slice(0, 6).join('\n').slice(0, 350).trimEnd() + '…' : description}
              </p>
              {long && <button type="button" className="mt-2 text-sm font-semibold text-primary-600 dark:text-primary-300"
                aria-expanded={expanded} aria-controls="server-description-text" onClick={() => setExpanded(!expanded)}>{expanded ? 'Leer menos' : 'Leer más'}</button>}
            </>
          )}
          {!description && !error && <p className="text-sm leading-relaxed text-gray-500 dark:text-gray-400">Este servidor aún no tiene descripción.</p>}
          {error && <p role="status" className="text-sm text-gray-500 dark:text-gray-400">
            No se pudo cargar la ficha.{' '}
            <button type="button" className={`font-semibold ${accent}`} onClick={onRetry}>Reintentar</button>
          </p>}
        </section>
        {hasCommunity && (
          <div className="grid min-w-0 gap-6">
            {creators.length > 0 && <ServerCreators creators={creators} />}
            {links.length > 0 && <ServerNetworks links={links} />}
          </div>
        )}
      </div>
    </div>
  );
}
