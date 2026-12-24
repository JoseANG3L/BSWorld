import React from 'react';
import { FileText } from 'lucide-react';
import InfoPage, { InfoHero, InfoSection, InfoLink } from '../components/InfoPage';

const Terminos = () => (
  <InfoPage>
    <InfoHero
      icon={FileText}
      title="Términos de uso"
      desc="Condiciones de participación y uso de BSWorld. Actualizado en diciembre de 2026."
    />
    <InfoSection title="1. Qué es BSWorld">
      <p>
        BSWorld es una plataforma comunitaria para descubrir y compartir complementos, mapas,
        minijuegos, modpacks, paquetes y personajes de BombSquad. Puedes consultar el catálogo,
        visitar los perfiles públicos y acceder a sus enlaces de descarga. Al usar BSWorld aceptas estas condiciones.
      </p>
    </InfoSection>
    <InfoSection title="2. Cuentas y participación">
      <p>
        Necesitas una cuenta para publicar, comentar, reaccionar con Me gusta, seguir usuarios
        y gestionar tus publicaciones. Puedes acceder con correo y contraseña o con los proveedores
        de inicio de sesión disponibles. Mantén tus datos actualizados y tus credenciales a salvo.
      </p>
      <p>
        Respeta la identidad y la privacidad de los demás usuarios. La cuenta de BSWorld es independiente de la cuenta del juego.
        Consulta cómo gestionamos tus datos en <InfoLink to="/privacidad">Privacidad</InfoLink>.
      </p>
    </InfoSection>
    <InfoSection title="3. Contenido, créditos y licencias">
      <p>
        Publica contenido propio o para el que tengas autorización. Proporciona un título, créditos correctos,
        información de compatibilidad, imágenes y enlaces que identifiquen el contenido ofrecido.
        Respeta los derechos de los autores de los archivos, imágenes, vídeos y otros materiales que compartas.
      </p>
      <p>
        Los permisos para instalar, modificar o redistribuir un mod dependen de la licencia y de las condiciones
        de su autor. Consulta <InfoLink to="/licencias">Licencias</InfoLink> antes de reutilizar contenido de terceros.
      </p>
    </InfoSection>
    <InfoSection title="4. Publicación, visibilidad y moderación">
      <p>
        Puedes guardar borradores, editar apartados desde Mis Mods y elegir entre visibilidad pública,
        privada o no listada. El estado de la publicación y sus permisos determinan quién puede acceder a ella.
        Las nuevas aportaciones públicas o no listadas de usuarios pasan por revisión.
      </p>
      <p>
        El equipo de administración puede revisar, corregir, cambiar la visibilidad, rechazar o retirar
        contenido que incumpla estas condiciones. Puedes consultar el estado de tus aportes y sus avisos desde tu cuenta.
      </p>
    </InfoSection>
    <InfoSection title="5. Uso aceptable">
      <p>
        Está prohibido compartir malware, contenido ilícito, enlaces engañosos, spam o material sin autorización,
        acosar o suplantar a otros usuarios, o manipular los contadores y las funciones de la plataforma.
        Los enlaces de descarga deben corresponder al contenido descrito.
      </p>
    </InfoSection>
    <InfoSection title="6. Descargas y servicios externos">
      <p>
        Las publicaciones pueden incluir archivos, imágenes y vídeos de servicios externos. La disponibilidad de
        los enlaces y la compatibilidad del contenido dependen de cada autor y proveedor. Comprueba la versión del juego
        y las instrucciones de instalación antes de usar un mod.
      </p>
      <p>
        La moderación de las fichas no constituye una certificación técnica de los archivos enlazados.
        Puedes comunicar enlaces rotos, contenido sospechoso o infracciones de autoría desde Contacto.
      </p>
    </InfoSection>
    <InfoSection title="7. Foro y puntos">
      <p>
        Los temas y las respuestas del <InfoLink to="/foro">foro</InfoLink> son públicos. Evita compartir
        información privada y respeta las normas de la comunidad al publicar enlaces e imágenes.
      </p>
      <p>
        Los puntos sirven para canjear artículos dentro de la plataforma. En la tienda se muestran
        el paquete y el importe en pesos mexicanos antes de continuar con PayPal.
        Los pagos de prueba están identificados como Sandbox y sus puntos se registran por separado.
        Un reembolso o una reversión retira los puntos correspondientes del saldo.
      </p>
    </InfoSection>
    <InfoSection title="8. Disponibilidad">
      <p>
        BSWorld se ofrece "tal cual", sin garantías de disponibilidad continua. Podemos modificar o
        interrumpir el servicio avisando con antelación razonable cuando sea posible.
      </p>
    </InfoSection>
    <InfoSection title="9. Contacto">
      <p>
        Para dudas sobre estas condiciones, reportes o solicitudes relacionadas con tus publicaciones,
        utiliza la página de <InfoLink to="/contacto">Contacto</InfoLink>.
      </p>
    </InfoSection>
  </InfoPage>
);

export default Terminos;
