# Auditoría de privacidad de la app myRankee (iOS/Android)

Revisión de solo lectura del código de `myrankee-mobile` (Expo SDK 58, versión 1.0.0) a 3 de diciembre de 2026, más la
configuración nativa final (`npx expo config --type introspect`, que no escribe nada).

## 1. Permisos del sistema

| Permiso | ¿Se pide? | Cuándo y para qué | Detalle técnico |
|---|---|---|---|
| **Fotos: leer / elegir** | Sí, solo al pulsar "Cambiar foto" en Ajustes → Perfil | Elegir la foto de perfil. Solo se envía la imagen elegida, recortada en el dispositivo a 400×400 JPEG (`src/lib/avatar.ts`) | `ImagePicker.requestMediaLibraryPermissionsAsync()` + `launchImageLibraryAsync`. iOS: falta el texto del permiso en la compilación (ver 00-LEEME, problema A). Android: declara `READ_MEDIA_IMAGES` (problema C) |
| **Fotos: guardar (solo escritura)** | Sí, solo al pulsar "Guardar" en la hoja Compartir → Tarjeta | Guardar en la galería la imagen de la reseña generada en el dispositivo | `expo-media-library` `requestPermissionsAsync(writeOnly = true, ['photo'])` + `Asset.create`. No lee la galería. iOS: `NSPhotoLibraryAddUsageDescription` = "myRankee necesita permiso para guardar en tus Fotos las imágenes que compartes." |
| Cámara | **No** | — | Bloqueado explícitamente (`cameraPermission: false` → `CAMERA tools:node=remove`) |
| Micrófono | **No** | — | Bloqueado (`RECORD_AUDIO tools:node=remove`) |
| Notificaciones push | **No** | No hay `expo-notifications`. Las notificaciones son solo dentro de la app (campana, consulta cada 60 s mientras está abierta) | Las push son la siguiente fase: **habrá que actualizar los textos y el formulario de Google Play cuando se añadan** (token del dispositivo enviado al servidor y a Expo/APNs/FCM) |
| Ubicación, contactos, calendario, Bluetooth, biometría | **No** | — | `NSFaceIDUsageDescription` aparece por defecto (problema B), pero la app no usa Face ID |
| Internet | Sí (implícito) | Toda la app | `INTERNET` |
| Portapapeles | No es un permiso, solo escritura | Al pulsar "Copiar enlace", "Copiar texto", "Copiar imagen" o el nombre de Discord de un perfil, y al compartir o guardar la tarjeta en formato "Historia" (copia el enlace para el sticker «Enlace» de Instagram) | `expo-clipboard` `setStringAsync` / `setImageAsync`. **La app nunca lee el portapapeles** |

## 2. Datos guardados en el dispositivo

| Qué | Dónde | Cuánto tiempo | Archivo |
|---|---|---|---|
| Token de sesión (JWT) | Almacenamiento seguro del sistema: Keychain en iOS, Keystore en Android (`expo-secure-store`) | Hasta cerrar sesión o hasta que caduque (30 días, se renueva al usarla). Una sesión caducada o revocada se borra | `src/auth/token-storage.ts`. **Nunca** en AsyncStorage |
| Caché de imágenes (portadas, capturas, avatares, banners) | Memoria + disco (`expo-image`, `cachePolicy="memory-disk"`) | La gestiona el sistema; se libera al necesitar espacio o al desinstalar | Solo imágenes públicas |
| Datos de la API (perfil, reseñas, feed…) | **Solo en memoria** (React Query) | Mientras la app está abierta. Cerrar sesión llama a `queryClient.clear()` | **No hay persistencia en disco** |
| Imágenes para compartir (PNG) | Carpeta temporal/caché de la app (`react-native-view-shot`) | Hasta que el sistema limpia la caché | Se generan en el dispositivo; no se suben a nuestros servidores |
| Exportación de datos | `Paths.cache/myrankee-datos-<usuario>.json` y después la hoja de compartir del sistema | Hasta que el sistema limpia la caché | El JSON lo genera el servidor (`GET /api/users/export-data`) |
| Preferencias | Formato de tarjeta (Historia/Cuadrada): **solo en memoria** durante la sesión | — | No se guarda nada más |

No hay AsyncStorage, SQLite, cookies propias de la app ni identificadores de dispositivo o de publicidad.

## 3. Servicios externos con los que habla la app

