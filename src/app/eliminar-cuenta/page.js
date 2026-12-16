import Link from 'next/link';
import { anton, inter } from '@/lib/fonts';
import Navbar from '@/app/components/Navbar';

// Public page (no sign-in needed) required by Google Play: how to delete the account and what happens to the
// data. Keep it in sync with api/users/delete-account/route.js and the retention section of /privacy.
// "Eliminar parte de tus datos" (Google Play: deleting some data without deleting the account) names the real
// buttons and menus of the web and the mobile app: keep it in sync when they change.

export const metadata = {
  title: 'Eliminar tu cuenta',
  description:
    'Cómo eliminar tu cuenta de myRankee y tus datos, o solo parte de tus datos sin eliminar la cuenta, desde la app o desde la web.',
};

const SECTIONS = [
  { id: 'antes',           label: 'Antes de eliminarla' },
  { id: 'app',             label: 'Desde la app' },
  { id: 'web',             label: 'Desde la web' },
  { id: 'eliminar-parte',  label: 'Eliminar parte de tus datos' },
  { id: 'que-se-elimina',  label: 'Qué se elimina con la cuenta' },
  { id: 'que-se-conserva', label: 'Qué se conserva' },
  { id: 'sin-acceso',      label: 'Si no puedes acceder' },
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

function Steps({ items }) {
  return (
    <ol className="flex flex-col gap-2">
      {items.map((item, i) => (
        <li key={i} className="flex items-start gap-3 text-[#9CA3AF] text-sm leading-relaxed">
          <span className="flex-shrink-0 w-6 h-6 rounded-full border border-[#A855F7]/40 bg-[#A855F7]/10 text-[#A855F7] text-xs font-mono flex items-center justify-center">
            {i + 1}
          </span>
          <span className="pt-0.5">{item}</span>
        </li>
      ))}
    </ol>
  );
}

const W = ({ children }) => <strong className="text-white">{children}</strong>;

export default function DeleteAccountPage() {
  return (
    <div className={`${inter.className} min-h-screen bg-[#0A0A0A] flex flex-col`}>
      <Navbar />

      <div className="flex-1 max-w-5xl mx-auto px-6 py-12 w-full">
        <div className="mb-10 flex flex-col gap-2">
          <span className="text-[#A855F7] text-xs font-mono uppercase tracking-widest">Legal</span>
          <h1 className={`${anton.className} text-white text-4xl md:text-5xl leading-none`}>
            Eliminar tu cuenta
          </h1>
          <p className="text-[#71717A] text-sm">Última actualización: 16 de diciembre de 2026</p>
        </div>

        <div className="flex gap-12">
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

          <main className="flex-1 flex flex-col gap-10">

            <div className="flex flex-col gap-3">
              <P>
                Puedes eliminar tu cuenta de myRankee y todos tus datos en cualquier momento, desde la app para Android
                e iOS o desde la web. La eliminación es <W>inmediata y definitiva</W>: no se puede deshacer y no
                podremos recuperar tu cuenta ni tu contenido.
              </P>
              <div className="p-4 rounded-xl border border-[#A855F7]/30 bg-[#A855F7]/5">
                <p className="text-[#9CA3AF] text-sm leading-relaxed">
                  <W>Desinstalar la app no elimina tu cuenta.</W> Tu cuenta y tus datos siguen existiendo hasta que la
                  eliminas siguiendo estos pasos.
                </p>
              </div>
              <P>
                Si solo quieres borrar parte de tu información y seguir usando myRankee, consulta{' '}
                <a href="#eliminar-parte" className="text-[#A855F7] hover:underline">
                  Eliminar parte de tus datos sin eliminar tu cuenta
                </a>.
              </P>
            </div>

            <Section id="antes" title="Antes de eliminarla">
              <P>
                Si quieres conservar una copia de tu información (perfil, puntuaciones, reseñas, listas, backlog y más),
                descárgala primero:
              </P>
              <ul className="flex flex-col gap-1.5">
                <Li><W>App:</W> Perfil → ⚙ → Ajustes → Zona de peligro → Exportar datos.</Li>
                <Li>
                  <W>Web:</W>{' '}
                  <Link href="/settings?tab=peligro" className="text-[#A855F7] hover:underline">Configuración → Zona de peligro</Link>{' '}
                  → Exportar datos.
                </Li>
              </ul>
              <P>Recibirás un archivo JSON con tus datos.</P>
            </Section>

            <Section id="app" title="Desde la app (Android e iOS)">
              <Steps
                items={[
                  'Abre la app de myRankee e inicia sesión.',
                  <>Ve a la pestaña <W>Perfil</W> y toca el icono <W>⚙</W> (arriba).</>,
                  <>Elige <W>Ajustes</W> y después <W>Zona de peligro</W>.</>,
                  <>Toca <W>Eliminar cuenta</W>.</>,
                  'Escribe tu nombre de usuario, introduce tu contraseña y marca la casilla «Entiendo que esta acción es irreversible…».',
                  <>Toca <W>Eliminar definitivamente</W> y confirma.</>,
                ]}
              />
              <P>Tu sesión se cerrará y la cuenta quedará eliminada en ese momento.</P>
            </Section>

            <Section id="web" title="Desde la web">
              <Steps
                items={[
                  <>Inicia sesión en <Link href="/login" className="text-[#A855F7] hover:underline">myrankee.com</Link>.</>,
                  <>
                    Abre el menú de tu perfil y entra en <W>Configuración</W> → <W>Zona de peligro</W> (
                    <Link href="/settings?tab=peligro" className="text-[#A855F7] hover:underline">ir directamente</Link>).
                  </>,
                  <>Pulsa <W>Eliminar cuenta</W>.</>,
                  'Escribe tu nombre de usuario, introduce tu contraseña y marca la casilla de confirmación.',
                  <>Pulsa <W>Eliminar cuenta</W> para confirmar.</>,
                ]}
              />
            </Section>

            <Section id="eliminar-parte" title="Eliminar parte de tus datos sin eliminar tu cuenta">
              <P>
                Puedes borrar contenido concreto de myRankee y seguir usando tu cuenta. Inicia sesión en la app o en la
                web y sigue estos pasos:
              </P>
              <ul className="flex flex-col gap-2">
                <Li>
                  <W>Puntuaciones:</W> en la página del juego, toca <W>Puntuar</W> y después <W>Quitar puntuación</W>{' '}
                  (igual en la app y en la web). Tu reseña de ese juego, si la tienes, se mantiene.
                </Li>
                <Li>
                  <W>Reseñas:</W> en la página del juego, abre el menú <W>⋯</W> de tu reseña y elige{' '}
                  <W>Eliminar reseña</W>. Se borran también los «me gusta» y comentarios que recibió; tu puntuación se
                  mantiene.
                </Li>
                <Li>
                  <W>Comentarios:</W> en la app, abre el menú <W>⋯</W> de tu comentario y elige{' '}
                  <W>Eliminar comentario</W>; en la web, pulsa el icono de papelera junto al comentario.
                </Li>
                <Li>
                  <W>Listas:</W> abre la lista y pulsa <W>Eliminar</W> (app) o <W>Eliminar lista</W> (web); se borran
                  sus juegos y sus seguidores. Para quitar solo un juego, pulsa la <W>✕</W> sobre su portada (en la web
                  aparece al pasar el ratón).
                </Li>
                <Li>
                  <W>Backlog:</W> en la página del juego, vuelve a tocar el estado activo (<W>Jugado</W>,{' '}
                  <W>Jugando</W> o <W>Pendiente</W>), o en la pestaña Backlog de tu perfil elige{' '}
                  <W>Quitar del backlog</W>.
                </Li>
                <Li>
                  <W>Favoritos:</W> en la página del juego, toca <W>En favoritos</W>, o en la pestaña Favoritos de tu
                  perfil pulsa la <W>✕</W> (app) o <W>Quitar</W> (web) sobre el juego.
                </Li>
                <Li>
                  <W>Top 5:</W> en tu perfil, abre el menú <W>⋯</W> del juego y elige <W>Quitar del Top 5</W> (app),
                  o pasa el ratón sobre él y pulsa <W>Quitar</W> (web).
                </Li>
                <Li>
                  <W>Foto de perfil, biografía, banner y enlaces a redes:</W> en la app, Perfil → <W>⚙</W> →{' '}
                  <W>Ajustes</W> → <W>Perfil</W>; en la web,{' '}
                  <Link href="/settings?tab=perfil" className="text-[#A855F7] hover:underline">Configuración → Perfil</Link>.
                  Ahí puedes usar <W>Quitar foto</W> (app) o <W>Eliminar foto</W> (web) y <W>Quitar banner</W>, o borrar
                  la biografía o un enlace y guardar con <W>Guardar cambios</W> o <W>Guardar redes sociales</W>.
                </Li>
                <Li>
                  <W>Seguidores y seguidos:</W> en el perfil de la persona (o en la lista que sigues), pulsa{' '}
                  <W>Siguiendo</W> para dejar de seguirla. Si no quieres que alguien te siga, puedes bloquearlo desde el
                  menú <W>⋯</W> de su perfil: el bloqueo elimina el seguimiento en los dos sentidos.
                </Li>
              </ul>
              <P>
                Estos borrados son <W>inmediatos y definitivos</W>: no se pueden deshacer. El resto de tu cuenta y de tu
                contenido se mantiene. Los registros de seguridad (12 meses) se conservan como se explica en{' '}
                <a href="#que-se-conserva" className="text-[#A855F7] hover:underline">Qué se conserva</a>.
              </P>
              <P>
                Para borrar cualquier otro dato, escríbenos a privacidad@myrankee.com indicando tu nombre de usuario y qué
                quieres eliminar.
              </P>
            </Section>

            <Section id="que-se-elimina" title="Qué se elimina al eliminar la cuenta">
              <P>Al confirmar, borramos de inmediato:</P>
              <ul className="flex flex-col gap-1.5">
                <Li>Tu cuenta: nombre, apellido, nombre de usuario, correo electrónico y contraseña.</Li>
                <Li>Tu perfil: foto de perfil, biografía, imagen de cabecera, enlaces a redes sociales y Top 5.</Li>
                <Li>
                  Tus puntuaciones, reseñas y comentarios, y también los comentarios y «me gusta» que otros usuarios
                  dejaron en tus reseñas.
                </Li>
                <Li>Los «me gusta» que diste.</Li>
                <Li>Tus listas (con sus juegos y seguidores) y las listas que seguías.</Li>
                <Li>Tu backlog y tus juegos favoritos.</Li>
                <Li>Tus seguidores y las personas a las que seguías, y los bloqueos que hiciste o que te afectaban.</Li>
                <Li>Tus notificaciones y las que generaste a otros usuarios, y tus preferencias de notificación.</Li>
                <Li>Tus logros y tu historial de actividad.</Li>
                <Li>Los reportes que enviaste y los reportes sobre ti o sobre tu contenido.</Li>
                <Li>
                  Tus sesiones abiertas en todos los dispositivos y cualquier solicitud pendiente (verificación de correo,
                  recuperación de contraseña o cambio de correo).
                </Li>
              </ul>
              <P>Tu nombre de usuario queda libre y otra persona podrá registrarlo.</P>
            </Section>

            <Section id="que-se-conserva" title="Qué se conserva y durante cuánto tiempo">
              <ul className="flex flex-col gap-2">
                <Li>
                  <W>Registros de seguridad (12 meses):</W> para prevenir fraude y abuso conservamos durante 12 meses los
                  registros técnicos de seguridad (por ejemplo, inicios de sesión, cambios de contraseña o la propia
                  eliminación de la cuenta). Pueden incluir la dirección IP, el navegador o dispositivo usado y, en
                  algunos eventos, el usuario o correo introducido. Ya no están vinculados a ningún perfil y se borran
                  automáticamente al cumplir ese plazo.
                </Li>
                <Li>
                  <W>Intentos de registro (12 meses):</W> la dirección IP y el correo de cada intento de registro, para
                  evitar registros masivos.
                </Li>
                <Li>
                  <W>Copias de seguridad:</W> los datos eliminados pueden permanecer durante un tiempo limitado en las
                  copias de seguridad técnicas de nuestro proveedor de base de datos hasta que se sobrescriben, y solo se
                  usarían para restaurar el servicio tras un fallo grave.
                </Li>
                <Li>
                  <W>Copias temporales:</W> tu perfil y tu foto pueden seguir siendo accesibles durante un breve periodo
                  (como máximo, una hora) en las cachés de nuestros servidores hasta que se actualizan.
                </Li>
                <Li>
                  <W>Lo que compartiste fuera de myRankee:</W> las imágenes, enlaces o textos que compartiste en otras
                  aplicaciones o redes sociales no dependen de nosotros y no podemos borrarlos.
                </Li>
                <Li>
                  <W>Obligaciones legales:</W> si una autoridad nos lo exige o es necesario para defender reclamaciones
                  (por ejemplo, ante un caso de abuso en investigación), podremos conservar los datos imprescindibles
                  durante el tiempo que exija la ley.
                </Li>
              </ul>
              <P>No conservamos tu contenido, tu perfil ni tus datos de contacto fuera de lo indicado aquí.</P>
            </Section>

            <Section id="sin-acceso" title="Si no puedes acceder a tu cuenta">
              <ul className="flex flex-col gap-2">
                <Li>
                  <W>Si has olvidado la contraseña</W>, recupérala primero en{' '}
                  <Link href="/forgot-password" className="text-[#A855F7] hover:underline">¿Olvidaste tu contraseña?</Link>{' '}
                  y después sigue los pasos anteriores.
                </Li>
                <Li>
                  <W>Si no puedes recuperar el acceso</W> (ya no usas ese correo, tu cuenta está suspendida u otro
                  motivo), escríbenos a privacidad@myrankee.com con el asunto «Eliminar mi cuenta», indicando tu nombre
                  de usuario. Si es posible, escríbenos desde el correo asociado a la cuenta. Si no, te pediremos la
                  información necesaria para comprobar que la cuenta es tuya antes de eliminarla.
                </Li>
                <Li>Respondemos en un plazo máximo de 30 días.</Li>
              </ul>
              <div className="p-4 rounded-xl border border-[#1A1A1A] bg-[#111111]">
                <p className="text-white text-sm font-semibold">myRankee — Privacidad</p>
                <p className="text-[#71717A] text-sm mt-1">privacidad@myrankee.com</p>
              </div>
              <P>
                Más información sobre cómo tratamos tus datos en nuestra{' '}
                <Link href="/privacy" className="text-[#A855F7] hover:underline">Política de Privacidad</Link>.
              </P>
            </Section>

          </main>
        </div>
      </div>

    </div>
  );
}
