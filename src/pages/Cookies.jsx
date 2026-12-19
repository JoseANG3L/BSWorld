import React from 'react';
import { Cookie } from 'lucide-react';
import InfoPage, { InfoHero, InfoSection, InfoLink } from '../components/InfoPage';

const ROWS = [
  { nombre: 'sb-*-auth-token', tipo: 'Almacenamiento local', fin: 'Mantener la sesión de Supabase Auth y permitir su renovación.', dura: 'Hasta cerrar sesión o borrar los datos del sitio.' },
  { nombre: 'theme', tipo: 'Almacenamiento local', fin: 'Recordar tu preferencia de tema claro u oscuro.', dura: 'Hasta cambiarla o borrar los datos del sitio.' },
  { nombre: 'download_limit_*', tipo: 'Almacenamiento local', fin: 'Guardar la hora de la última descarga para evitar conteos repetidos del mismo enlace. El intervalo es de una hora en las tarjetas y un minuto en las fichas.', dura: 'La marca se conserva hasta actualizarla o borrar los datos del sitio.' },
  { nombre: 'viewed_*', tipo: 'Almacenamiento de sesión', fin: 'Evitar repetir el conteo de una vista de contenido dentro de la sesión de la pestaña.', dura: 'Durante la sesión de la pestaña.' },
  { nombre: 'bsworld.oauthReturnTo', tipo: 'Almacenamiento de sesión', fin: 'Recordar la página a la que regresar al iniciar sesión con Google, GitHub o Discord.', dura: 'Temporal, hasta completar o reiniciar el inicio de sesión.' }
];

const Cookies = () => (
  <InfoPage>
    <InfoHero
      icon={Cookie}
      title="Cookies y almacenamiento local"
      desc="Cómo se utilizan los datos del navegador en BSWorld. Actualizado en diciembre de 2026."
    />
    <InfoSection title="Qué guardamos en tu navegador">
      <p>
        BSWorld utiliza principalmente almacenamiento local (localStorage) y de sesión (sessionStorage)
        para recordar datos necesarios para el funcionamiento de la web. La aplicación actual no instala
        cookies publicitarias propias.
      </p>
      <dl className="divide-y divide-gray-200 overflow-hidden rounded-xl border border-gray-200 bg-white dark:divide-gray-800 dark:border-gray-800 dark:bg-dark-surface">
        {ROWS.map(row => (
          <div key={row.nombre} className="grid gap-1.5 p-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] sm:gap-4">
            <dt className="min-w-0">
              <span className="block break-all font-mono text-xs font-semibold text-gray-900 dark:text-white">{row.nombre}</span>
              <span className="text-xs text-gray-500 dark:text-gray-400">{row.tipo}</span>
            </dt>
            <dd className="min-w-0 text-sm leading-relaxed">
              {row.fin}
              <span className="mt-1 block text-xs text-gray-600 dark:text-gray-400"><strong>Permanencia</strong> · {row.dura}</span>
            </dd>
          </div>
        ))}
      </dl>
    </InfoSection>
    <InfoSection title="Otros datos temporales">
      <p>
        Durante la navegación, BSWorld conserva en memoria filtros, páginas de catálogo ya cargadas y
        posiciones de desplazamiento para que puedas regresar al listado donde estabas. Estos datos
        temporales no se almacenan como cookies.
      </p>
    </InfoSection>
    <InfoSection title="Servicios de terceros">
      <p>
        Al iniciar sesión con un proveedor, reproducir un vídeo, cargar imágenes externas o abrir un
        enlace de descarga, los servicios involucrados pueden utilizar sus propias cookies y
        almacenamiento. Consulta <InfoLink to="/privacidad">Privacidad</InfoLink> para conocer los proveedores
        que utiliza BSWorld.
      </p>
    </InfoSection>
    <InfoSection title="Cómo gestionar el almacenamiento">
      <p>
        Cierra sesión para finalizar tu acceso en BSWorld. Para restablecer los datos locales y de sesión,
        abre la configuración de privacidad de tu navegador y elimina los datos del sitio.
        Esto puede restablecer el tema elegido y las marcas utilizadas para contar vistas y descargas.
        También puedes gestionar desde tu navegador las cookies de los servicios externos.
      </p>
    </InfoSection>
  </InfoPage>
);

export default Cookies;
