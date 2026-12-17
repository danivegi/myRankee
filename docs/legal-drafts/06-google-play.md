# Google Play: respuestas para "Seguridad de los datos" y "Clasificación de contenido"

**Respuestas definitivas** (3 de diciembre de 2026), según el código de hoy (ver `01-auditoria-app.md`). Los nombres de los apartados son los de Play Console en
español; pueden variar ligeramente. **Revisa las respuestas otra vez si cambias la app** (sobre todo al añadir notificaciones
push, analítica o informes de fallos).

Pendiente antes de enviar la app: las correcciones de permisos A–D de `00-LEEME.md`, sobre todo la **C** (`READ_MEDIA_IMAGES`). Si la
compilación declara ese permiso, Play Console pedirá además la "Declaración de permisos de fotos y vídeos".

---

## 1. Seguridad de los datos (Data safety)

### Preguntas generales

| Pregunta | Respuesta | Por qué |
|---|---|---|
| ¿Tu aplicación recoge o comparte alguno de los tipos de datos de usuario obligatorios? | **Sí** | Cuenta, perfil, contenido |
| ¿Todos los datos de usuario recogidos por tu aplicación se cifran en tránsito? | **Sí** | Todo va por HTTPS (API, imágenes de IGDB y Supabase, hCaptcha) |
| ¿Qué métodos de creación de cuentas admite tu aplicación? | **Nombre de usuario y contraseña** (también correo + contraseña para iniciar sesión). Sin OAuth/Google | `POST /api/auth/register` |
| URL para eliminar la cuenta | **https://myrankee.com/eliminar-cuenta** | Página nueva, `05-eliminar-cuenta.md` |
| ¿Permites que los usuarios soliciten que se eliminen algunos de sus datos sin tener que eliminar su cuenta? | **Sí** (opcional declararlo) | Se pueden borrar reseñas, puntuaciones, comentarios, listas, favoritos, backlog, foto de perfil y redes sociales. Si te piden URL, puedes usar la misma página |
| ¿Se comparten datos con terceros? | **No** | Supabase, Vercel, Resend y hCaptcha son **proveedores de servicios** que tratan los datos por cuenta nuestra (Google no lo considera "compartir"). Lo que el usuario publica (reseñas, perfil) o envía con "Compartir" lo hace él mismo de forma consciente: tampoco cuenta como compartir |
| Revisión de seguridad independiente (MASA) | **No** | Opcional |
| ¿La app cumple la Política de Familias? | No aplica | La app no va dirigida a menores de 13 años |

### Tipos de datos recogidos

Para todos: **Recogido = Sí · Compartido = No**.
"Efímero" = se procesa solo para responder y no se guarda.

| Categoría → tipo | ¿Efímero? | ¿Obligatorio u opcional? | Finalidades | Qué es exactamente |
|---|---|---|---|---|
| Información personal → **Nombre** | No | Obligatorio | Funciones de la app · Gestión de la cuenta | Nombre y apellido (se muestran en el perfil) |
| Información personal → **Dirección de correo electrónico** | No | Obligatorio | Gestión de la cuenta · Prevención de fraudes, seguridad y cumplimiento | Inicio de sesión, verificación, recuperación, cambio de correo; registros de seguridad e intentos de registro |
| Información personal → **IDs de usuario** | No | Obligatorio | Funciones de la app · Gestión de la cuenta · Prevención de fraudes, seguridad y cumplimiento | Nombre de usuario e id interno |
| Información personal → **Otra información** | No | Opcional | Funciones de la app | Biografía, enlaces a redes sociales, banner del perfil |
| Fotos y vídeos → **Fotos** | No | Opcional | Funciones de la app · Gestión de la cuenta | Solo la foto de perfil que el usuario elige y sube. Guardar tarjetas en la galería **no** es recogida (no sale del dispositivo hacia nosotros) |
| Actividad en la app → **Historial de búsqueda en la app** | **Sí** | Opcional | Funciones de la app | Texto buscado; se envía para obtener resultados y no se guarda (también es válido no declararlo; declararlo como efímero es la opción prudente) |
| Actividad en la app → **Otro contenido generado por el usuario** | No | Opcional | Funciones de la app · Prevención de fraudes, seguridad y cumplimiento | Puntuaciones, reseñas, comentarios, listas, reportes (motivo + descripción) |
| Actividad en la app → **Otras acciones** | No | Opcional | Funciones de la app · Personalización | Me gusta, seguir usuarios/listas, favoritos, Top 5, backlog, bloqueos, logros, preferencias de notificación |
| Actividad en la app → **Interacciones en la app** | No | Obligatorio | Prevención de fraudes, seguridad y cumplimiento | **hCaptcha**: toques, desplazamientos y tiempo en la verificación anti-bots (registro e inicio de sesión tras fallos) |
| Dispositivo u otros IDs → **Dispositivo u otros IDs** | No | Obligatorio | Funciones de la app · Prevención de fraudes, seguridad y cumplimiento | **hCaptcha**: IP, tipo de dispositivo, sistema operativo y datos del navegador de la ventana de verificación. **Notificaciones push** (Android, opcional para el usuario: solo si da el permiso): token de notificaciones de Expo, guardado en nuestro servidor y enviado a Expo y Firebase Cloud Messaging (encargados del tratamiento → "Recogido", no "Compartido") |

