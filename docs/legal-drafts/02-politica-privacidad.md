# Política de Privacidad (`/privacy`): cambios propuestos

- Última actualización: **[día de publicación]** (formato: "3 de diciembre de 2026").
- Índice lateral (`SECTIONS`): se añade **"Aplicación móvil"** (`id: 'app'`) después de "¿Qué datos recogemos?". El resto se
  mantiene en el mismo orden.
- El tono, los componentes (`Section`, `P`, `Li`, caja morada) y el contacto (privacidad@myrankee.com) no cambian.

---

## ¿Quiénes somos? [SUSTITUYE el primer párrafo]

Antes: "MyRankee es una comunidad online de videojuegos que permite a los usuarios puntuar, reseñar y compartir su experiencia
con juegos. Somos el responsable del tratamiento de los datos personales que recopilamos a través de esta plataforma."

> MyRankee es una comunidad online de videojuegos que permite a los usuarios puntuar, reseñar y compartir su experiencia con
> juegos. Puedes usarla desde el sitio web **myrankee.com** y desde las **aplicaciones de MyRankee para Android e iOS** (en
> adelante, «la app»). La web y la app son el mismo servicio: usan la misma cuenta y los mismos datos, y esta política se
> aplica a ambas. Somos el responsable del tratamiento de los datos personales que recopilamos a través de la plataforma.

Segundo párrafo (responsable, correo, ámbito): **[SIN CAMBIOS]**.

---

## ¿Qué datos recogemos?

"Recopilamos los siguientes tipos de datos:" **[SIN CAMBIOS]**

### Datos de registro [SUSTITUYE la lista]

- Nombre y apellido
- Nombre de usuario
- Dirección de correo electrónico
- Contraseña (almacenada como hash bcrypt — nunca en texto plano)
- Fecha y hora de aceptación de los términos y confirmación de que cumples la edad mínima
- Si solicitas cambiar tu correo, la nueva dirección hasta que la confirmes

### Datos de perfil (opcionales) [NUEVO]

- Foto de perfil
- Biografía
- Imagen de cabecera del perfil (elegida entre imágenes de videojuegos) y su posición
- Enlaces a tus redes sociales
- Tu Top 5 de juegos

### Datos de uso [SUSTITUYE la lista]

- Puntuaciones asignadas a videojuegos
- Reseñas y comentarios publicados, y los «me gusta» que das
- Listas de juegos creadas y listas que sigues
- Backlog personal de juegos y juegos favoritos
- Relaciones de seguidores/seguidos
- Usuarios que bloqueas
- Reportes que envías (motivo y descripción)
- Notificaciones dentro de la plataforma y tus preferencias sobre ellas
- Logros desbloqueados

> Las búsquedas que haces se envían a nuestros servidores solo para mostrarte los resultados; no guardamos un historial de
> búsquedas asociado a tu cuenta.

### Datos técnicos [SUSTITUYE la lista]

- Dirección IP (para seguridad y control de abuso)
- User agent del navegador o de la app (tipo de dispositivo, sistema operativo y versión)
- Registros de seguridad (intentos de inicio de sesión y de registro, cambios de contraseña o de correo, etc.)

### Almacenamiento local (localStorage) [SUSTITUYE el título y la lista]

Título nuevo: **"Almacenamiento en tu navegador o dispositivo"**

- En la web: token de sesión JWT en el localStorage del navegador, necesario para mantener la sesión iniciada, y la preferencia
  del banner de privacidad, para no mostrar el aviso de nuevo.
- En la app: token de sesión guardado en el almacenamiento seguro del sistema (Llavero en iOS, Keystore en Android) y una caché
  de imágenes. Más detalles en la sección «Aplicación móvil» y en nuestra Política de Cookies.

---

## Aplicación móvil [NUEVA SECCIÓN, `id="app"`]

> La app usa la misma cuenta y trata los mismos datos que la web. Además, ten en cuenta lo siguiente:

**Permisos del dispositivo**

- **Fotos (acceso para elegir una imagen):** solo te lo pedimos cuando eliges una foto de perfil. Únicamente se sube la imagen que
  seleccionas, recortada y reducida en tu dispositivo antes de enviarla. No accedemos al resto de tu galería.
- **Fotos (solo guardar):** solo te lo pedimos cuando guardas en tu galería la imagen de una reseña que quieres compartir. Este
  permiso permite añadir imágenes, no leer las que ya tienes.
- No usamos la cámara, el micrófono, tu ubicación ni tus contactos.
- Puedes retirar estos permisos en cualquier momento desde los ajustes de tu teléfono; la app seguirá funcionando, salvo esas dos
  acciones.

**Datos guardados en tu dispositivo**

- El token de sesión se guarda en el almacenamiento seguro del sistema y se borra al cerrar sesión.
- Las portadas e imágenes que ves se guardan en una caché para que la app cargue más rápido.
- Los datos de tu cuenta solo se mantienen en la memoria mientras la app está abierta.
- Las imágenes para compartir y el archivo de exportación de tus datos se generan en una carpeta temporal de la app, que el sistema
  vacía periódicamente.

**Lo que la app no hace**

