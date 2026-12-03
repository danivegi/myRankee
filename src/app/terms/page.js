import Link from 'next/link';
import { anton, inter } from '@/lib/fonts';
import Navbar from '@/app/components/Navbar';


export const metadata = {
  title: 'Términos de Servicio',
  description: 'Términos y condiciones de uso de MyRankee.',
};

const SECTIONS = [
  { id: 'aceptacion',      label: 'Aceptación' },
  { id: 'descripcion',     label: 'Descripción del servicio' },
  { id: 'app',             label: 'La app móvil' },
  { id: 'cuentas',         label: 'Cuentas de usuario' },
  { id: 'contenido',       label: 'Contenido del usuario' },
  { id: 'prohibido',       label: 'Contenido prohibido' },
  { id: 'propiedad',       label: 'Propiedad intelectual' },
  { id: 'responsabilidad', label: 'Limitación de responsabilidad' },
  { id: 'suspension',      label: 'Suspensión y eliminación' },
  { id: 'modificaciones',  label: 'Modificaciones' },
  { id: 'ley',             label: 'Ley aplicable' },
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

export default function TermsPage() {
  return (
    <div className={`${inter.className} min-h-screen bg-[#0A0A0A] flex flex-col`}>
      <Navbar />

      <div className="flex-1 max-w-5xl mx-auto px-6 py-12 w-full">
        <div className="mb-10 flex flex-col gap-2">
          <span className="text-[#A855F7] text-xs font-mono uppercase tracking-widest">Legal</span>
          <h1 className={`${anton.className} text-white text-4xl md:text-5xl leading-none`}>
            Términos de Servicio
          </h1>
          <p className="text-[#71717A] text-sm">Última actualización: 3 de diciembre de 2026</p>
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

            <Section id="aceptacion" title="Aceptación de los términos">
              <P>
                Al acceder o usar MyRankee, ya sea desde el sitio web myrankee.com o desde las aplicaciones de
                MyRankee para Android e iOS (en adelante, «la app»), aceptas estos Términos de Servicio en su
                totalidad. Si no estás de acuerdo con alguna parte de estos términos, no podrás acceder al servicio.
              </P>
              <P>
                Al registrarte, declaras que has leído, comprendido y aceptado estos términos, así como nuestra{' '}
                <Link href="/privacy" className="text-[#A855F7] hover:underline">Política de Privacidad</Link>{' '}
                y{' '}
                <Link href="/cookies" className="text-[#A855F7] hover:underline">Política de Cookies</Link>.
              </P>
            </Section>

            <Section id="descripcion" title="Descripción del servicio">
              <P>
                MyRankee es una plataforma online que permite a los usuarios descubrir videojuegos, asignar
                puntuaciones, escribir reseñas, crear listas personalizadas y conectar con otros jugadores.
              </P>
              <P>
                El servicio se ofrece de forma gratuita. Nos reservamos el derecho de introducir funciones
                de pago en el futuro, siempre con aviso previo.
              </P>
              <P>
                MyRankee está disponible en la web y en la app. Ambas dan acceso al mismo servicio con la misma
                cuenta: lo que haces en una se refleja en la otra.
              </P>
            </Section>

            <Section id="app" title="La app móvil">
              <P>
                <strong className="text-white">Licencia de uso.</strong> Te concedemos una licencia personal, limitada,
                no exclusiva, intransferible y revocable para descargar, instalar y usar la app en los dispositivos que
                poseas o controles, únicamente para usar MyRankee conforme a estos términos. No puedes descompilar,
                modificar, distribuir ni crear obras derivadas de la app, salvo en la medida en que la ley lo permita
                expresamente.
              </P>
              <P>
                <strong className="text-white">Tiendas de aplicaciones.</strong> La app se distribuye a través de
                Google Play y App Store. Su descarga y sus actualizaciones también se rigen por las condiciones de la
                tienda correspondiente. Si descargas la app desde App Store, se aplica además el Acuerdo de Licencia de
                Usuario Final estándar de Apple; en caso de contradicción, prevalecen estos términos en lo que la ley y
                las condiciones de Apple permitan. Google y Apple no son parte de estos términos ni responsables de la
                app ni de su contenido, ni están obligados a prestar soporte sobre ella: para cualquier consulta,
                contacta con nosotros.
              </P>
              <P>
                <strong className="text-white">Requisitos y actualizaciones.</strong> La app necesita conexión a
                internet y una versión compatible del sistema operativo. Podemos publicar actualizaciones que corrijan
                errores o añadan funciones, y dejar de dar soporte a versiones antiguas de la app o del sistema
                operativo. Algunas funciones pueden requerir la versión más reciente.
              </P>
              <P>
                <strong className="text-white">Permisos.</strong> La app solo solicita los permisos del dispositivo
                necesarios para las funciones que usas (por ejemplo, acceso a tus fotos para elegir tu foto de perfil).
                Puedes consultar el detalle en nuestra{' '}
                <Link href="/privacy#app" className="text-[#A855F7] hover:underline">Política de Privacidad</Link>.
              </P>
              <P>
                <strong className="text-white">Desinstalar no elimina tu cuenta.</strong> Si quieres eliminar tu cuenta
                y tus datos, sigue los pasos de{' '}
                <Link href="/eliminar-cuenta" className="text-[#A855F7] hover:underline">Eliminar tu cuenta</Link>.
              </P>
            </Section>

            <Section id="cuentas" title="Cuentas de usuario">
              <div className="flex flex-col gap-2">
                <p className="text-white text-sm font-semibold">Requisitos de edad</p>
                <ul className="flex flex-col gap-1.5">
                  <Li>
                    Debes tener al menos <strong className="text-white">14 años</strong> para registrarte.
                  </Li>
                  <Li>
                    Si tienes menos de 18 años, debes contar con el consentimiento de tu madre, padre o tutor legal.
                  </Li>
                </ul>
              </div>

              <div className="flex flex-col gap-2">
                <p className="text-white text-sm font-semibold">Responsabilidades</p>
                <ul className="flex flex-col gap-1.5">
                  <Li>Debes proporcionar información veraz y mantenerla actualizada.</Li>
                  <Li>Eres el único responsable de mantener la confidencialidad de tu contraseña.</Li>
                  <Li>Debes notificarnos inmediatamente cualquier uso no autorizado de tu cuenta.</Li>
                  <Li>No puedes crear más de una cuenta por persona.</Li>
                  <Li>No puedes transferir o vender tu cuenta a terceros.</Li>
                  <Li>
                    Tu cuenta es la misma en la web y en la app; protege el acceso a los dispositivos en los que tengas
                    la sesión iniciada. Si pierdes un dispositivo, cambia tu contraseña o usa «Cerrar sesión en todos
                    los dispositivos».
                  </Li>
                </ul>
              </div>
            </Section>

            <Section id="contenido" title="Contenido del usuario">
              <P>
                <strong className="text-white">Propiedad:</strong> Eres el titular de las reseñas, comentarios
                y listas que publicas en MyRankee. No te cedemos ningún derecho sobre ellos.
              </P>
              <P>
                <strong className="text-white">Licencia de uso:</strong> Al publicar contenido en MyRankee,
                nos otorgas una licencia no exclusiva, mundial, libre de regalías y sublicenciable para
                mostrar, distribuir y reproducir dicho contenido dentro de la plataforma, incluyendo en
                vistas de otros usuarios y en resultados de búsqueda.
              </P>
              <P>
                Esta licencia es estrictamente para operar el servicio y no incluye el uso con fines
                publicitarios ni la venta a terceros.
              </P>
              <P>
                Al publicar contenido, declaras que tienes los derechos necesarios para hacerlo y que
                no vulneras derechos de terceros.
              </P>
              <P>
                <strong className="text-white">Imágenes para compartir:</strong> puedes generar imágenes y textos con
                tus puntuaciones y reseñas para compartirlos fuera de MyRankee. Lo que compartes así sale de la
                plataforma: no podemos retirarlo de otros servicios aunque después lo borres en MyRankee.
              </P>
              <P>
                <strong className="text-white">Reportes y bloqueos:</strong> desde la web y desde la app puedes
                reportar reseñas, comentarios, listas y usuarios que incumplan estos términos, y bloquear a otros
                usuarios. Revisamos los reportes y podemos retirar el contenido o suspender la cuenta responsable,
                según la sección «Suspensión y eliminación de cuentas».
              </P>
            </Section>

            <Section id="prohibido" title="Contenido prohibido">
              <P>Está estrictamente prohibido publicar contenido que:</P>
              <ul className="flex flex-col gap-1.5">
                <Li>Sea ilegal, amenazante, acosador, difamatorio u obsceno.</Li>
                <Li>Infrinja derechos de propiedad intelectual de terceros.</Li>
                <Li>Contenga spam, publicidad no solicitada o enlaces maliciosos.</Li>
                <Li>Suplante la identidad de otra persona o entidad.</Li>
                <Li>Promueva discriminación por raza, género, orientación sexual, religión o nacionalidad.</Li>
                <Li>Contenga malware, virus o código diseñado para dañar sistemas informáticos.</Li>
                <Li>Trate de hackear, hacer scraping masivo o sobrecargar los servidores de MyRankee.</Li>
                <Li>Publique datos personales de terceros sin su consentimiento.</Li>
              </ul>
              <P>
                El incumplimiento de estas normas puede resultar en la suspensión o eliminación permanente
                de tu cuenta.
              </P>
            </Section>

            <Section id="propiedad" title="Propiedad intelectual de MyRankee">
              <P>
                El diseño, código fuente, logotipos, marcas, gráficos y demás elementos de MyRankee son propiedad exclusiva de Daniel Vega Alcázar (titular de la plataforma MyRankee) o de sus licenciatarios, y están protegidos por la legislación de propiedad intelectual.
              </P>
              <P>
                Los datos de videojuegos (portadas, descripciones, metadatos) son proporcionados por
                IGDB (Twitch Interactive, Inc.) bajo sus propios términos de uso.
              </P>
              <P>
                No puedes copiar, modificar, distribuir ni usar el contenido propiedad de MyRankee sin
                autorización escrita previa.
              </P>
            </Section>

            <Section id="responsabilidad" title="Limitación de responsabilidad">
              <P>
                MyRankee se ofrece <strong className="text-white">&quot;tal cual&quot;</strong> y{' '}
                <strong className="text-white">&quot;según disponibilidad&quot;</strong>. No garantizamos que el
                servicio sea ininterrumpido, seguro o libre de errores.
              </P>
              <ul className="flex flex-col gap-1.5">
                <Li>No somos responsables de pérdidas de datos debidas a fallos técnicos.</Li>
                <Li>No somos responsables de las opiniones expresadas por los usuarios.</Li>
                <Li>No somos responsables de daños indirectos, incidentales o consecuentes.</Li>
                <Li>
                  No somos responsables de fallos causados por tu dispositivo, tu sistema operativo, tu conexión a
                  internet o las tiendas de aplicaciones.
                </Li>
                <Li>Nuestra responsabilidad máxima total no superará 100 €.</Li>
              </ul>
            </Section>

            <Section id="suspension" title="Suspensión y eliminación de cuentas">
              <P>
                Nos reservamos el derecho de suspender o eliminar cuentas que violen estos términos, sin
                previo aviso en casos graves.
              </P>
              <ul className="flex flex-col gap-1.5">
                <Li>Suspensión temporal: para infracciones menores o primera infracción.</Li>
                <Li>Eliminación permanente: para infracciones graves o reincidentes.</Li>
                <Li>
                  Puedes eliminar tu propia cuenta en cualquier momento desde{' '}
                  <Link href="/settings?tab=peligro" className="text-[#A855F7] hover:underline">Configuración</Link>{' '}
                  en la web o desde Ajustes en la app. Consulta los pasos y qué datos se eliminan en{' '}
                  <Link href="/eliminar-cuenta" className="text-[#A855F7] hover:underline">Eliminar tu cuenta</Link>.
                </Li>
              </ul>
              <P>
                Tras la eliminación, tus datos serán eliminados conforme a nuestra{' '}
                <Link href="/privacy" className="text-[#A855F7] hover:underline">Política de Privacidad</Link>.
              </P>
            </Section>

            <Section id="modificaciones" title="Modificaciones del servicio">
              <P>
                Podemos modificar, suspender o discontinuar cualquier parte del servicio en cualquier momento.
                Te notificaremos con al menos 30 días de antelación ante cambios significativos en estos términos,
                mediante un aviso en la web o en la app.
              </P>
              <P>
                El uso continuado de MyRankee tras la publicación de cambios constituye la aceptación
                de los nuevos términos.
              </P>
            </Section>

            <Section id="ley" title="Ley aplicable">
              <P>
                Estos términos se rigen por la legislación española. Cualquier disputa se someterá a los
                tribunales competentes de España, sin perjuicio de los derechos que como consumidor te
                correspondan según la normativa de tu país de residencia.
              </P>
              <P>
                Para usuarios de la UE, también aplican las disposiciones del Reglamento (UE) 2016/679
                (RGPD) y la Directiva de Servicios de la Sociedad de la Información.
              </P>
            </Section>

          </main>
        </div>
      </div>

    </div>
  );
}