### Decisión sobre hCaptcha (opción prudente)

hCaptcha **no publica** una guía para el formulario de Google Play. Lo que sí dice:

- Su [política de privacidad](https://www.hcaptcha.com/privacy) (7 de octubre de 2025) indica que recoge IP, tipo de
  navegador y de dispositivo, sistema operativo, proveedor de internet y fecha/hora, y para verificar que eres humano, eventos
  de ratón, desplazamiento, teclado y toques. Puede conservarlos hasta un año. También usa Sentry para recoger datos de depuración
  cuando hay un error.
- Su [FAQ](https://docs.hcaptcha.com/faq) dice que analiza al visitante "de la web o de la app" (IP, tiempo, movimientos) y que
  actúa como **encargado del tratamiento** (GDPR) / proveedor de servicios: por eso es "Recogido", no "Compartido".
- El manifiesto de privacidad de su SDK de iOS solo declara "Product Interaction" sin vincular. Es menos de lo que dice su
  política, así que no basta como referencia.
- La biblioteca de React Native que usamos activa por defecto los informes de errores a Sentry. **La app pasa `sentry={false}`**
  al componente `Captcha` (`src/components/Captcha.tsx` en el proyecto de la app, comprobado por `__tests__/captcha.test.tsx`),
  así que la verificación no envía informes de errores.

Por eso se declaran las dos filas marcadas **hCaptcha**. Como hCaptcha conserva los datos, ninguna es "efímera". Son
**obligatorias** porque el registro exige la verificación.

**"Diagnósticos" no se declara.** Hubo una versión de este documento que lo incluía, porque al principio la app dejaba Sentry
activado. Ya no hace falta, porque la app desactiva Sentry. **Importante:** sube a Google Play una versión que ya incluya
`sentry={false}`. Si un día se quita, hay que volver a declarar "Información y rendimiento de la app → Diagnósticos"
(obligatorio, Funciones de la app).

### Lo que **no** se declara (y por qué)

| Categoría | Motivo |
|---|---|
| Ubicación (aproximada o precisa) | No se pide ubicación ni se calcula a partir de la IP |
| Información financiera, Salud, Contactos, Calendario, Mensajes (SMS, correos), Audio, Archivos y documentos, Navegación web, Aplicaciones instaladas | No se recogen. Los comentarios son públicos, no mensajes privados. La exportación JSON la genera el servidor para el usuario: no es un archivo subido |
| Información y rendimiento de la app (registros de fallos, diagnósticos) | No hay SDK de informes de fallos en la app y los informes de errores de hCaptcha (Sentry) están desactivados (`sentry={false}`). Android vitals lo recoge Google, no la app |

(Nosotros no medimos pantallas ni toques, ni usamos el ID de publicidad, Android ID, IMEI, etc. La fila de "Interacciones en la
app" se declara **solo por hCaptcha**; "Dispositivo u otros IDs", por hCaptcha y por el token de las notificaciones push.)

> **Notificaciones push (17 de diciembre de 2026, rama `push-notificaciones`):** añadida la finalidad "Funciones de la app" a
> "Dispositivo u otros IDs" (token push de Expo → FCM). El contenido de cada notificación (texto + enlace) no es una categoría
> propia de Play (no son mensajes del usuario). La política de privacidad (`/privacy`, «Notificaciones push») y la de cookies
> (`/cookies`, «En la app móvil») ya lo explican, con Expo y Firebase Cloud Messaging como proveedores y sus garantías de
> transferencia (DPF / Cláusulas Contractuales Tipo). En Play Console, el permiso `POST_NOTIFICATIONS` no necesita declaración.

---

## 2. Clasificación de contenido (cuestionario IARC)

### Datos de partida

- Correo de contacto del cuestionario: privacidad@myrankee.com (o el que uses para Play Console).
- **Categoría:** te recomiendo **"Redes sociales, foros, blogs y contenido generado por los usuarios"** (o el nombre equivalente
  en Play Console), no "Juego": la app no es un juego, y su función principal es publicar reseñas y comentarios e interactuar con
  otros usuarios.

### Respuestas (según el código)

| Tema del cuestionario | Respuesta | Justificación |
|---|---|---|
| ¿Los usuarios pueden interactuar o comunicarse entre sí? | **Sí** | Comentarios, seguir, me gusta, listas que se siguen |
| ¿Los usuarios pueden compartir contenido generado por ellos mismos? | **Sí** | Reseñas, comentarios, listas, foto de perfil, biografía |
| ¿Hay moderación del contenido? (si lo pregunta) | **Sí:** reportes (reseña, comentario, lista, usuario), bloqueo de usuarios y revisión por administradores con suspensión de cuentas | Fase 3F |
| ¿La app comparte la ubicación del usuario con otros usuarios? | **No** | |
| ¿Se pueden comprar bienes digitales? | **No** | Sin compras dentro de la app |
| ¿Hay apuestas, juegos de azar o premios? | **No** | |
| ¿Hay acceso sin restricciones a internet (navegador web)? | **No** | Solo abre nuestras páginas legales y los enlaces de redes sociales que el usuario pone en su perfil |
| Violencia, sangre, contenido sexual, desnudos, lenguaje soez, drogas, alcohol, tabaco, discriminación **creados por la app** | **No** | La app no crea ese contenido |
| ¿Muestra imágenes de terceros que puedan contener violencia o contenido sugerente? | **Sí, ocasionalmente** (responde así si el cuestionario lo pregunta) | Portadas y capturas de IGDB de **juegos de cualquier clasificación**, incluidos PEGI 18 (el carrusel de Inicio usa capturas). No hay filtro por edad. Es la respuesta honesta; puede subir la clasificación a PEGI 12–16 |
| Lenguaje soez de los usuarios | Depende de lo que pregunte: el contenido de los usuarios no se filtra antes de publicarse; se modera a posteriori (reportes) | |

**Resultado esperado:** algo como **PEGI 12 / ESRB Teen** con el aviso **"Los usuarios interactúan"** (quizá PEGI 16 por las
imágenes). Es coherente con la edad mínima de 14 años. Si sale PEGI 16/18, la edad mínima de los textos sigue siendo válida, pero
la ficha de la tienda mostrará esa clasificación.

---

## 3. Otros apartados de "Contenido de la aplicación" en Play Console

| Apartado | Respuesta |
|---|---|
| Política de privacidad (URL) | **https://myrankee.com/privacy** |
| Acceso a la aplicación | **Toda o parte de la funcionalidad está restringida** → crea una **cuenta de prueba** (usuario + contraseña, con el correo verificado) para los revisores. El registro exige hCaptcha y verificar el correo: no lo pueden hacer ellos. Usa una contraseña única para esa cuenta |
| Anuncios | **No, la app no contiene anuncios** |
| Público objetivo | Edad mínima 14 años: **13–15, 16–17 y 18+**. Incluir 13–15 no activa la Política de Familias (eso es solo para menores de 13), pero Google revisará con más cuidado el contenido y la interacción social |
| ¿La app puede atraer involuntariamente a niños? | **No** (estética y temática para adolescentes/adultos) |
| Aplicación de noticias, gubernamental, sanitaria, financiera, de VPN | **No** |
| Funciones de seguridad de contenido generado por usuarios | Términos que prohíben el contenido inaceptable (sí, sección "Contenido prohibido"), reportar contenido y usuarios desde la app (sí), bloquear usuarios (sí), eliminar cuenta desde la app (sí) |
| Permisos sensibles | Si queda `READ_MEDIA_IMAGES` → declaración de fotos y vídeos (mejor evitarla, problema C). No hay ubicación, SMS, llamadas, accesibilidad ni `QUERY_ALL_PACKAGES` |

---

## 4. Para iOS (App Store Connect → Privacidad de la app), por si te sirve

Misma información, con las categorías de Apple:
- **Datos vinculados al usuario:**
  - Información de contacto (nombre, correo).
  - Contenido del usuario (fotos y otro contenido).
  - Identificadores (ID de usuario).
  - Uso (interacciones con el producto: me gusta, seguir).
- **Datos no vinculados al usuario** (hCaptcha): Uso (interacción con el producto) e Identificadores (dispositivo), con
  finalidad de seguridad/funcionalidad. Sin Diagnósticos: la app desactiva los informes de errores de hCaptcha.
- Finalidades: **Funcionalidad de la app** y, para el correo, **Otras finalidades / seguridad**.
- **Rastreo: No.** No se necesita App Tracking Transparency.
- Historial de búsqueda: Apple no lo considera "recogido" si no se guarda más allá de responder a la petición → **no se declara**.
- Apple exige poder eliminar la cuenta dentro de la app: **ya está** (Ajustes → Zona de peligro).
