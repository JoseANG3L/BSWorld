import React from 'react';
import { Shield } from 'lucide-react';
import InfoPage, { InfoHero, InfoSection, InfoLink } from '../components/InfoPage';

const Privacidad = () => (
  <InfoPage>
    <InfoHero
      icon={Shield}
      title="Política de privacidad"
      desc="Información sobre los datos utilizados por las funciones de BSWorld. Actualizado en diciembre de 2026."
    />
    <InfoSection title="1. Datos que recogemos">
      <ul className="list-disc space-y-2 pl-5">
        <li>Los <strong>datos de cuenta</strong> incluyen el identificador de usuario, correo electrónico, nombre de usuario, fecha de registro, avatar y datos de acceso del método de autenticación elegido.</li>
        <li>Tu <strong>perfil</strong> puede contener una descripción, imagen de avatar y enlaces a redes sociales o sitio web que decidas añadir.</li>
        <li>Las <strong>publicaciones</strong> almacenan títulos, descripciones, créditos, imágenes, vídeos, enlaces de descarga, etiquetas, estado, visibilidad y fechas de creación y modificación.</li>
        <li>La <strong>actividad</strong> incluye comentarios, respuestas, Me gusta, relaciones de seguimiento, contadores de vistas y descargas y notificaciones de tu cuenta.</li>
        <li>Los <strong>datos del navegador</strong> incluyen la sesión, preferencias de tema y marcas locales que evitan conteos repetidos. Consulta <InfoLink to="/cookies">Cookies y almacenamiento local</InfoLink>.</li>
        <li>Al contactar con BSWorld, puedes compartir tu nombre, correo y los detalles de la consulta.</li>
      </ul>
    </InfoSection>
    <InfoSection title="2. Para qué los usamos">
      <p>
        Utilizamos estos datos para crear y mantener cuentas, mostrar y gestionar el catálogo, permitir
        interacciones entre usuarios, moderar publicaciones, calcular estadísticas y mostrar notificaciones
        dentro de BSWorld. Esta versión de la plataforma no incluye un sistema propio de anuncios personalizados.
      </p>
    </InfoSection>
    <InfoSection title="3. Qué información es visible">
      <p>
        Los perfiles públicos muestran el nombre de usuario, avatar, descripción, redes sociales,
        publicaciones públicas, listas de Me gusta, seguidores y seguidos. Los comentarios y créditos
        publicados también pueden ser visibles para otras personas.
      </p>
      <p>
        El correo electrónico se utiliza para la identificación de tu cuenta y aparece en tu configuración
        a partir de tu sesión de Supabase Auth. Las consultas públicas de perfiles utilizan exclusivamente
        los campos necesarios para mostrar el usuario. La migración de privacidad del proyecto configura
        permisos de columna para impedir la lectura del correo a través de la API de perfiles,
        tanto para visitantes como para usuarios autenticados.
      </p>
      <p>
        La visibilidad y el estado de cada publicación determinan su acceso. Los administradores pueden
        gestionar los datos de contenido y moderación de acuerdo con los permisos de la aplicación.
      </p>
    </InfoSection>
    <InfoSection title="4. Servicios y alojamiento de datos">
      <p>
        Al comprar puntos, <InfoLink href="https://www.paypal.com/mx/legalhub/paypal/privacy-full">PayPal</InfoLink> procesa
        el pago. Guardamos la cuenta asociada al pedido, los identificadores de la operación, el importe,
        los puntos, las fechas y los reembolsos para verificar el saldo y atender consultas. Los datos de la
        tarjeta se introducen en PayPal. Los temas, respuestas y reacciones del foro son públicos.
      </p>
      <p>
        BSWorld utiliza <InfoLink href="https://supabase.com/docs/guides/auth">Supabase</InfoLink> para autenticación,
        cuentas, base de datos y notificaciones. El proyecto incluye políticas de acceso por fila
        para restringir distintas operaciones según la cuenta y su rol. El proveedor también publica su propia <InfoLink href="https://supabase.com/privacy">información de privacidad</InfoLink>.
      </p>
      <ul className="list-disc space-y-2 pl-5">
        <li>En el <strong>inicio de sesión</strong> con un proveedor externo intervienen <InfoLink href="https://policies.google.com/privacy?hl=es">Google</InfoLink>, <InfoLink href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement">GitHub</InfoLink> o <InfoLink href="https://discord.com/privacy">Discord</InfoLink>, según tu elección.</li>
        <li>Las <strong>imágenes</strong> de portadas, avatares y galerías pueden proceder de <InfoLink href="https://es.imgbb.com/privacy">ImgBB</InfoLink> y otros alojamientos. Algunas miniaturas se solicitan a <InfoLink href="https://github.com/weserv/images/blob/5.x/Privacy-Policy.md">wsrv.nl</InfoLink> para reducir su tamaño.</li>
        <li>Los <strong>avatares de respaldo</strong> se solicitan a <InfoLink href="https://www.dicebear.com/start/what-is-dicebear/">DiceBear</InfoLink> utilizando el nombre de usuario como semilla.</li>
        <li>Las miniaturas y el reproductor externo de <strong>vídeos</strong> pueden conectar con YouTube. El reproductor bajo demanda utiliza el modo de privacidad mejorada de <InfoLink href="https://support.google.com/youtube/answer/171780?hl=es">YouTube</InfoLink>.</li>
      </ul>
      <p>
        Estas conexiones y los enlaces hacia descargas, redes sociales o sitios de otros autores pueden
        comunicar al proveedor datos técnicos como la dirección IP y la dirección del recurso solicitado.
        Cada servicio dispone de sus propias condiciones y prácticas de privacidad.
      </p>
    </InfoSection>
    <InfoSection title="5. Gestionar tus datos">
      <p>
        Desde <InfoLink to="/configuracion">Configuración</InfoLink> puedes modificar tu avatar, nombre de usuario,
        descripción, enlaces y contraseña. También puedes editar o eliminar tus publicaciones, comentarios propios,
        reacciones y avisos desde sus apartados correspondientes.
      </p>
      <p>
        La zona de peligro de Configuración incluye una opción para borrar el registro del perfil.
        Para solicitar la eliminación completa de la cuenta de autenticación o de otros datos asociados,
        o para pedir acceso o corrección de datos que no puedas gestionar desde la web, utiliza <InfoLink to="/contacto">Contacto</InfoLink>.
      </p>
      <p>
        Los datos de perfil, publicaciones e interacciones se conservan mientras sus registros existan en
        la base de datos de BSWorld. Los archivos alojados por terceros se gestionan en sus respectivos servicios.
      </p>
    </InfoSection>
    <InfoSection title="6. Menores">
      <p>
        BSWorld no está dirigido a menores de 13 años. Si eres madre, padre o tutor y necesitas consultar
        o retirar datos de un menor, puedes comunicarte con nosotros mediante <InfoLink to="/contacto">Contacto</InfoLink>.
      </p>
    </InfoSection>
  </InfoPage>
);

export default Privacidad;
