# Nueva página pública `/eliminar-cuenta`

Requisito de Google Play: una página web pública, **accesible sin iniciar sesión**, que explique cómo pedir la eliminación de la
cuenta y de sus datos. Esta URL es la que se pone en Play Console (Seguridad de los datos → "Eliminar cuenta: URL").

## Implementación prevista (cuando lo apruebes)

- `src/app/eliminar-cuenta/page.js`: página **estática** (sin datos de usuario, sin `localStorage`), mismo diseño que
  `/privacy` (Navbar, etiqueta "Legal", título en Anton, índice lateral, `Section`/`P`/`Li`, cajas). Funciona con la sesión
  cerrada: `proxy.js` solo actúa sobre `/api/*`.
- `metadata`: título «Eliminar tu cuenta», descripción «Cómo eliminar tu cuenta de MyRankee y tus datos, desde la app o desde la web.»
- `sitemap.js` hoy no incluye `/privacy` ni `/terms`; propongo añadir las cuatro páginas legales para que Google las indexe.
- Enlaces:
  - **Footer**, columna "Legal": nuevo enlace «Eliminar cuenta» → `/eliminar-cuenta` (después de «Política de cookies»), y en
    la barra inferior junto a «Privacidad · Términos · Cookies».
  - **Política de privacidad**: secciones "Retención de datos" y "Cómo ejercer tus derechos" (ya incluido en `02-…`).
  - **Términos**: secciones "La app móvil" y "Suspensión y eliminación de cuentas" (ya incluido en `03-…`).
  - **Cookies**: "Preferencias en MyRankee" (ya incluido en `04-…`).
  - Opcional en la app (más adelante, requiere cambiar código): una fila en Ajustes → Información.

---

## Texto de la página

**Etiqueta:** Legal
**Título:** Eliminar tu cuenta
**Subtítulo:** Última actualización: [día de publicación]

Índice: Antes de eliminarla · Desde la app · Desde la web · Qué se elimina · Qué se conserva · Si no puedes acceder a tu cuenta

### Introducción

> Puedes eliminar tu cuenta de MyRankee y todos tus datos en cualquier momento, desde la app para Android e iOS o desde la web.
> La eliminación es **inmediata y definitiva**: no se puede deshacer y no podremos recuperar tu cuenta ni tu contenido.

Caja de aviso (estilo ámbar o morado):

> **Desinstalar la app no elimina tu cuenta.** Tu cuenta y tus datos siguen existiendo hasta que la eliminas siguiendo estos pasos.

### Antes de eliminarla (`id="antes"`)

> Si quieres conservar una copia de tu información (perfil, puntuaciones, reseñas, listas, backlog y más), descárgala primero:
>
> - **App:** Perfil → ⚙ → Ajustes → Zona de peligro → **Exportar datos**.
> - **Web:** Configuración → Zona de peligro → **Exportar datos**.
>
> Recibirás un archivo JSON con tus datos.

### Desde la app (Android e iOS) (`id="app"`)

Lista numerada:

1. Abre la app de MyRankee e inicia sesión.
2. Ve a la pestaña **Perfil** y toca el icono **⚙** (arriba).
3. Elige **Ajustes** y después **Zona de peligro**.
4. Toca **Eliminar cuenta**.
5. Escribe tu nombre de usuario, introduce tu contraseña y marca la casilla «Entiendo que esta acción es irreversible…».
6. Toca **Eliminar definitivamente** y confirma.

> Tu sesión se cerrará y la cuenta quedará eliminada en ese momento.

### Desde la web (`id="web"`)

1. Inicia sesión en [myrankee.com](/login).
2. Abre el menú de tu perfil y entra en **Configuración** → **Zona de peligro** ([ir directamente](/settings?tab=peligro)).
3. Pulsa **Eliminar cuenta**.
4. Escribe tu nombre de usuario, introduce tu contraseña y marca la casilla de confirmación.
5. Pulsa **Eliminar cuenta** para confirmar.

### Qué se elimina (`id="que-se-elimina"`)

> Al confirmar, borramos de inmediato de nuestra base de datos:

