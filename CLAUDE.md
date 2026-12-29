# Milky Awards

Web privada de premios para un grupo de amigos. El grupo decide las categorías, nomina y vota, y todo termina en una gala en vivo por Discord. **La gala es el centro del proyecto**; las etapas anteriores existen para prepararla.

- **Diseño aprobado:** `docs/superpowers/specs/2026-12-28-milky-awards-design.md`. Manda sobre este archivo en lo que hace el producto. Si hay que cambiarlo, preguntar antes.
- **Planes:** `docs/superpowers/plans/`. Son cuatro: base y categorías, nominados y clips, votación, y gala con palmarés.
- `Back-end/` y `Front-end/` son la versión anterior, con sus propios repos y fuera de este. Solo sirven de referencia: no arreglarlas, borrarlas ni copiar su código sin revisarlo.

## Cómo funciona

| Etapa | Qué pasa |
|---|---|
| 1. `categories` | Se sugieren, un admin las aprueba y el grupo las apoya. Quedan **15**, contando las obligatorias |
| 2. `nominations` | Cada persona nomina hasta **4** amigos o clips por categoría. Pasan **4**, o más si empatan en el cuarto puesto |
| 3. `voting` | Un voto por persona y categoría |
| 4. `gala` | Un admin comparte pantalla en Discord y la web revela los ganadores |

Después, la edición queda en `finished` y sus ganadores se publican. Nunca se vuelve a una etapa anterior. Un admin cambia la etapa; el reloj solo cierra los cambios.

## Regla central: Postgres decide, la web muestra

- El corte de 15, los finalistas, los empates, los ganadores y los plazos se calculan **solo** en funciones SQL con pruebas. La web nunca los recalcula.
- Toda escritura pasa por una función SQL que comprueba quién llama, la etapa y la fecha. Ninguna tabla admite escritura directa.
- Las funciones fallan con un código (`stage_closed`, `not_admin`...). La web lo traduce a texto.

## Stack

Angular 22, Tailwind 4 y Vitest en `web/`. Supabase (Postgres, Auth con Discord, Storage) y pgTAP en `supabase/`. GSAP para la gala, Playwright en `e2e/`, Vercel para publicar. Gestor de paquetes: **npm**.

- El Angular instalado globalmente es el 19. Usar siempre el del proyecto: `npm --prefix web exec ng -- ...`.
- Supabase local necesita Docker y usa los puertos **5532x**, porque otro proyecto ocupa los 5432x. No detener contenedores ajenos.

## Comandos

Desde la raíz. La primera vez: `npm ci` y `npm --prefix web ci`.

- `npm run web`: la web en `http://localhost:4200`
- `npm run web:test`, `npm run web:build`: Vitest y compilación
- `npm run db:start`, `npm run db:stop`: Supabase local, solo el de este proyecto
- `npm run db:reset`: rehace la base local con migraciones y `seed.sql`
- `npm run db:nominations`: pasa esos datos locales a la etapa de Nominados; una vez, tras `db:reset`
- `npm run db:voting`: y de Nominados a Votación; una vez, tras `db:nominations`
- `npm run db:gala`: y de Votación a Gala, con un empate y un premio sin votos; una vez, tras `db:voting`
- `npm run videos:local`: sube los videos de la portada a la base local; repetir tras `db:reset`. No van al repo
- `npm run db:test`: pgTAP
- `npm run db:types`: regenera `database.types.ts`; hacerlo tras cada migración
- `npm run e2e`: Playwright. Repone los datos locales de `seed.sql` antes de cada prueba

Publicar: `docs/publicar.md`.

La configuración de Supabase está en `supabase/config.jsonc`. Las claves de Discord para probar en local van en `supabase/.env`.

## Estructura

```
web/src/app/
  data/          interfaces pequeñas (qué se puede pedir)
    supabase/    su implementación; único lugar que importa supabase-js
    rehearsal/   la gala inventada del ensayo
    fakes/       implementaciones en memoria para las pruebas
  core/          sesión, permisos de ruta, edición actual, textos de error
  features/      una carpeta por pantalla, con su estado
  shared/        piezas visuales sin lógica de negocio
supabase/
  migrations/    tablas, permisos y funciones
  tests/         pgTAP, un archivo por migración
  seed.sql       datos SOLO locales
```

**Dirección de las dependencias:** `features → core → data (interfaces) ← data/supabase`. `shared` no importa nada de las demás. Las implementaciones se conectan en un único lugar: `app.config.ts`. La única excepción es el ensayo, en `features/gala/gala.routes.ts`.

## DRY

- **Límites y reglas** (15 categorías, 4 nominaciones, 4 finalistas, 20 MB, 45 segundos): en una sola función o restricción de Postgres. Si la web los necesita, los lee de ahí.
- **Tipos:** se derivan de `database.types.ts`, que se genera. No escribir a mano un tipo que ya existe.
- **Textos de error:** solo en `core/error-messages.ts`.
- **Permisos en SQL:** a través de `private.require_member()`, `private.require_admin()` y `private.require_open_stage()`, sin repetir la comprobación en cada función. Si un cambio de admin depende de un recuento, `private.lock_stage()` en lugar de `require_stage()`, nunca después.
- **Cambios desde la web:** cada botón que guarda usa `core/action.ts` (una vez a la vez, y su error). Lo difícil de deshacer, `shared/confirm-button.ts`.
- **Piezas visuales:** si aparecen en dos pantallas, van a `shared/`. Colores y tipografía, como variables en `styles.css`.
- Dos cosas que hoy se parecen pero cambian por motivos distintos **no** se unen.

