import React from 'react';
import { Scale } from 'lucide-react';
import InfoPage, { InfoHero, InfoSection, InfoLink } from '../components/InfoPage';

const LIBRARIES = [
  { name: 'React y React DOM', license: 'MIT', href: 'https://github.com/facebook/react' },
  { name: 'React Router', license: 'MIT', href: 'https://github.com/remix-run/react-router' },
  { name: 'Vite', license: 'MIT', href: 'https://github.com/vitejs/vite' },
  { name: 'Tailwind CSS', license: 'MIT', href: 'https://github.com/tailwindlabs/tailwindcss' },
  { name: 'Supabase JavaScript', license: 'MIT', href: 'https://github.com/supabase/supabase-js' },
  { name: 'DataTables y DataTables React', license: 'MIT', href: 'https://datatables.net/license/mit' },
  { name: 'Lucide React', license: 'ISC', href: 'https://github.com/lucide-icons/lucide' },
  { name: 'React Icons', license: 'MIT (biblioteca)', href: 'https://react-icons.github.io/react-icons/' },
  { name: 'React Markdown', license: 'MIT', href: 'https://github.com/remarkjs/react-markdown' },
  { name: 'UUID', license: 'MIT', href: 'https://github.com/uuidjs/uuid' }
];

const Licencias = () => (
  <InfoPage>
    <InfoHero
      icon={Scale}
      title="Licencias"
      desc="Autoría del contenido, permisos de reutilización y bibliotecas que utiliza la plataforma."
    />
    <InfoSection title="1. Mods y contenido de usuarios">
      <p>
        Los complementos, mapas, minijuegos, modpacks, paquetes y personajes publicados pertenecen
        a sus respectivos titulares. La ficha de cada publicación identifica los créditos
        de los creadores y enlaza al contenido compartido.
      </p>
      <p>
        El acceso a un archivo de descarga no concede por sí solo permiso para redistribuirlo, adaptarlo
        o incluirlo en otros proyectos. Consulta la licencia, las instrucciones del autor o los avisos
        incluidos en el archivo. Si no encuentras condiciones de reutilización, solicita autorización al titular.
      </p>
    </InfoSection>
    <InfoSection title="2. BombSquad">
      <p>
        BombSquad es un juego de Eric Froemling vinculado al proyecto <InfoLink href="https://www.ballistica.net/">
          Ballistica
        </InfoLink>. BSWorld es una comunidad independiente de jugadores y creadores.
        Las marcas, el juego y sus recursos originales pertenecen a sus respectivos titulares.
      </p>
    </InfoSection>
    <InfoSection title="3. Plataforma BSWorld">
      <p>
        El uso de esta web te permite acceder a sus funciones de publicación, consulta y participación.
        Para reutilizar el logotipo, materiales propios o código de BSWorld, consulta la licencia específica
        del recurso o contacta con su titular. Las licencias de las dependencias se aplican a sus respectivos componentes.
      </p>
    </InfoSection>
    <InfoSection title="4. Bibliotecas de terceros">
      <p>
        Las principales bibliotecas utilizadas en la versión actual de BSWorld tienen las siguientes licencias.
        Cada proyecto atiende sus propios avisos de copyright, condiciones de atribución y licencias de distribución.
      </p>
      <ul className="divide-y divide-gray-200 overflow-hidden rounded-xl border border-gray-200 bg-white dark:divide-gray-800 dark:border-gray-800 dark:bg-dark-surface">
        {LIBRARIES.map(library => (
          <li key={library.name} className="flex min-w-0 items-center justify-between gap-3 px-3 py-2">
            <span className="min-w-0"><InfoLink href={library.href}>{library.name}</InfoLink></span>
            <span className="shrink-0 rounded-md bg-gray-100 px-2 py-0.5 text-xs font-semibold text-gray-700 dark:bg-dark-bg dark:text-gray-300">{library.license}</span>
          </li>
        ))}
      </ul>
      <p>Los conjuntos de iconos incluidos en React Icons mantienen sus respectivas licencias.</p>
    </InfoSection>
    <InfoSection title="5. Avatares y material externo">
      <p>
        Algunos avatares utilizan <InfoLink href="https://www.dicebear.com/styles/avataaars/">Avataaars de DiceBear</InfoLink>,
        basado en el diseño de Pablo Stanley. Las imágenes, vídeos, archivos y recursos enlazados desde
        servicios externos mantienen las licencias y condiciones de sus respectivos titulares.
      </p>
    </InfoSection>
    <InfoSection title="6. Reportes de autoría">
      <p>
        Si eres titular de un contenido publicado sin tu autorización, ponte en contacto con BSWorld.
        Incluye el enlace de la publicación, el material afectado y la información necesaria para revisar la autoría
        desde <InfoLink to="/contacto">Contacto</InfoLink>.
      </p>
    </InfoSection>
  </InfoPage>
);

export default Licencias;
