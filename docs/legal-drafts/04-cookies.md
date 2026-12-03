# Política de Cookies (`/cookies`): cambios propuestos

- Última actualización: **[día de publicación]**.
- Índice (`SECTIONS`): se añade **"En la app móvil"** (`id: 'app'`) después de "Almacenamiento local". Queda:
  ¿Qué son las cookies? · Almacenamiento local · En la app móvil · Gestión en el navegador · Preferencias en MyRankee.
- La app **no necesita banner de consentimiento**: todo lo que guarda es estrictamente necesario para el servicio que pides
  (art. 22.2 LSSI, excepción de almacenamiento técnico).

---

## ¿Qué son las cookies? [AÑADE un párrafo al final]

> En la app de MyRankee para Android e iOS no se usan cookies. La app guarda en tu dispositivo solo la información técnica necesaria
> para funcionar, que te explicamos en la sección «En la app móvil».

## Almacenamiento local que usamos (web)

- Título **[SUSTITUYE]**: «Almacenamiento local que usamos en la web».
- Fila `token`, duración **[SUSTITUYE]**: antes «Hasta cerrar sesión o expiración (7 días)» →
  **«Hasta cerrar sesión o expiración (30 días sin uso; se renueva mientras usas MyRankee)»**.
- Resto de la sección **[SIN CAMBIOS]**.
- **[NUEVO]** al final de la sección:

> La verificación anti-bots de hCaptcha (en el registro y, tras varios intentos fallidos, en el inicio de sesión) se carga desde los
> servidores de hCaptcha, que pueden usar su propio almacenamiento técnico para funcionar, según su política de privacidad.

---

## En la app móvil [NUEVA SECCIÓN, `id="app"`]

> La app no usa cookies ni herramientas de analítica o publicidad. Guarda en tu dispositivo únicamente lo siguiente:

Tabla con el mismo componente `CookieRow`:

| Nombre | Categoría | Finalidad | Duración |
|---|---|---|---|
| Token de sesión | Esencial | Mantiene tu sesión iniciada. Se guarda cifrado en el almacenamiento seguro del sistema (Llavero en iOS, Keystore en Android). | Hasta cerrar sesión o expiración (30 días sin uso; se renueva mientras usas MyRankee) |
| Caché de imágenes | Esencial | Guarda las portadas, avatares e imágenes que ya has visto para que la app cargue más rápido y gaste menos datos. | Hasta que el sistema necesita espacio, borras los datos de la app o la desinstalas |
| Archivos temporales | Esencial | Imágenes que generas para compartir y el archivo de exportación de tus datos. | Hasta que el sistema vacía la carpeta temporal de la app |

> Los datos de tu cuenta (perfil, reseñas, notificaciones…) solo se mantienen en la memoria mientras la app está abierta: no se
> guardan en tu dispositivo. Al cerrar sesión, borramos el token y esos datos.

> En iOS, el sistema puede conservar el token en el Llavero aunque desinstales la app. Si quieres eliminarlo, cierra sesión antes de
> desinstalarla.

> La verificación anti-bots de hCaptcha se muestra dentro de la app en una ventana web, que puede usar su propio almacenamiento
> técnico según la política de privacidad de hCaptcha.

---

## Gestión en el navegador [AÑADE un párrafo al final]

> **En la app:** puedes borrar todos los datos guardados cerrando sesión (Perfil → ⚙ → Cerrar sesión) y, si quieres, borrando los
> datos de la app desde los ajustes de tu teléfono (Android: Ajustes → Aplicaciones → MyRankee → Almacenamiento → Borrar datos) o
> desinstalándola.

## Preferencias en MyRankee [SUSTITUYE]

- Texto de las dos tarjetas: «Exportar mis datos» y «Eliminar mi cuenta» **[SIN CAMBIOS]**.
- Botones: «Configuración» → enlazan a `/settings?tab=peligro` (hoy a `/settings`, que abre Perfil).
- **[NUEVO]** debajo de las tarjetas:

> En la app, encontrarás las mismas opciones en **Perfil → ⚙ Ajustes → Zona de peligro**. Más información sobre la eliminación en
> [Eliminar tu cuenta](/eliminar-cuenta).

Párrafo de contacto **[SIN CAMBIOS]**.
