import Link from 'next/link';
import { anton, inter } from '@/lib/fonts';
import Navbar from '@/app/components/Navbar';


export const metadata = {
  title: 'Política de Privacidad',
  description: 'Política de Privacidad de myRankee. Cómo recogemos, usamos y protegemos tus datos personales.',
};

const SECTIONS = [
  { id: 'quien-somos',    label: '¿Quiénes somos?' },
  { id: 'datos',          label: '¿Qué datos recogemos?' },
  { id: 'app',            label: 'Aplicación móvil' },
  { id: 'uso',            label: '¿Para qué usamos tus datos?' },
  { id: 'compartir',      label: '¿Con quién los compartimos?' },
  { id: 'retencion',      label: 'Retención de datos' },
  { id: 'derechos',       label: 'Tus derechos (RGPD)' },
  { id: 'edad',           label: 'Edad mínima' },
  { id: 'cambios',        label: 'Cambios en esta política' },
  { id: 'contacto',       label: 'Contacto' },
];

function Section({ id, title, children }) {
  return (
    <section id={id} className="flex flex-col gap-4 scroll-mt-24">
      <h2 className={`${anton.className} text-white text-2xl`}>{title}</h2>
      <div className="flex flex-col gap-3">{children}</div>
    </section>
  );
}

function P({ children }) {
  return <p className="text-[#9CA3AF] text-sm leading-relaxed">{children}</p>;
}

function Li({ children }) {
  return (
    <li className="flex items-start gap-2 text-[#9CA3AF] text-sm leading-relaxed">
      <span className="text-[#A855F7] mt-1.5 flex-shrink-0">•</span>
      <span>{children}</span>
    </li>
  );
}