## SOLID

- **S:** una pantalla muestra, su clase de estado coordina, `data/` habla con Supabase y Postgres decide.
- **O:** una nueva forma de hacer algo se registra, no alarga un `switch`. Ejemplo: cada escena de la gala es una pieza registrada en una lista.
- **L:** cualquier implementación de una interfaz debe poder sustituir a otra. Los fakes pasan las mismas pruebas de comportamiento y fallan con los mismos códigos. El ensayo de la gala es una implementación más, no un `if`.
- **I:** interfaces pequeñas por uso (`CategoryReader`, `CategorySupporter`, `CategoryAdmin`), no un `ApiService` gigante.
- **D:** pantallas y estado dependen de clases abstractas inyectadas con `inject()`, nunca de `SupabaseClient`.
- **Sin excesos:** no crear una abstracción sin un uso real hoy. Las interfaces de `data/` tienen dos: Supabase y las pruebas.

## Seguridad

- **Los resultados son secretos hasta la gala**, también para los admins. La API no los devuelve antes; ocultarlos en la pantalla no basta.
- **Nadie puede saber quién votó o nominó a quién.** Cada persona lee solo lo suyo, sin excepción para admins. Quién **mandó** un clip lo ven los admins, y nadie más.
- RLS en todas las tablas. `anon` no lee tablas ni ejecuta funciones. Los permisos se conceden uno a uno.
- Toda función `security definer` lleva `set search_path = ''` y nombres con esquema.
- La identidad de Discord se lee de `auth.identities`. `raw_user_meta_data` lo puede modificar el usuario.
- Los votos, apoyos y nominaciones únicos se garantizan con restricciones de la base de datos.
- En `web/` solo van la URL y la clave **publicable** de Supabase. La secreta no se usa en ningún sitio del repo.
- Los `.env` no se suben ni se muestran. `.env.example` lleva solo los nombres. La lista real de invitados, los videos del grupo y sus enlaces de YouTube tampoco van al repo.
- `seed.sql` nunca se ejecuta en producción.

## Pruebas

- Primero la prueba que falla, luego el código.
- **pgTAP:** permisos, secreto, unicidad, plazos, empates y cortes. Es lo más importante.
- **Vitest:** estado y pantallas, con los fakes de `data/fakes/` y `testing/render-screen.ts`, que usa la pantalla por sus textos.
- **Playwright:** el recorrido completo de cada etapa.
- GitHub Actions las ejecuta todas en cada push.
- **No decir que algo funciona sin haber ejecutado sus pruebas.** Si fallan, enseñar la salida.

## Interfaz

- Usar `frontend-design` y `emil-design-eng` antes de diseñar o pulir una pantalla.
- Estética de vaca y leche: manchas negras sobre crema, vasos de leche. Referencias en `Front-end/src/assets/images/`.
- Textos en español dominicano, con el humor del grupo ("Mentira ete no va no", "Ya tu votaste en eto. Dime a ve"). Los errores llevan ese tono, pero dejan claro qué pasó y qué hacer.
- Móvil primero, desde 360 px. La gala se diseña para pantalla grande.
- Contraste AA, foco visible y `prefers-reduced-motion`. Nada de `alert()` ni `confirm()`.
- Mirar cada pantalla a 360 y 1280 px y enseñar capturas antes de darla por terminada.
- Los videos se comprimen. Los tres de la portada anterior sumaban 308 MB; Supabase gratis da 1 GB en total y 50 MB por archivo.

## Gala

- Quien presenta avanza con el teclado, a su ritmo.
- Si se recarga la página, sigue donde iba, sin repetir ni adelantar un ganador.
- Discord comprime la imagen: letras grandes, contraste alto y nada que dependa de detalles finos.
- El ensayo usa datos inventados y nunca consulta resultados reales.
- `running-order.ts` decide el orden de la noche, `show.ts` cuándo se avanza y `scenes/` solo dibuja. Una escena nueva se registra en `scenes/registry.ts`.
- El sonido se genera en `sound/`: no hay archivos de audio.
- Las secuencias se hacen con líneas de tiempo de GSAP, no encadenando `setTimeout`.
- La apariencia se decide con bocetos antes de programarla.

## Skills

- `angular-developer`: todo el código Angular.
- `gsap-core`, `gsap-timeline`, `gsap-plugins`, `gsap-performance`: animaciones de la gala.
- `emil-design-eng`, `frontend-design`: interfaz y pulido.

## Forma de trabajar

- Hablar con el usuario en español. Código, tablas y commits en inglés.
- Pasos pequeños, con un commit por paso que funcione. Decir qué cambió y cómo comprobarlo.
- Consultar la documentación actual (Context7) antes de usar la API de una librería.
- Preguntar antes de añadir algo fuera del diseño y antes de crear o cambiar nada en las cuentas del usuario (Discord, Supabase, Vercel).
- Si hacen falta claves, decir cuáles, dónde se consiguen y dónde se ponen. No pedir que las pegue en el chat.
- Ante una duda menor, elegir lo más sencillo para el grupo y anotarlo en el diseño.