| Servicio | Qué se envía | Para qué |
|---|---|---|
| **myrankee.com** (nuestra API, Vercel + Supabase en Frankfurt) | Todo lo que el usuario hace: datos de registro, puntuaciones, reseñas, comentarios, listas, búsquedas, la foto de perfil elegida, el token. Cabeceras: IP (la ve el servidor), user agent de la app, `X-Client: myrankee-mobile` | El servicio |
| **images.igdb.com** (Twitch/Amazon, EE. UU.) | Peticiones directas de imágenes desde el dispositivo: la IP y el user agent llegan a IGDB como a cualquier servidor web. Ningún dato de la cuenta | Portadas y capturas de juegos (también en la web: `IgdbImage` carga las imágenes directamente desde IGDB) |
| **Supabase Storage** (`*.supabase.co`, Frankfurt) | Descarga directa de fotos de perfil (URL pública). La subida pasa por nuestra API | Mostrar avatares |
| **hCaptcha** (Intuition Machines, EE. UU.) | Vista web (WebView) dentro de la app con `baseUrl` = myrankee.com: hCaptcha recibe la IP, datos técnicos del dispositivo/navegador y señales de interacción | Registro (siempre) e inicio de sesión (tras varios intentos fallidos) |
| **myrankee.com en el navegador integrado** (`expo-web-browser`) | Abre `/terms`, `/privacy` y `/cookies`. Es la web normal: allí sí funciona **Vercel Web Analytics** | Textos legales |
| Enlaces externos | Al tocar una red social de un perfil se abre esa URL (navegador o app de la red social) | Acción del usuario |
| Correo | `mailto:privacidad@myrankee.com` abre la app de correo del usuario | Contacto |
| Hoja de compartir del sistema | La imagen/enlace/texto/JSON va a la app que elija el usuario | Acción del usuario |

**No hay:** analítica (ni Firebase, ni Amplitude, ni Vercel Analytics en la app), informes de errores (ni Sentry ni Bugsnag),
publicidad, SDK de redes sociales, inicio de sesión con Google/Apple, compras dentro de la app, ni servicios de Expo en
ejecución (sin `expo-updates`, sin `expo-notifications`; EAS solo se usaría para compilar).

## 4. Lo que recoge la app y la web no (o lo hace distinto)

| Tema | Web | App |
|---|---|---|
| Sesión | `localStorage` (`token`) | Almacenamiento seguro del sistema (Keychain/Keystore) |
| Aviso de cookies | Banner + `cookie_consent` en `localStorage` | No hay banner: solo almacenamiento estrictamente necesario |
| Analítica | Vercel Web Analytics (sin cookies, agregada) | **Ninguna** |
| Permisos del dispositivo | No aplica (el navegador elige el archivo) | Fotos (leer, para el avatar) y Fotos (solo escritura, para guardar tarjetas) |
| Imágenes para compartir | Se generan en el navegador | Se generan en el dispositivo; se pueden guardar en la galería o copiar al portapapeles |
| Foto de perfil | Se sube el archivo elegido | Se recorta y reduce en el dispositivo (400×400 JPEG) antes de subirla |
| Identificación ante el servidor | Cabecera `Origin` | `X-Client: myrankee-mobile` + user agent de la app (puede acabar en `security_logs`) |
| Tiendas | — | Google Play / App Store pueden darnos estadísticas agregadas de instalación y, si el usuario lo permite en el sistema, informes de fallos (Android vitals; en iOS solo si el usuario acepta compartir análisis con desarrolladores) |

**Conclusión:** la app no recoge ningún tipo de dato nuevo frente a la web. Lo nuevo son dos permisos de fotos (siempre a
petición del usuario), el almacenamiento seguro del token, la caché de imágenes y la posible información de las tiendas.

## 5. Datos del servidor que conviene declarar (comunes a web y app)

Del código de la web (`db/schema.sql`, rutas de la API):

- **Cuenta:** nombre, apellido, usuario, email, hash de contraseña (bcrypt), fecha de aceptación de términos, confirmación de
  edad, email pendiente de confirmar (cambio de email).
- **Perfil (opcional):** foto (Supabase Storage), biografía, banner (URL de una imagen de IGDB + posición), redes sociales, Top 5.
- **Actividad:** puntuaciones, reseñas, comentarios, me gusta, favoritos, backlog, listas (y si son públicas), listas seguidas,
  seguidores/seguidos, bloqueos, reportes (motivo + descripción), notificaciones dentro de la app y sus preferencias, logros,
  registro de actividad (`activity`), número de veces que se comparte una reseña (`shares_count`, sin identificar quién).
- **Seguridad:** `security_logs` (IP, user agent, tipo de evento; en algunos eventos el usuario/email introducido o el nuevo
  email en `metadata`; al borrar la cuenta `user_id` pasa a NULL y se añade un evento `account_deleted` con el id antiguo),
  `registration_attempts` (IP + email), `login_attempts` (email + IP, se borran solos), `rate_limits` (claves por IP/usuario, 3 h).
- **Búsquedas:** el texto buscado se envía al servidor para responder, pero **no se guarda** asociado al usuario.
- **Correos (Resend):** verificación de cuenta, recuperación de contraseña, confirmación de cambio de email (al nuevo) y aviso del
  cambio (al antiguo). No hay correos de marketing ni de notificaciones.
