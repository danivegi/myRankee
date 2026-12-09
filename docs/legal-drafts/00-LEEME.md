# Borradores legales: web + app (bloque 6, parte 1)

Estado: **aprobado y aplicado el 3 de diciembre de 2026** en `/privacy`, `/terms`, `/cookies` y la nueva `/eliminar-cuenta`
(edad mínima 14 años en todas partes; copias de seguridad sin plazo concreto). El texto publicado son los `page.js`; los
borradores 02–05 quedan como historial de lo que se decidió. Las correcciones 1–3 de abajo están hechas en el código.
Las respuestas finales para Google Play están en `06-google-play.md`. Siguen pendientes los problemas A–E de la app.

## Archivos

| Archivo | Contenido |
|---|---|
| `01-auditoria-app.md` | Qué hace realmente la app: permisos, datos en el dispositivo, servicios externos y diferencias con la web |
| `02-politica-privacidad.md` | Cambios en `/privacy`, sección a sección, con el texto final propuesto |
| `03-terminos.md` | Cambios en `/terms` |
| `04-cookies.md` | Cambios en `/cookies` (incluye una sección nueva para la app) |
| `05-eliminar-cuenta.md` | Texto completo de la nueva página pública `/eliminar-cuenta` y dónde enlazarla |
| `06-google-play.md` | Respuestas para el formulario de seguridad de los datos (Data safety) y para el cuestionario de clasificación de contenido (IARC) |

## Cómo leer los borradores

- **[NUEVO]**: párrafo o sección que no existe hoy.
- **[SUSTITUYE]**: reemplaza el texto actual. El texto antiguo se cita para que veas qué cambia.
- **[SIN CAMBIOS]**: se mantiene tal cual.
- `[PENDIENTE: …]`: un dato que debes confirmar o una decisión tuya antes de publicar.
- "Última actualización" en las tres páginas → **el día que publiques** (formato actual: "3 de diciembre de 2026").

Cuando me des el visto bueno, paso el texto aprobado a los `page.js` con los mismos componentes (`Section`, `P`, `Li`, cajas)
y creo `src/app/eliminar-cuenta/page.js` y los enlaces.

## Antes de publicar: el texto legal depende de estas correcciones

Hoy los textos prometen algunas cosas que el código no hace. Los borradores describen **lo que hará el sistema después de estas
correcciones**. Si prefieres no hacerlas, hay que cambiar el texto (lo indico en cada caso).

| # | Problema | Dónde | Qué propongo |
|---|---|---|---|
| 1 | Al eliminar la cuenta **no se borra la foto de perfil** del almacenamiento (Supabase Storage, carpeta `avatars`). La URL sigue siendo pública. `DELETE /api/users/avatar` sí la borra, pero `delete-account` no | Web, `api/users/delete-account/route.js` | Borrar `avatars/<id>.(jpg\|png\|webp)` dentro del borrado de la cuenta (mismo código que `DELETE /api/users/avatar`) |
| 2 | La política dice que los **registros de seguridad se conservan 12 meses**, pero `security_logs` y `registration_attempts` **no se purgan nunca** | Web | Purga periódica (o oportunista, como `login_attempts`) de las filas con más de 12 meses. Te daré el SQL para revisarlo |
| 3 | La política dice que al eliminar la cuenta los datos se borran "en un plazo máximo de 30 días", pero el borrado es **inmediato**. Las copias de seguridad de Supabase sí los conservan unos días | Texto | El borrador dice "inmediato" + "copias de seguridad hasta `[PENDIENTE: N]` días". **Confirma el plan de Supabase y la retención de sus copias** (Supabase → Project Settings → Backups) |
| 4 | **Edad mínima incoherente:** Privacidad dice 14 años para todos; Términos dicen 14 en España y 16 en el resto; las casillas del registro (web y app) dicen "al menos 14 años" | Texto + registro | Decisión tuya (ver `02-politica-privacidad.md`, sección "Edad mínima"). Recomiendo **14 años en todas partes**, como en las casillas, y quitar lo de 16 de los Términos |
| 5 | La Política de Cookies dice que la sesión caduca a los **7 días**; hoy son **30 días con renovación** | Texto | Corregido en el borrador |
| 6 | La política dice que Resend solo envía verificación y recuperación; también envía los **correos de cambio de email** (al nuevo y aviso al antiguo) | Texto | Corregido en el borrador |
| 7 | La lista de datos que recogemos no menciona foto de perfil, biografía, banner, redes sociales, favoritos/Top 5, me gusta, bloqueos, reportes ni notificaciones | Texto | Añadido en el borrador |

### Problemas de la app que salen de la auditoría (no he tocado nada)

No afectan a Expo Go, pero sí a la primera compilación para las tiendas:

| # | Problema | Efecto | Arreglo (en `app.json`, cuando lo autorices) |
|---|---|---|---|
| A | **iOS: falta `NSPhotoLibraryUsageDescription`** en la configuración final. `expo-media-library` (`photosPermission: false`) borra el texto que pone `expo-image-picker`, porque los plugins se aplican en orden inverso. Comprobado con `npx expo config --type introspect` | En una compilación real de iOS, "Cambiar foto de perfil" pedirá un permiso sin texto de explicación → el sistema lo rechaza o la app se cierra. **En Expo Go funciona** (Expo Go trae sus propios textos), por eso no se ha visto | Quitar `"photosPermission": false` de `expo-media-library` (o poner el mismo texto que en `expo-image-picker`) |
| B | **iOS: `NSFaceIDUsageDescription`** con el texto por defecto en inglés ("Allow $(PRODUCT_NAME) to access your Face ID biometric data."), añadido por `expo-secure-store`. La app no usa Face ID | Apple puede preguntar por qué se declara Face ID | `["expo-secure-store", { "faceIDPermission": false }]` |
| C | **Android: `READ_MEDIA_IMAGES` y `READ_MEDIA_VISUAL_USER_SELECTED`** (de `expo-media-library` con `granularPermissions: ["photo"]`), más `READ/WRITE_EXTERNAL_STORAGE` | La política de Google Play sobre permisos de fotos y vídeos solo permite `READ_MEDIA_IMAGES` si el acceso amplio a la galería es la función principal de la app. Elegir un avatar y guardar una imagen no lo es: **Google pedirá una declaración y probablemente la rechazará** | Bloquear esos permisos (`android.blockedPermissions`). Elegir la foto ya usa el selector del sistema y guardar una imagen propia no necesita permiso de lectura en Android 10+, **pero hay que probarlo en una compilación de desarrollo** (Expo Go no usa el manifiesto de la app) |
| D | **Android: `SYSTEM_ALERT_WINDOW` y `VIBRATE`** aparecen en la configuración (valores por defecto de Expo) | `SYSTEM_ALERT_WINDOW` solo hace falta en desarrollo | Bloquear `SYSTEM_ALERT_WINDOW` en producción; comprobar el manifiesto final de la compilación |
| E | **iOS: el token se queda en el llavero (Keychain) tras desinstalar.** Si alguien desinstala sin cerrar sesión y reinstala, vuelve a entrar con la sesión anterior (hasta 30 días) | Comportamiento conocido de iOS | El borrador lo explica. Opcional: borrar el token en el primer arranque tras instalar |