- Tu cuenta: nombre, apellido, nombre de usuario, correo electrónico y contraseña.
- Tu perfil: foto de perfil, biografía, imagen de cabecera, enlaces a redes sociales y Top 5.
- Tus puntuaciones, reseñas y comentarios, y también los comentarios y «me gusta» que otros usuarios dejaron en tus reseñas.
- Los «me gusta» que diste.
- Tus listas (con sus juegos y seguidores) y las listas que seguías.
- Tu backlog y tus juegos favoritos.
- Tus seguidores y las personas a las que seguías, y los bloqueos que hiciste o que te afectaban.
- Tus notificaciones y las que generaste a otros usuarios, y tus preferencias de notificación.
- Tus logros y tu historial de actividad.
- Los reportes que enviaste y los reportes sobre ti o sobre tu contenido.
- Tus sesiones abiertas en todos los dispositivos y cualquier solicitud pendiente (verificación de correo, recuperación de
  contraseña o cambio de correo).

> Tu nombre de usuario queda libre y otra persona podrá registrarlo.

### Qué se conserva y durante cuánto tiempo (`id="que-se-conserva"`)

- **Registros de seguridad (12 meses):** para prevenir fraude y abuso conservamos durante 12 meses los registros técnicos de
  seguridad (por ejemplo, inicios de sesión, cambios de contraseña o la propia eliminación de la cuenta). Pueden incluir la
  dirección IP, el navegador o dispositivo usado y, en algunos eventos, el usuario o correo introducido. Ya no están vinculados a
  ningún perfil y se borran automáticamente al cumplir ese plazo.
- **Intentos de registro (12 meses):** la dirección IP y el correo de cada intento de registro, para evitar registros masivos.
- **Copias de seguridad (hasta `[PENDIENTE: N]` días):** nuestra base de datos tiene copias de seguridad automáticas que se renuevan
  periódicamente. Tus datos desaparecen de ellas en ese plazo y solo se usarían para recuperar el servicio tras un fallo grave.
- **Copias temporales:** algunas páginas públicas (por ejemplo, tu perfil) pueden seguir mostrándose unos minutos en la caché del
  sitio hasta que se actualizan.
- **Lo que compartiste fuera de MyRankee:** las imágenes, enlaces o textos que compartiste en otras aplicaciones o redes sociales no
  dependen de nosotros y no podemos borrarlos.
- **Obligaciones legales:** si una autoridad nos lo exige o es necesario para defender reclamaciones (por ejemplo, ante un caso de
  abuso en investigación), podremos conservar los datos imprescindibles durante el tiempo que exija la ley.

> No conservamos tu contenido, tu perfil ni tus datos de contacto fuera de lo indicado aquí.

### Si no puedes acceder a tu cuenta (`id="sin-acceso"`)

- **Si has olvidado la contraseña**, recupérala primero en [¿Olvidaste tu contraseña?](/forgot-password) y después sigue los pasos
  anteriores.
- **Si no puedes recuperar el acceso** (ya no usas ese correo, tu cuenta está suspendida u otro motivo), escríbenos a
  **privacidad@myrankee.com** con el asunto «Eliminar mi cuenta», indicando tu nombre de usuario. Si es posible, escríbenos desde el
  correo asociado a la cuenta. Si no, te pediremos la información necesaria para comprobar que la cuenta es tuya antes de
  eliminarla.
- Respondemos en un plazo máximo de 30 días.

Caja de contacto (igual que en `/privacy`):

> **MyRankee — Privacidad**
> privacidad@myrankee.com

> Más información sobre cómo tratamos tus datos en nuestra [Política de Privacidad](/privacy).

---

## Notas para ti (no van en la página)

- Lo de "Qué se elimina" es exactamente lo que hace `api/users/delete-account/route.js` hoy, **más la foto de perfil**
  (corrección 1 de `00-LEEME.md`).
- "12 meses" para los registros de seguridad e intentos de registro requiere la purga (corrección 2). Sin ella, hay que cambiar el
  texto.
- Una cuenta **suspendida** no puede eliminarse sola (cualquier petición con su token recibe 403), por eso se menciona en
  "Si no puedes acceder". Si quieres, más adelante se puede permitir que una cuenta suspendida se elimine a sí misma.
- La purga de copias de seguridad depende del plan de Supabase: en los planes de pago, las copias diarias se guardan unos días
  (consulta el número exacto en tu panel); con PITR la ventana es la que hayas configurado.