export default function PrivacyPage() {
  return (
    <div className={`${inter.className} min-h-screen bg-[#0A0A0A] flex flex-col`}>
      <Navbar />

      <div className="flex-1 max-w-5xl mx-auto px-6 py-12 w-full">
        {/* Header */}
        <div className="mb-10 flex flex-col gap-2">
          <span className="text-[#A855F7] text-xs font-mono uppercase tracking-widest">Legal</span>
          <h1 className={`${anton.className} text-white text-4xl md:text-5xl leading-none`}>
            Política de Privacidad
          </h1>
          <p className="text-[#71717A] text-sm">Última actualización: 17 de diciembre de 2026</p>
        </div>

        <div className="flex gap-12">
          {/* Sticky sidebar TOC */}
          <aside className="hidden lg:block w-56 flex-shrink-0">
            <div className="sticky top-8 flex flex-col gap-1">
              <p className="text-[#3F3F46] text-[10px] font-mono uppercase tracking-widest mb-3">Contenido</p>
              {SECTIONS.map((s) => (
                <a
                  key={s.id}
                  href={`#${s.id}`}
                  className="text-[#71717A] text-xs py-1.5 pl-3 border-l-2 border-[#1A1A1A] hover:text-white hover:border-[#A855F7] transition-colors"
                >
                  {s.label}
                </a>
              ))}
            </div>
          </aside>

          {/* Content */}
          <main className="flex-1 flex flex-col gap-10">

            <Section id="quien-somos" title="¿Quiénes somos?">
              <P>
                myRankee es una comunidad online de videojuegos que permite a los usuarios puntuar, reseñar
                y compartir su experiencia con juegos. Puedes usarla desde el sitio web{' '}
                <strong className="text-white">myrankee.com</strong> y desde las{' '}
                <strong className="text-white">aplicaciones de myRankee para Android e iOS</strong> (en adelante,
                «la app»). La web y la app son el mismo servicio: usan la misma cuenta y los mismos datos, y esta
                política se aplica a ambas. Somos el responsable del tratamiento de los datos personales que
                recopilamos a través de la plataforma.
              </P>
              <P>
                <strong className="text-white">Responsable del tratamiento:</strong> Daniel Vega Alcázar, responsable de la plataforma myRankee.<br />
                <strong className="text-white">Correo de contacto:</strong> privacidad@myrankee.com<br />
                <strong className="text-white">Ámbito de aplicación:</strong> Unión Europea y resto del mundo.
              </P>
            </Section>

            <Section id="datos" title="¿Qué datos recogemos?">
              <P>Recopilamos los siguientes tipos de datos:</P>

              <div className="flex flex-col gap-2">
                <p className="text-white text-sm font-semibold">Datos de registro</p>
                <ul className="flex flex-col gap-1.5">
                  <Li>Nombre y apellido</Li>
                  <Li>Nombre de usuario</Li>
                  <Li>Dirección de correo electrónico</Li>
                  <Li>Contraseña (almacenada como hash bcrypt — nunca en texto plano)</Li>
                  <Li>Fecha y hora de aceptación de los términos y confirmación de que cumples la edad mínima</Li>
                  <Li>Si solicitas cambiar tu correo, la nueva dirección hasta que la confirmes</Li>
                </ul>
              </div>

              <div className="flex flex-col gap-2">
                <p className="text-white text-sm font-semibold">Datos de perfil (opcionales)</p>
                <ul className="flex flex-col gap-1.5">
                  <Li>Foto de perfil</Li>
                  <Li>Biografía</Li>
                  <Li>Imagen de cabecera del perfil (elegida entre imágenes de videojuegos) y su posición</Li>
                  <Li>Enlaces a tus redes sociales</Li>
                  <Li>Tu Top 5 de juegos</Li>
                </ul>
              </div>

              <div className="flex flex-col gap-2">
                <p className="text-white text-sm font-semibold">Datos de uso</p>
                <ul className="flex flex-col gap-1.5">
                  <Li>Puntuaciones asignadas a videojuegos</Li>
                  <Li>Reseñas y comentarios publicados, y los «me gusta» que das</Li>
                  <Li>Listas de juegos creadas y listas que sigues</Li>
                  <Li>Backlog personal de juegos y juegos favoritos</Li>
                  <Li>Relaciones de seguidores/seguidos</Li>
                  <Li>Usuarios que bloqueas</Li>
                  <Li>Reportes que envías (motivo y descripción)</Li>
                  <Li>Notificaciones dentro de la plataforma y tus preferencias sobre ellas</Li>
                  <Li>Logros desbloqueados</Li>
                </ul>
                <P>
                  Las búsquedas que haces se envían a nuestros servidores solo para mostrarte los resultados; no
                  guardamos un historial de búsquedas asociado a tu cuenta.
                </P>
              </div>

              <div className="flex flex-col gap-2">
                <p className="text-white text-sm font-semibold">Datos técnicos</p>
                <ul className="flex flex-col gap-1.5">
                  <Li>Dirección IP (para seguridad y control de abuso)</Li>
                  <Li>User agent del navegador o de la app (tipo de dispositivo, sistema operativo y versión)</Li>
                  <Li>Registros de seguridad (intentos de inicio de sesión y de registro, cambios de contraseña o de correo, etc.)</Li>
                  <Li>
                    En la app de Android, si activas las notificaciones push: el token de notificaciones de tu dispositivo
                    (ver «Aplicación móvil»)
                  </Li>
                </ul>
              </div>

              <div className="flex flex-col gap-2">
                <p className="text-white text-sm font-semibold">Almacenamiento en tu navegador o dispositivo</p>
                <ul className="flex flex-col gap-1.5">
                  <Li>
                    En la web: token de sesión JWT en el localStorage del navegador, necesario para mantener la sesión
                    iniciada, y la preferencia del banner de privacidad, para no mostrar el aviso de nuevo.
                  </Li>
                  <Li>
                    En la app: token de sesión guardado en el almacenamiento seguro del sistema (Llavero en iOS, Keystore
                    en Android) y una caché de imágenes. Más detalles en la sección «Aplicación móvil» y en nuestra{' '}
                    <Link href="/cookies" className="text-[#A855F7] hover:underline">Política de Cookies</Link>.
                  </Li>
                </ul>
              </div>
            </Section>

            <Section id="app" title="Aplicación móvil">
              <P>
                La app usa la misma cuenta y trata los mismos datos que la web. Además, ten en cuenta lo siguiente:
              </P>

              <div className="flex flex-col gap-2">
                <p className="text-white text-sm font-semibold">Permisos del dispositivo</p>
                <ul className="flex flex-col gap-1.5">
                  <Li>
                    <strong className="text-white">Fotos (acceso para elegir una imagen):</strong> solo te lo pedimos
                    cuando eliges una foto de perfil. Únicamente se sube la imagen que seleccionas, recortada y reducida en
                    tu dispositivo antes de enviarla. No accedemos al resto de tu galería.
                  </Li>
                  <Li>
                    <strong className="text-white">Fotos (solo guardar):</strong> solo te lo pedimos cuando guardas en tu
                    galería la imagen de una reseña que quieres compartir. Este permiso permite añadir imágenes, no leer las
                    que ya tienes.
                  </Li>
                  <Li>
                    <strong className="text-white">Notificaciones (Android):</strong> te lo pedimos solo cuando hay algo que
                    avisarte (por ejemplo, tras publicar tu primera reseña o al abrir tus notificaciones) y puedes decir que
                    no. Sirve para mostrarte notificaciones push en el teléfono.
                  </Li>
                  <Li>No usamos la cámara, el micrófono, tu ubicación ni tus contactos.</Li>
                  <Li>
                    Puedes retirar estos permisos en cualquier momento desde los ajustes de tu teléfono; la app seguirá
                    funcionando, salvo esas acciones.
                  </Li>
                </ul>
              </div>

              <div className="flex flex-col gap-2">
                <p className="text-white text-sm font-semibold">Notificaciones push (solo en la app de Android)</p>
                <P>
                  Si permites las notificaciones, la app te avisa en el teléfono de lo mismo que ves en tus notificaciones
                  de myRankee: nuevos seguidores, «me gusta» y comentarios en tus reseñas, seguidores de tus listas, logros
                  desbloqueados y avisos sobre tu cuenta o tus reportes. La web no envía notificaciones al navegador.
                </P>
                <ul className="flex flex-col gap-1.5">
                  <Li>
                    Para poder enviártelas, la app obtiene un <strong className="text-white">token de notificaciones</strong>:
                    un identificador aleatorio de la app en tu dispositivo, que no contiene tu nombre, tu número de teléfono
                    ni otros identificadores del dispositivo. Lo guardamos asociado a tu cuenta, con el tipo de sistema
                    (Android) y las fechas de registro y de último uso.
                  </Li>
                  <Li>
                    Cada notificación incluye un texto breve (por ejemplo, «Ana ha comentado en tu reseña de Hades») y el
                    enlace a la pantalla que abre. Se envía a través de Expo y de Firebase Cloud Messaging de Google (ver
                    «¿Con quién compartimos tus datos?»).
                  </Li>
                  <Li>
                    Puedes elegir qué tipos recibes en Ajustes → Notificaciones (las mismas preferencias de la web), desactivarlas
                    solo en ese dispositivo desde la app, o retirar el permiso en los ajustes de Android.
                  </Li>
                  <Li>
                    Base legal: ejecución del contrato (art. 6.1.b RGPD), para avisarte de la actividad de tu cuenta que has
                    elegido recibir, y tu permiso en el dispositivo, que puedes retirar en cualquier momento.
                  </Li>
                </ul>
              </div>

              <div className="flex flex-col gap-2">
                <p className="text-white text-sm font-semibold">Datos guardados en tu dispositivo</p>
                <ul className="flex flex-col gap-1.5">
                  <Li>El token de sesión se guarda en el almacenamiento seguro del sistema y se borra al cerrar sesión.</Li>
                  <Li>Las portadas e imágenes que ves se guardan en una caché para que la app cargue más rápido.</Li>
                  <Li>Los datos de tu cuenta solo se mantienen en la memoria mientras la app está abierta.</Li>
                  <Li>
                    Las imágenes para compartir y el archivo de exportación de tus datos se generan en una carpeta temporal
                    de la app, que el sistema vacía periódicamente.
                  </Li>
                </ul>
              </div>

              <div className="flex flex-col gap-2">
                <p className="text-white text-sm font-semibold">Lo que la app no hace</p>
                <ul className="flex flex-col gap-1.5">
                  <Li>
                    No incluye herramientas de analítica, de publicidad ni de seguimiento, y no usa identificadores de
                    publicidad del dispositivo.
                  </Li>
                  <Li>No incluye herramientas de informes de errores de terceros.</Li>
                  <Li>No envía notificaciones push publicitarias ni promocionales: solo avisos de la actividad de tu cuenta.</Li>
                  <Li>
                    Solo escribe en el portapapeles cuando pulsas un botón de «Copiar» o cuando compartes o guardas una
                    imagen en formato «Historia»: entonces copia el enlace de lo que compartes, para que puedas pegarlo con
                    el sticker «Enlace» de Instagram. Nunca lee el contenido del portapapeles.
                  </Li>
                </ul>
              </div>

              <div className="flex flex-col gap-2">
                <p className="text-white text-sm font-semibold">Tiendas de aplicaciones</p>
                <P>
                  La descarga, instalación y actualización de la app se realizan a través de Google Play o App Store,
                  que tratan tus datos según sus propias políticas de privacidad. Estas tiendas pueden facilitarnos
                  estadísticas agregadas (por ejemplo, número de instalaciones) y, si lo has permitido en la
                  configuración de tu dispositivo, informes técnicos anónimos de fallos de la app. No recibimos tus
                  datos de pago ni tu cuenta de la tienda.
                </P>
              </div>
            </Section>

            <Section id="uso" title="¿Para qué usamos tus datos?">
              <P>Tratamos tus datos personales sobre las siguientes bases legales:</P>
              <ul className="flex flex-col gap-1.5">
                <Li>
                  <strong className="text-white">Prestar el servicio y gestionar tu cuenta de usuario</strong> — Base legal: ejecución del contrato (art. 6.1.b RGPD). Necesario para crear y mantener tu cuenta y permitirte usar la plataforma.
                </Li>
                <Li>
                  <strong className="text-white">Enviarte correos de verificación de cuenta, recuperación de contraseña y confirmación de cambio de correo</strong> (incluido un aviso a tu dirección anterior cuando solicitas cambiarla) — Base legal: ejecución del contrato (art. 6.1.b RGPD). No te enviamos correos publicitarios.
                </Li>
                <Li>
                  <strong className="text-white">Enviarte notificaciones push en la app de Android</strong> (si das permiso en tu dispositivo), sobre la actividad de tu cuenta que eliges en tus preferencias — Base legal: ejecución del contrato (art. 6.1.b RGPD). Nunca son publicitarias.
                </Li>
                <Li>
                  <strong className="text-white">Mostrar contenido de la comunidad</strong> (tus reseñas, puntuaciones y listas a otros usuarios) — Base legal: ejecución del contrato (art. 6.1.b RGPD), ya que es la finalidad esencial de una plataforma social de reseñas.
                </Li>
                <Li>
                  <strong className="text-white">Detectar y prevenir actividades fraudulentas o abusivas</strong> (incluido el uso de tu dirección IP y registros de seguridad) — Base legal: interés legítimo (art. 6.1.f RGPD) en garantizar la seguridad de la plataforma y de sus usuarios.
                </Li>
                <Li>
                  <strong className="text-white">Moderar el contenido y atender reportes y bloqueos</strong>, para aplicar nuestros Términos de Servicio y proteger a la comunidad — Base legal: ejecución del contrato (art. 6.1.b RGPD) e interés legítimo (art. 6.1.f RGPD).
                </Li>
                <Li>
                  <strong className="text-white">Cumplir con obligaciones legales</strong> — Base legal: cumplimiento de una obligación legal (art. 6.1.c RGPD).
                </Li>
                <Li>
                  <strong className="text-white">Analizar el uso de la plataforma de forma agregada y anónima</strong>, para entender cómo se utiliza el servicio y mejorarlo — Base legal: interés legítimo (art. 6.1.f RGPD). No se procesan datos personales identificables en este análisis. Este análisis solo se realiza en la web; la app no incluye herramientas de analítica.
                </Li>
              </ul>
              <P>
                No utilizamos tus datos para publicidad personalizada. No vendemos tus datos a terceros.
              </P>
            </Section>

            <Section id="compartir" title="¿Con quién compartimos tus datos?">
              <P>
                Compartimos datos únicamente con los siguientes proveedores de servicios, que actúan como
                encargados del tratamiento bajo los correspondientes contratos de protección de datos:
              </P>
              <ul className="flex flex-col gap-1.5">
                <Li>
                  <strong className="text-white">Supabase (alojamiento de base de datos):</strong> almacenamos tus datos en una base de datos PostgreSQL gestionada por Supabase, con cifrado en reposo, y tu foto de perfil en su servicio de almacenamiento de archivos (accesible mediante una URL pública, como el resto de tu perfil). Esta infraestructura está ubicada en la Unión Europea (Frankfurt, Alemania).
                </Li>
                <Li>
                  <strong className="text-white">Vercel (alojamiento de la aplicación):</strong> procesa las solicitudes del servidor para servir la plataforma, tanto a la web como a la app. Vercel opera desde Estados Unidos.
                </Li>
                <Li>
                  <strong className="text-white">Resend (envío de emails transaccionales):</strong> recibe tu dirección de email únicamente para enviarte correos de verificación de cuenta, recuperación de contraseña y confirmación de cambio de correo. Resend procesa los datos en la Unión Europea (Irlanda).
                </Li>
                <Li>
                  <strong className="text-white">hCaptcha (protección anti-bot):</strong> se utiliza en el registro y, tras varios intentos fallidos, en el inicio de sesión, tanto en la web como en la app (donde se muestra dentro de una ventana web), para prevenir accesos automatizados y abuso. Para ello, hCaptcha puede procesar datos técnicos como tu dirección IP e información sobre tu navegador o dispositivo. hCaptcha opera desde Estados Unidos.
                </Li>
                <Li>
                  <strong className="text-white">Expo — 650 Industries, Inc. (envío de notificaciones push):</strong> cuando
                  la app de Android tiene permiso para notificaciones, nuestro servidor envía cada notificación al servicio de
                  notificaciones push de Expo con el token de notificaciones de tu dispositivo, el texto de la notificación y
                  el enlace que abre; Expo la entrega a través de Firebase Cloud Messaging. Expo opera desde Estados Unidos.
                  Más información en su{' '}
                  <a href="https://expo.dev/privacy" target="_blank" rel="noopener noreferrer" className="text-[#A855F7] hover:underline">política de privacidad</a>.
                </Li>
                <Li>
                  <strong className="text-white">Google Firebase Cloud Messaging (entrega de notificaciones push):</strong>{' '}
                  servicio de Google (Google LLC / Google Ireland Limited) que hace llegar las notificaciones a los
                  dispositivos Android. Recibe el token de notificaciones y el contenido de cada notificación, solo para
                  entregarla. Puede tratar los datos en centros de datos de Google en distintos países, incluido Estados
                  Unidos. Más información en la{' '}
                  <a href="https://firebase.google.com/support/privacy" target="_blank" rel="noopener noreferrer" className="text-[#A855F7] hover:underline">información de privacidad de Firebase</a>.
                </Li>
                <Li>
                  <strong className="text-white">Vercel Web Analytics (análisis de uso):</strong> utilizamos Vercel Web Analytics <strong className="text-white">en la web</strong> para entender cómo se usa la plataforma. La app no lo utiliza. Esta herramienta es respetuosa con la privacidad: <strong className="text-white">no utiliza cookies</strong>, no rastrea a los usuarios entre sitios ni construye perfiles individuales. Los datos recogidos son agregados y anónimos (páginas visitadas, frecuencia de uso, etc.). Además, cualquier identificador personal presente en las URLs (como nombres de usuario) se elimina antes de enviar los datos. Vercel Web Analytics opera desde Estados Unidos.
                </Li>
              </ul>
              <P>
                <strong className="text-white">Datos de videojuegos:</strong> consultamos la API de IGDB (Twitch Interactive, Inc.) para obtener información de videojuegos (portadas, sinopsis, géneros, plataformas). No enviamos datos personales de usuario a IGDB. Ten en cuenta que las portadas y capturas se cargan directamente desde los servidores de imágenes de IGDB, por lo que tu navegador o la app, como con cualquier servidor web, les comunica tu dirección IP y datos técnicos de la conexión. Las sinopsis se traducen al español mediante el servicio de DeepL, al que únicamente se envía el texto de la sinopsis del videojuego, nunca datos personales de los usuarios.
              </P>
              <P>
                <strong className="text-white">Contenido que compartes tú:</strong> cuando usas «Compartir» (imagen, enlace o texto de una reseña, enlace de una lista, etc.), lo envías a la aplicación o persona que elijas. A partir de ese momento ese contenido queda fuera de myRankee y se rige por las condiciones de esa aplicación.
              </P>

              <div className="flex flex-col gap-2 mt-1">
                <p className="text-white text-sm font-semibold">Transferencias internacionales de datos</p>
                <P>
                  Tu base de datos principal está alojada en la Unión Europea (Frankfurt, Alemania). No obstante, algunos de nuestros proveedores (Vercel, hCaptcha, Vercel Web Analytics, Expo, Google Firebase Cloud Messaging y el servidor de imágenes de IGDB) están ubicados en Estados Unidos o pueden tratar datos allí, por lo que determinados datos pueden ser tratados fuera del Espacio Económico Europeo.
                </P>
                <P>
                  En esos casos, las transferencias se realizan con las garantías adecuadas previstas por el RGPD, como las Cláusulas Contractuales Tipo aprobadas por la Comisión Europea o la adhesión de dichos proveedores al marco EU-U.S. Data Privacy Framework, según corresponda en cada caso. En el caso de las notificaciones push:
                </P>
                <ul className="flex flex-col gap-1.5">
                  <Li>
                    <strong className="text-white">Expo (650 Industries, Inc.):</strong> declara estar adherida al EU-U.S.
                    Data Privacy Framework y aplicar, cuando la ley lo exige, Cláusulas Contractuales Tipo u otros mecanismos
                    adecuados (
                    <a href="https://expo.dev/privacy" target="_blank" rel="noopener noreferrer" className="text-[#A855F7] hover:underline">expo.dev/privacy</a>).
                  </Li>
                  <Li>
                    <strong className="text-white">Google (Firebase Cloud Messaging):</strong> Google LLC está adherida al
                    EU-U.S. Data Privacy Framework, y las condiciones de tratamiento de datos de Firebase incluyen las
                    Cláusulas Contractuales Tipo para las transferencias desde Europa (
                    <a href="https://firebase.google.com/support/privacy" target="_blank" rel="noopener noreferrer" className="text-[#A855F7] hover:underline">firebase.google.com/support/privacy</a>
                    {' '}y{' '}
                    <a href="https://firebase.google.com/terms/data-processing-terms" target="_blank" rel="noopener noreferrer" className="text-[#A855F7] hover:underline">condiciones de tratamiento de datos de Firebase</a>).
                  </Li>
                </ul>
                <P>
                  Puedes consultar la adhesión de cada empresa en la web oficial del{' '}
                  <a href="https://www.dataprivacyframework.gov/list" target="_blank" rel="noopener noreferrer" className="text-[#A855F7] hover:underline">Data Privacy Framework</a>.
                </P>
              </div>
            </Section>

            <Section id="retencion" title="Retención de datos">
              <ul className="flex flex-col gap-1.5">
                <Li>
                  <strong className="text-white">Cuenta activa:</strong> conservamos tus datos mientras mantengas tu
                  cuenta activa.
                </Li>
                <Li>
                  <strong className="text-white">Eliminación de cuenta:</strong> cuando eliminas tu cuenta, borramos de
                  forma inmediata e irreversible tu cuenta, tu perfil (incluida tu foto) y todo tu contenido y actividad.
                  Los datos eliminados pueden permanecer durante un tiempo limitado en las copias de seguridad técnicas de
                  nuestro proveedor de base de datos hasta que se sobrescriben, y solo se usarían para restaurar el
                  servicio tras un fallo grave. Consulta el detalle en{' '}
                  <Link href="/eliminar-cuenta" className="text-[#A855F7] hover:underline">Eliminar tu cuenta</Link>.
                </Li>
                <Li>
                  <strong className="text-white">Registros de seguridad:</strong> se conservan durante 12 meses para
                  prevención de fraude y abuso, también tras eliminar la cuenta (sin vincularlos ya a tu perfil). Pueden
                  incluir tu dirección IP, el navegador o dispositivo usado y, en algunos eventos, el usuario o correo
                  introducido.
                </Li>
                <Li>
                  <strong className="text-white">Intentos de registro:</strong> la dirección IP y el correo de cada
                  intento de registro se conservan 12 meses para evitar registros masivos.
                </Li>
                <Li>
                  <strong className="text-white">Intentos de inicio de sesión y límites de uso:</strong> se borran
                  automáticamente al poco tiempo (normalmente en menos de 24 horas).
                </Li>
                <Li>
                  <strong className="text-white">Tokens de email:</strong> los tokens de verificación de email y de
                  confirmación de cambio de correo expiran en 24 horas; los tokens de recuperación de contraseña expiran
                  en 1 hora.
                </Li>
                <Li>
                  <strong className="text-white">Sesiones:</strong> cada sesión caduca a los 30 días sin uso (se renueva
                  mientras la usas). Cambiar la contraseña o «Cerrar sesión en todos los dispositivos» invalida las demás
                  sesiones.
                </Li>
                <Li>
                  <strong className="text-white">Token de notificaciones push:</strong> se borra al cerrar sesión en la
                  app, al desactivar las notificaciones en ese dispositivo, al cambiar la contraseña o «Cerrar sesión en
                  todos los dispositivos», al eliminar tu cuenta, cuando Expo nos indica que el dispositivo ya no las
                  admite (por ejemplo, si desinstalas la app) y, en cualquier caso, tras 60 días sin abrir la app. Los
                  justificantes de envío de Expo que guardamos para detectar esos dispositivos se borran en 24 horas.
                </Li>
                <Li>
                  <strong className="text-white">Datos en tu dispositivo:</strong> se borran al cerrar sesión (token) o
                  cuando el sistema vacía la caché de la app. Consulta la{' '}
                  <Link href="/cookies" className="text-[#A855F7] hover:underline">Política de Cookies</Link>.
                </Li>
              </ul>
            </Section>

            <Section id="derechos" title="Tus derechos (RGPD)">
              <P>
                En virtud del Reglamento General de Protección de Datos (RGPD), tienes los siguientes
                derechos sobre tus datos personales:
              </P>
              <ul className="flex flex-col gap-2">
                <Li><strong className="text-white">Acceso:</strong> Solicitar una copia de todos tus datos.</Li>
                <Li><strong className="text-white">Rectificación:</strong> Corregir datos inexactos o incompletos.</Li>
                <Li><strong className="text-white">Supresión (derecho al olvido):</strong> Solicitar la eliminación de tus datos.</Li>
                <Li><strong className="text-white">Portabilidad:</strong> Recibir tus datos en formato estructurado (JSON).</Li>
                <Li><strong className="text-white">Oposición:</strong> Oponerte al tratamiento de tus datos para determinadas finalidades.</Li>
                <Li><strong className="text-white">Limitación:</strong> Solicitar que limitemos el tratamiento de tus datos.</Li>
                <Li><strong className="text-white">Retirar el consentimiento:</strong> cuando un tratamiento se base en tu consentimiento, puedes retirarlo en cualquier momento, sin que ello afecte a la licitud del tratamiento previo a su retirada.</Li>
              </ul>

              <div className="p-4 rounded-xl border border-[#A855F7]/30 bg-[#A855F7]/5 mt-2">
                <p className="text-white text-sm font-semibold mb-2">Cómo ejercer tus derechos</p>
                <ul className="flex flex-col gap-1.5">
                  <Li>
                    <strong className="text-white">Exportar tus datos:</strong> en la web,{' '}
                    <Link href="/settings?tab=peligro" className="text-[#A855F7] hover:underline">Configuración → Zona de peligro → Exportar mis datos</Link>;
                    en la app, Perfil → ⚙ Ajustes → Zona de peligro → Exportar datos.
                  </Li>
                  <Li>
                    <strong className="text-white">Eliminar tu cuenta:</strong> en la web,{' '}
                    <Link href="/settings?tab=peligro" className="text-[#A855F7] hover:underline">Configuración → Zona de peligro → Eliminar cuenta</Link>;
                    en la app, Perfil → ⚙ Ajustes → Zona de peligro → Eliminar cuenta. Todos los pasos, y qué hacer si
                    no puedes acceder a tu cuenta, en{' '}
                    <Link href="/eliminar-cuenta" className="text-[#A855F7] hover:underline">Eliminar tu cuenta</Link>.
                  </Li>
                  <Li>
                    <strong className="text-white">Rectificar tus datos:</strong> desde Configuración (web) o Ajustes
                    (app) → Perfil y Cuenta.
                  </Li>
                  <Li>
                    <strong className="text-white">Otros derechos:</strong> Escríbenos a privacidad@myrankee.com
                  </Li>
                </ul>
              </div>

              <P>
                Si consideras que el tratamiento de tus datos no es conforme al RGPD, tienes derecho a
                presentar una reclamación ante la{' '}
                <span className="text-white">Agencia Española de Protección de Datos (AEPD)</span>.
              </P>
            </Section>

            <Section id="edad" title="Edad mínima">
              <P>
                Para registrarte y crear una cuenta en myRankee, desde la web o desde la app, debes tener al menos 14 años, de acuerdo con la legislación española en materia de protección de datos. Durante el registro deberás confirmar que cumples este requisito de edad. Si tienes menos de 18 años, debes contar con el consentimiento de tu madre, padre o tutor legal.
              </P>
              <P>
                Si tienes conocimiento de que un menor de 14 años nos ha facilitado datos personales, te rogamos que nos lo comuniques en privacidad@myrankee.com para proceder a su eliminación.
              </P>
            </Section>

            <Section id="cambios" title="Cambios en esta Política de Privacidad">
              <P>
                Podemos actualizar esta Política de Privacidad ocasionalmente para reflejar cambios en el servicio o en la legislación aplicable. Cuando realicemos cambios significativos, te lo notificaremos por los medios apropiados (por ejemplo, mediante un aviso en la web o en la app) antes de que entren en vigor. La fecha de &lsquo;Última actualización&rsquo; al inicio de esta página indica cuándo se revisó por última vez.
              </P>
            </Section>

            <Section id="contacto" title="Contacto">
              <P>
                Para cualquier consulta sobre esta Política de Privacidad o el tratamiento de tus datos
                personales, puedes contactarnos en:
              </P>
              <div className="p-4 rounded-xl border border-[#1A1A1A] bg-[#111111]">
                <p className="text-white text-sm font-semibold">myRankee — Privacidad</p>
                <p className="text-[#71717A] text-sm mt-1">privacidad@myrankee.com</p>
              </div>
              <P>
                Nos comprometemos a responder en un plazo máximo de 30 días.
              </P>
            </Section>

          </main>
        </div>
      </div>

    </div>
  );
}