- No incluye herramientas de analítica, de publicidad ni de seguimiento, y no usa identificadores de publicidad del dispositivo.
- No incluye herramientas de informes de errores de terceros.
- No envía notificaciones push. `[PENDIENTE: actualizar este punto cuando se añadan las notificaciones push]`
- Solo escribe en el portapapeles cuando pulsas un botón de «Copiar» o cuando compartes o guardas una imagen en formato
  «Historia»: entonces copia el enlace de lo que compartes, para que puedas pegarlo con el sticker «Enlace» de Instagram.
  Nunca lee el contenido del portapapeles.

**Tiendas de aplicaciones**

> La descarga, instalación y actualización de la app se realizan a través de Google Play o App Store, que tratan tus datos según
> sus propias políticas de privacidad. Estas tiendas pueden facilitarnos estadísticas agregadas (por ejemplo, número de
> instalaciones) y, si lo has permitido en la configuración de tu dispositivo, informes técnicos anónimos de fallos de la app. No
> recibimos tus datos de pago ni tu cuenta de la tienda.

---

## ¿Para qué usamos tus datos?

Lista: se mantienen los seis puntos. Cambian dos y se añade uno:

- **[SUSTITUYE]** "Enviarte correos de verificación de email y recuperación de contraseña" →
  **Enviarte correos de verificación de cuenta, recuperación de contraseña y confirmación de cambio de correo** (incluido un aviso
  a tu dirección anterior cuando solicitas cambiarla) — Base legal: ejecución del contrato (art. 6.1.b RGPD). No te enviamos
  correos publicitarios.
- **[NUEVO, después de "Detectar y prevenir…"]** **Moderar el contenido y atender reportes y bloqueos**, para aplicar nuestros
  Términos de Servicio y proteger a la comunidad — Base legal: ejecución del contrato (art. 6.1.b RGPD) e interés legítimo
  (art. 6.1.f RGPD).
- **[SUSTITUYE]** "Analizar el uso de la plataforma de forma agregada y anónima…" → igual, añadiendo al final: «Este análisis
  solo se realiza en la web; la app no incluye herramientas de analítica.»

Párrafo final ("No utilizamos tus datos para publicidad personalizada…"): **[SIN CAMBIOS]**.

---

## ¿Con quién compartimos tus datos?

Párrafo inicial **[SIN CAMBIOS]**. Cambios en la lista:

- **Supabase [SUSTITUYE]:** «almacenamos tus datos en una base de datos PostgreSQL gestionada por Supabase, con cifrado en reposo,
  y tu foto de perfil en su servicio de almacenamiento de archivos (accesible mediante una URL pública, como el resto de tu perfil).
  Esta infraestructura está ubicada en la Unión Europea (Frankfurt, Alemania).»
- **Vercel [SUSTITUYE]:** «procesa las solicitudes del servidor para servir la plataforma, tanto a la web como a la app. Vercel
  opera desde Estados Unidos.»
- **Resend [SUSTITUYE]:** «recibe tu dirección de email únicamente para enviarte correos de verificación de cuenta, recuperación
  de contraseña y confirmación de cambio de correo. Resend procesa los datos en la Unión Europea (Irlanda).»
- **hCaptcha [SUSTITUYE]:** «se utiliza en el registro y, tras varios intentos fallidos, en el inicio de sesión, tanto en la web
  como en la app (donde se muestra dentro de una ventana web), para prevenir accesos automatizados y abuso. Para ello, hCaptcha
  puede procesar datos técnicos como tu dirección IP e información sobre tu navegador o dispositivo. hCaptcha opera desde Estados
  Unidos.»
- **Vercel Web Analytics [SUSTITUYE la primera frase]:** «utilizamos Vercel Web Analytics **en la web** para entender cómo se usa
  la plataforma. La app no lo utiliza.» (el resto del punto sin cambios)

Párrafo "Datos de videojuegos" **[SUSTITUYE]**:

> **Datos de videojuegos:** consultamos la API de IGDB (Twitch Interactive, Inc.) para obtener información de videojuegos (portadas,
> sinopsis, géneros, plataformas). No enviamos datos personales de usuario a IGDB. Ten en cuenta que las portadas y capturas se
> cargan directamente desde los servidores de imágenes de IGDB, por lo que tu navegador o la app, como con cualquier servidor web,
> les comunica tu dirección IP y datos técnicos de la conexión. Las sinopsis se traducen al español mediante el servicio de DeepL,
> al que únicamente se envía el texto de la sinopsis del videojuego, nunca datos personales de los usuarios.

**[NUEVO]** párrafo a continuación:

> **Contenido que compartes tú:** cuando usas «Compartir» (imagen, enlace o texto de una reseña, enlace de una lista, etc.), lo
> envías a la aplicación o persona que elijas. A partir de ese momento ese contenido queda fuera de MyRankee y se rige por las
> condiciones de esa aplicación.

### Transferencias internacionales de datos

Primer párrafo **[SUSTITUYE]** "…algunos de nuestros proveedores (Vercel, hCaptcha y Vercel Web Analytics)…" por
"…algunos de nuestros proveedores (Vercel, hCaptcha, Vercel Web Analytics y el servidor de imágenes de IGDB)…".
Segundo párrafo **[SIN CAMBIOS]**.

---

## Retención de datos [SUSTITUYE la lista completa]

- **Cuenta activa:** conservamos tus datos mientras mantengas tu cuenta activa.
- **Eliminación de cuenta:** cuando eliminas tu cuenta, borramos **de forma inmediata e irreversible** tu cuenta, tu perfil (incluida
  tu foto) y todo tu contenido y actividad. Las copias de seguridad de la base de datos se renuevan automáticamente y los datos
  eliminados desaparecen de ellas en un plazo máximo de **`[PENDIENTE: N]` días**. Consulta el detalle en
  [Eliminar tu cuenta](/eliminar-cuenta).
- **Registros de seguridad:** se conservan durante 12 meses para prevención de fraude y abuso, también tras eliminar la cuenta (sin
  vincularlos ya a tu perfil). Pueden incluir tu dirección IP, el navegador o dispositivo usado y, en algunos eventos, el usuario o
  correo introducido.
- **Intentos de registro:** la dirección IP y el correo de cada intento de registro se conservan 12 meses para evitar registros
  masivos.
- **Intentos de inicio de sesión y límites de uso:** se borran automáticamente al poco tiempo (normalmente en menos de 24 horas).
- **Tokens de email:** los tokens de verificación de email y de confirmación de cambio de correo expiran en 24 horas; los tokens de
  recuperación de contraseña expiran en 1 hora.
- **Sesiones:** cada sesión caduca a los 30 días sin uso (se renueva mientras la usas). Cambiar la contraseña o «Cerrar sesión en
  todos los dispositivos» invalida las demás sesiones.
- **Datos en tu dispositivo:** se borran al cerrar sesión (token) o cuando el sistema vacía la caché de la app. Ver la Política de
  Cookies.

> ⚠ Los puntos "copias de seguridad", "Registros de seguridad … 12 meses" e "Intentos de registro … 12 meses" requieren las
> correcciones 1–3 de `00-LEEME.md`. Si no se hacen, hay que cambiar estas frases.

---

## Tus derechos (RGPD)

Lista de derechos **[SIN CAMBIOS]**.

Caja "Cómo ejercer tus derechos" **[SUSTITUYE]**:

- **Exportar tus datos:** en la web, [Configuración → Zona de peligro → Exportar mis datos](/settings?tab=peligro); en la app,
  **Perfil → ⚙ Ajustes → Zona de peligro → Exportar datos**.
- **Eliminar tu cuenta:** en la web, [Configuración → Zona de peligro → Eliminar cuenta](/settings?tab=peligro); en la app,
  **Perfil → ⚙ Ajustes → Zona de peligro → Eliminar cuenta**. Todos los pasos, y qué hacer si no puedes acceder a tu cuenta, en
  [Eliminar tu cuenta](/eliminar-cuenta).
- **Rectificar tus datos:** desde Configuración (web) o Ajustes (app) → Perfil y Cuenta.
- **Otros derechos:** escríbenos a privacidad@myrankee.com

Párrafo de la AEPD **[SIN CAMBIOS]**.

---

## Edad mínima [PENDIENTE: decisión tuya]

Hoy hay tres textos distintos:
- Privacidad: «al menos 14 años» para todos.
- Términos: 14 en España, 16 en el resto (salvo umbral inferior), y consentimiento del tutor si eres menor de 18.
- Casillas del registro (web y app): «Confirmo que tengo al menos 14 años».

**Opción A (recomendada): 14 años en todas partes.** No hay que tocar el registro; se quita el 16 de los Términos.
Como el tratamiento se basa en la ejecución del contrato (no en el consentimiento del art. 8 RGPD), el umbral español de 14 años es
defendible. En Google Play eliges "Público objetivo: 13–15, 16–17 y 18+" (ver `06-google-play.md`).

> Para registrarte y crear una cuenta en MyRankee, desde la web o desde la app, debes tener al menos 14 años. Durante el registro
> deberás confirmar que cumples este requisito de edad. Si tienes menos de 18 años, te recomendamos usar MyRankee con conocimiento
> de tu madre, padre o tutor legal.

**Opción B: 14 en España / 16 en el resto, como dicen hoy los Términos.** Hay que cambiar las dos casillas del registro (web y app),
porque hoy no lo piden.

> Para registrarte y crear una cuenta en MyRankee, desde la web o desde la app, debes tener al menos 14 años si resides en España,
> o 16 años si resides en otro país (salvo que su legislación fije una edad inferior). Durante el registro deberás confirmar que
> cumples este requisito de edad.

Segundo párrafo (menor de 14 → avísanos): **[SIN CAMBIOS]**, cambiando «menor de 14 años» por «menor de la edad mínima» con la
opción B.

---

## Cambios en esta política de privacidad [SUSTITUYE "mediante un aviso en la plataforma"]

> …te lo notificaremos por los medios apropiados (por ejemplo, mediante un aviso en la web o en la app) antes de que entren en vigor…

## Contacto [SIN CAMBIOS]
