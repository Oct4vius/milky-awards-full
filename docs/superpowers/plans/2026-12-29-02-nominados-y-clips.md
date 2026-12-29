# Nominados y clips: plan de implementación (2 de 4)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cada invitado recorre las categorías y nomina a una persona o un clip en cada una, y un admin cierra la etapa con los finalistas.

**Architecture:** Igual que la etapa 1: tablas sin permisos, funciones SQL que deciden y una web que muestra. Los clips van a un espacio privado de Storage; antes de subir, Postgres reserva una ruta al azar, y solo quien la reservó puede escribir en ella. Ninguna respuesta de la API dice quién nominó a quién ni cuántas nominaciones hay, tampoco a los admins. Quién mandó cada clip lo ven solo los admins.

**Tech Stack:** el del plan 1, más `tus-js-client` para subidas que se reanudan (Supabase las recomienda a partir de 6 MB).

**Spec:** `docs/superpowers/specs/2026-12-28-milky-awards-design.md`

## Global Constraints

- Valen todas las del plan 1 (`2026-12-28-01-base-y-categorias.md`) y `CLAUDE.md`.
- Pasan los **4** más nominados por categoría; si hay empate en el cuarto puesto, pasan todos los empatados. Mínimo **2** candidatos.
- Clips: MP4 o WebM, hasta **20 MB** y **45 segundos**, o un enlace de YouTube. Uno por persona y categoría.
- Esos números viven solo en `public.nomination_rules()`. La web los lee de ahí.
- Una nominación por persona y categoría, modificable hasta el cierre. Nadie se nomina a sí mismo.
- Cualquiera puede añadir a una persona que falte. No se guarda quién la añadió.
- **Secreto:** ninguna función devuelve recuentos ni nominaciones ajenas. Sin excepción para admins.
- **Quién mandó un clip** lo ven solo los admins, en `admin_list_clips`. Un miembro no puede borrar archivos ajenos: la respuesta de Storage al borrar incluye `owner`.
- Las migraciones ya aplicadas en producción (hasta `20261229000800`) no se editan.

## Review Focus

1. Un iPhone graba en `.mov` → no se sube nada y el mensaje dice qué hacer: MP4 o YouTube (Task 7).
2. La subida se corta o termina pasado el cierre → no queda media nominación y la anterior sigue (Tasks 3 y 7).
3. Un admin rechaza un clip o saca a una persona → a quien lo eligió le vuelve a faltar esa categoría y ve por qué (Tasks 2, 3 y 6).
4. Dos personas añaden "Primo Juan" y "primo  juán" → hay uno solo, y a la segunda se le ofrece el que existe (Tasks 1 y 6).
5. Alguien abre las herramientas del navegador → un miembro no ve quién mandó un clip, y un admin no ve nominaciones ajenas ni recuentos (Tasks 3, 4 y 10).

## Archivos

```
supabase/migrations/
  20261229000900_people.sql            invitados sin cuenta
  20261229001000_nominations.sql       tablas, nominar personas, progreso
  20261229001100_clips.sql             clips y su espacio privado
  20261229001200_close_nominations.sql finalistas y paso a votación
supabase/tests/                        un archivo por migración
supabase/nominations.sql               pone la base LOCAL en la etapa 2, para probar
web/src/app/data/
  nominations.ts                       NominationReader, Nominator, ProgressReader
  people.ts                            PersonReader
  clips.ts                             ClipReader, ClipSubmitter, ClipAdmin
  editions.ts                          + NominationCloser
  supabase/ y fakes/                   una implementación de cada una
web/src/app/shared/clip-player.ts      reproduce un archivo o un enlace de YouTube
web/src/app/features/nominate/
  nominate.ts                          recorrido: categoría, anterior, siguiente
  nominate-store.ts                    estado
  person-picker.ts                     elegir o añadir persona
  clip-picker.ts                       elegir clip
  clip-form.ts                         añadir clip
  read-video.ts                        formato, peso y duración antes de subir
web/src/app/features/admin/
  review-clips.ts                      aprobar y rechazar clips
  close-nominations.ts                 estado de cada categoría y cierre
```

## Pantalla

```
┌──────────────────────────┐   ┌──────────────────────────┐
│ < Portada        3 de 15 │   │ < Portada        4 de 15 │
│ ███░░░░░░░░░░░░          │   │ ████░░░░░░░░░░░          │
│                          │   │                          │
│ Peor excusa              │   │ Grito más duro           │
│ para no jugar            │   │ El que despertó a los... │
│                          │   │                          │
│ [Busca o escribe un nom.]│   │ ┌──────────────────────┐ │
│ (o) Luna             ✓   │   │ │  ▶  El susto de Leo  │ │
│ (o) Fulano               │   │ └──────────────────────┘ │
│ (o) Mengana              │   │  [ Este ]                │
│                          │   │ ┌──────────────────────┐ │
│ ¿No está?                │   │ │  ▶  Las 3 a. m.      │ │
│ [ Añadir a "Primo Juan" ]│   │ └──────────────────────┘ │
│                          │   │  [ Añadir un clip ]      │
│ [Anterior]   [Siguiente] │   │ [Anterior]   [Siguiente] │
└──────────────────────────┘   └──────────────────────────┘
```

Elegir guarda al momento y no salta sola a la siguiente. La barra es leche que avanza. El aspecto final se decide con `frontend-design` en las Tasks 6 y 7, con capturas a 360 y 1280 px.

---

### Task 1: Personas que solo se pueden nominar

**Files:**
- Create: `supabase/migrations/20261229000900_people.sql`, `supabase/tests/people_test.sql`
- Modify: `web/src/app/features/admin/member-form.ts`, `member-row.ts`, `members.spec.ts`, `core/error-messages.ts`, `data/fakes/fake-members.ts`, `data/models.ts`

**Interfaces:**
- Produces: `members.discord_username` admite null. `private.add_person(p_name text) returns uuid`, sin permisos para `authenticated`. Códigos `person_exists`, `person_removed`, `username_required`.

- [ ] **Step 1: Pruebas pgTAP que fallan**
  - `admin_save_member(null, 'Primo Juan', '', false)` crea a alguien con `discord_username` null.
  - Con `p_is_admin = true` y sin usuario → `username_required`.
  - `private.add_person('  primo   juán ')` cuando existe "Primo Juan" → `person_exists`; si un admin lo sacó → `person_removed`.
  - Invitar con usuario a "Primo Juan" cuando ya existe uno sin usuario → `person_exists`: hay que editar ese. Dos invitados con usuario sí pueden llamarse igual.
  - `private.add_person('Luna')` cuando Luna es una invitada con usuario → `person_exists`.
  - `private.add_person('')` y 61 caracteres → `invalid_name`.
  - Una cuenta de Discord cuyo nombre es "Primo Juan" recibe `not_invited`: sin usuario no hay entrada.
  - Un admin le pone usuario a "Primo Juan" → esa cuenta entra y conserva el mismo `id`.
  - Al dueño nadie le puede vaciar el usuario → `owner_protected`.
- [ ] **Step 2: Ejecutar.** `npm run db:test` → falla `people_test.sql`
- [ ] **Step 3: Migración.** Quitar `not null` de `discord_username`; `check (discord_username is not null or not is_admin)`; `create or replace` de `admin_save_member` partiendo de `20261229000600_owner.sql`. Los nombres se comparan con `private.title_key`, que ya ignora acentos, mayúsculas y espacios. `add_person` toma `pg_advisory_xact_lock(hashtextextended(title_key, 1))` antes de comprobar, para que dos a la vez no creen dos.
- [ ] **Step 4: Ejecutar.** `npm run db:reset && npm run db:test` → PASS; después `npm run db:types`
- [ ] **Step 5: Pruebas de la pantalla que fallan.** "invites someone who can only be nominated" (sin usuario, la fila dice "Solo se puede nominar" y no muestra `@`); "an admin needs a username" (enseña el texto de `username_required`).
- [ ] **Step 6: Pantalla.** El campo pasa a "Usuario de Discord (vacío si solo se va a nominar)". `MemberInput.discordUsername` sigue siendo `string`; vacío significa ninguno.
- [ ] **Step 7: Ejecutar.** `npm run web:test` → PASS. **Commit:** `feat: people without an account can be in the guest list`

### Task 2: Nominar personas en la base de datos

**Files:**
- Create: `supabase/migrations/20261229001000_nominations.sql`, `supabase/tests/nominations_test.sql`

**Interfaces:**
- Consumes: `private.add_person(text)`, `private.require_open_stage('nominations')`, `private.require_member()`.
- Produces:
  - `clips(id, category_id, author_id, title, path unique null, youtube_id null, status clip_status, created_at)`, con `unique (category_id, author_id)`, `unique (id, category_id)` y exactamente una fuente entre `path` y `youtube_id`. `clip_status`: `pending | approved | rejected`.
  - `nominations(category_id, member_id, person_id null, clip_id null)`, clave `(category_id, member_id)`, exactamente un candidato, y `(clip_id, category_id)` apunta a `clips (id, category_id) on delete cascade`.
  - `nomination_rules() returns table (finalists int, min_candidates int, clip_max_bytes int, clip_max_seconds int, clip_title_min int, clip_title_max int)` → `4, 2, 20971520, 45, 3, 80`
  - `list_nominations() returns table (category_id uuid, title text, description text, kind category_kind, person_id uuid, clip_id uuid, notice text)`, una fila por categoría `selected`, por `position`. `notice`: `person_gone`, `clip_rejected` o null.
  - `nominate_person(p_category uuid, p_person uuid) returns void`
  - `nominate_new_person(p_category uuid, p_name text) returns uuid`
  - `my_progress() returns table (done int, total int)`: sin filas si la etapa actual no tiene pasos. El plan 3 le añade la votación.
  - Códigos: `wrong_kind`, `self_nomination`, `person_not_found`, `category_not_found`.

- [ ] **Step 1: Pruebas que fallan**
  - Nominar dos veces en la misma categoría deja una fila, con la segunda persona.
  - Nominarse → `self_nomination`; a alguien inactivo → `person_not_found`; en categoría `moment` → `wrong_kind`; en una categoría `discarded` o de otra edición → `category_not_found`.
  - Con plazo vencido → `stage_closed`; en la etapa `categories` → `wrong_stage`; sin invitación → `not_a_member`.
  - `nominate_new_person` crea y nomina en un paso. Si la nominación falla por `wrong_kind`, la persona **no** queda creada.
  - `list_nominations` de Fulano no cambia cuando otra persona nomina.
  - Se saca a la persona elegida → `person_id` null, `notice = 'person_gone'` y `my_progress().done` baja uno. Se la vuelve a meter → regresa.
  - `select * from nominations` como miembro **y como admin** → `42501`.
  - Las columnas de `list_nominations` son exactamente las siete de arriba.
- [ ] **Step 2: Ejecutar.** `npm run db:test` → falla
- [ ] **Step 3: Migración.** Tablas con RLS y sin permisos. Guardar con `insert ... on conflict (category_id, member_id) do update`.
- [ ] **Step 4: Ejecutar.** `npm run db:reset && npm run db:test` → PASS; `npm run db:types`
- [ ] **Step 5: Commit:** `feat: nominate people, one per category and member`

### Task 3: Clips en la base de datos

**Files:**
- Create: `supabase/migrations/20261229001100_clips.sql`, `supabase/tests/clips_test.sql`

**Interfaces:**
- Consumes: las tablas y `nomination_rules()` de la Task 2.
- Produces:
  - Bucket privado `clips`: `file_size_limit` leído de `nomination_rules()`, `video/mp4` y `video/webm`.
  - `clip_uploads(path text primary key, member_id, category_id, created_at)`, sin permisos.
  - `prepare_clip_upload(p_category uuid) returns text`: ruta `gen_random_uuid()`, sin persona ni categoría en el nombre.
  - `submit_clip(p_category uuid, p_title text, p_path text, p_seconds numeric, p_youtube_url text) returns uuid`: crea el clip `pending` y lo nomina.
  - `nominate_clip(p_category uuid, p_clip uuid) returns void`
  - `list_clips(p_category uuid) returns table (id uuid, title text, path text, youtube_id text, status clip_status, mine boolean)`: los aprobados y los propios.
  - `my_unused_uploads() returns setof text`: rutas propias sin clip vivo, con más de una hora.
  - `admin_list_clips() returns table (id uuid, category_title text, title text, path text, youtube_id text, status clip_status, author_name text)`: pendientes primero, luego aprobados.
  - `admin_review_clip(p_clip uuid, p_approve boolean) returns void`
  - Códigos: `invalid_clip_title`, `invalid_link`, `clip_too_long`, `clip_missing`, `clip_not_found`, `clip_already_approved`.

- [ ] **Step 1: Pruebas que fallan**
  - Enlaces válidos, todos dan `dQw4w9WgXcQ`: `https://youtu.be/dQw4w9WgXcQ?si=x`, `https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10`, `https://m.youtube.com/watch?app=x&v=dQw4w9WgXcQ`, `https://youtube.com/shorts/dQw4w9WgXcQ`.
  - `https://vimeo.com/1`, `https://youtube.com.malo.com/watch?v=dQw4w9WgXcQ` y `javascript:alert(1)` → `invalid_link`.
  - Ruta que reservó otra persona, o sin archivo subido → `clip_missing`. 46 segundos → `clip_too_long`.
  - Otro clip antes de aprobarse reemplaza al anterior; ya aprobado → `clip_already_approved`.
  - Otro miembro no ve un clip pendiente ni puede nominarlo (`clip_not_found`); aprobado, sí.
  - Rechazar borra todas sus nominaciones; el autor ve `notice = 'clip_rejected'` y puede mandar otro.
  - Revisar funciona con el plazo vencido y falla con `wrong_stage` fuera de la etapa.
  - Con `set role authenticated`, sobre `storage.objects`: insertar solo en ruta reservada por uno mismo y con la etapa abierta; leer el archivo propio, el aprobado (miembros) y el pendiente (admins); borrar solo archivos sin clip vivo, y solo su autor o un admin.
  - Las columnas de `list_clips` son exactamente las de arriba: no dice de quién es.
- [ ] **Step 2: Ejecutar.** `npm run db:test` → falla
- [ ] **Step 3: Migración.** Las políticas llaman a `private.can_upload_clip(name)`, `private.can_watch_clip(name)` y `private.can_delete_clip(name)`. Aprobar y rechazar usan `private.lock_stage('nominations')`.
- [ ] **Step 4: Ejecutar.** `npm run db:reset && npm run db:test` → PASS; `npm run db:types`
- [ ] **Step 5: Commit:** `feat: clips, their private space and their review`

### Task 4: Finalistas y paso a votación

**Files:**
- Create: `supabase/migrations/20261229001200_close_nominations.sql`, `supabase/tests/close_nominations_test.sql`

**Interfaces:**
- Produces:
  - `finalists(id uuid primary key, category_id, person_id null, clip_id null)`, únicos por categoría, sin permisos. El plan 3 decide cómo se leen.
  - `admin_nomination_status() returns table (category_id uuid, title text, enough boolean, pending_clips int)`
  - `admin_drop_category(p_category uuid) returns void`: la deja `discarded`.
  - `admin_close_nominations(p_voting_close_at timestamptz) returns void`
  - Códigos: `pending_clips`, `not_enough_candidates`, `category_has_enough`.

- [ ] **Step 1: Pruebas que fallan**
  - Nominaciones 5, 4, 3, 2, 1 → pasan los cuatro primeros.
  - 5, 4, 3, 2, 2, 1 → pasan cinco. 3, 1, 1, 1, 1, 1 → pasan los seis.
  - No cuentan las personas inactivas ni los clips pendientes o rechazados. Un clip aprobado sin nominaciones no pasa.
  - Con la etapa abierta → `stage_still_open`; con clips por revisar → `pending_clips`; con un solo candidato → `not_enough_candidates`; con fecha pasada → `deadline_in_past`; sin categorías → `no_categories`.
  - Retirar una categoría con suficientes → `category_has_enough`; con la etapa abierta → `stage_still_open`.
  - Al cerrar, la etapa es `voting` con su fecha, y repetirlo da `wrong_stage`.
  - `admin_nomination_status` tiene exactamente esas cuatro columnas. `select * from finalists` como admin → `42501`.
- [ ] **Step 2: Ejecutar.** `npm run db:test` → falla
- [ ] **Step 3: Migración.** Una sola función decide, `private.nomination_cut(p_edition uuid) returns table (category_id, person_id, clip_id, passes boolean)`, con `rank() over (partition by category_id order by count(*) desc) <= finalists`. El estado y el cierre la leen. El cierre usa `private.lock_stage('nominations')`.
- [ ] **Step 4: Ejecutar.** `npm run db:reset && npm run db:test` → PASS; `npm run db:types`
- [ ] **Step 5: Commit:** `feat: close nominations with the finalists`

### Task 5: Datos en la web

**Files:**
- Create: `web/src/app/data/nominations.ts`, `people.ts`, `clips.ts`, y sus implementaciones en `supabase/` y `fakes/`
- Modify: `data/models.ts`, `data/editions.ts`, `supabase/provide-supabase-data.ts`, `fakes/provide-fake-data.ts`, `core/error-messages.ts`, `web/package.json`

**Interfaces (Produces):**

```ts
abstract class NominationReader { abstract list(): Promise<NominationStep[]>; abstract rules(): Promise<NominationRules>; }
abstract class Nominator {
  abstract nominatePerson(category: string, person: string): Promise<void>;
  /** Returns the id of the person it adds. */
  abstract nominateNewPerson(category: string, name: string): Promise<string>;
  abstract nominateClip(category: string, clip: string): Promise<void>;
}
abstract class ProgressReader { /** Null if this stage has no steps. */ abstract mine(): Promise<Progress | null>; }
abstract class PersonReader { /** Active people, by name. */ abstract list(): Promise<Person[]>; }
abstract class ClipReader { abstract list(category: string): Promise<Clip[]>; /** A link that works for an hour. */ abstract url(path: string): Promise<string>; }
abstract class ClipSubmitter {
  abstract submitFile(category: string, title: string, video: VideoFile, progress: (part: number) => void): Promise<void>;
  abstract submitLink(category: string, title: string, url: string): Promise<void>;
}
abstract class ClipAdmin { abstract list(): Promise<ClipToReview[]>; abstract review(id: string, approve: boolean): Promise<void>; }
abstract class NominationCloser {
  abstract status(): Promise<NominationStatus[]>;
  abstract dropCategory(id: string): Promise<void>;
  abstract close(votingClosesAt: Date): Promise<void>;
}
interface VideoFile { file: File; seconds: number }
```

- [ ] **Step 1:** Consultar en Context7 la versión actual de `tus-js-client` y sus opciones; `npm --prefix web i tus-js-client`
- [ ] **Step 2: Prueba que falla** en `core/error-messages.spec.ts`: cada código nuevo de las Tasks 1 a 4 tiene texto propio, distinto del genérico.
- [ ] **Step 3: Implementar.** Tipos derivados de `database.types.ts`. `submitFile`: `prepare_clip_upload`, subida TUS (trozos de 6 MB, sin `x-upsert`), `submit_clip`. Después, y sin hacer esperar ni fallar a nadie, borra lo que devuelva `my_unused_uploads()`. `PersonReader` lee `members` con los permisos que ya existen.
- [ ] **Step 4: Textos**, entre ellos: `self_nomination` "¿Tú mismo? Mentira, ete no va no. Elige a otro."; `person_exists` "Ya esa persona está en la lista. Búscala por su nombre."; `person_removed` "A esa persona la sacó un admin. Pregúntale antes de añadirla."; `clip_too_long` "Ese clip dura mucho. Máximo 45 segundos." (el número, de las reglas).
- [ ] **Step 5: Ejecutar.** `npm run web:test && npm run web:build` → PASS. **Commit:** `feat: read and send nominations and clips from the web`

### Task 6: Recorrer categorías y nominar personas

**Files:**
- Create: `features/nominate/nominate.ts`, `nominate-store.ts`, `person-picker.ts`, `nominate.spec.ts`
- Modify: `app.routes.ts` (`nominar` y `nominar/:category`)

**Interfaces:**
- Consumes: `NominationReader`, `Nominator`, `PersonReader`, `Session`, `EditionStore`, `Action`, `ConfirmButton`.
- Produces: `/nominar` lleva a la primera categoría que falte, o a la primera si están todas. `NominateStore`: `steps`, `current`, `next`, `previous`, `done`.

- [ ] **Step 1: Pruebas que fallan** con `renderScreen`
  - "starts at the first category left"; "goes back and forth"; "at the end says that everything is done".
  - "saves on tap"; "puts back the previous choice when it fails, and says why".
  - "does not offer yourself"; "filters ignoring accents and capitals".
  - "adds someone missing after confirming", con la pregunta "¿Añadir a Primo Juan? Le saldrá a todo el mundo."
  - "offers who is already there instead of adding them again".
  - "says that the person is gone and asks for another" (`person_gone`).
  - "once closed, shows my choices without buttons".
- [ ] **Step 2: Ejecutar.** `npm run web:test` → fallan
- [ ] **Step 3: Implementar**, con `frontend-design` y `emil-design-eng`. Las opciones son botones de radio reales, para que funcionen con teclado y lector de pantalla. Una sola caja filtra y sirve para añadir.
- [ ] **Step 4: Ejecutar y mirar** a 360 y 1280 px. **Commit:** `feat: walk the categories and nominate people`

### Task 7: Clips en la pantalla

**Files:**
- Create: `shared/clip-player.ts`, `features/nominate/clip-picker.ts`, `clip-form.ts`, `read-video.ts`, y sus specs
- Modify: `nominate.ts`

**Interfaces:**
- Produces: `<app-clip-player [title] [youtubeId] [load]>`, con `load: () => Promise<string>` para el archivo; así `shared` no depende de `data`. `readVideo(file: File, rules: NominationRules): Promise<VideoFile>`, que falla con `AppError` `clip_format`, `clip_too_big` o `clip_too_long`.

- [ ] **Step 1: Pruebas que fallan**
  - "loads nothing until play": no se pide ningún enlace ni `iframe` antes de tocar.
  - "plays YouTube without cookies": `src` empieza por `https://www.youtube-nocookie.com/embed/`; un id que no cumple `^[\w-]{11}$` no crea `iframe`.
  - "refuses a .mov and says what to do"; "refuses 21 MB before uploading"; "refuses 46 seconds".
  - "shows how much is uploaded and blocks a second submit".
  - "keeps the title and the choice when the upload fails".
  - "warns before sending that admins see who sent it"; "after sending, says that an admin has to look at it".
  - "says that my clip was rejected and asks for another".
- [ ] **Step 2: Ejecutar.** `npm run web:test` → fallan
- [ ] **Step 3: Implementar.** Duración con `<video preload="metadata">` y `URL.createObjectURL`, que se libera siempre. Un solo reproductor activo a la vez.
- [ ] **Step 4: Ejecutar y mirar** a 360 y 1280 px. **Commit:** `feat: choose, watch and send clips`

### Task 8: Admin: clips y cierre

**Files:**
- Create: `features/admin/review-clips.ts`, `close-nominations.ts`, y sus specs
- Modify: `admin.ts`, `app.routes.ts` (`admin/clips`), `stage.ts`

**Interfaces:**
- Consumes: `ClipAdmin`, `NominationCloser`, `ClipReader.url`, `ClipPlayer`, `DateField`, `ConfirmButton`.

- [ ] **Step 1: Pruebas que fallan**
  - "approves a clip, saying who sent it"; "rejects after confirming, and frees its file".
  - "lists which categories lack candidates and lets me drop them".
  - "does not move on with clips to review", con enlace a `/admin/clips`.
  - "moves on to voting with a date, after confirming".
- [ ] **Step 2: Ejecutar** → fallan. **Step 3: Implementar.** **Step 4: Ejecutar y mirar** a 360 y 1280 px
- [ ] **Step 5: Commit:** `feat: review clips and close nominations`

### Task 9: Portada

**Files:**
- Modify: `core/stages.ts`, `features/home/home.ts`, `home.html`, `home.spec.ts`

**Interfaces:**
- Consumes: `ProgressReader`. Produces: `action` de `nominations`: `{ path: '/nominar', open: 'Nominar', closed: 'Ver mis nominados' }`.

- [ ] **Step 1: Pruebas que fallan:** "says how many are left" ("Llevas 9 de 15"); "says when everything is done"; "no progress in stages without steps"; "a failed progress does not hide the page".
- [ ] **Step 2: Ejecutar** → fallan. **Step 3: Implementar.** Solo en la etapa real, no al mirar otras.
- [ ] **Step 4: Ejecutar y mirar** a 360 y 1280 px. **Commit:** `feat: show progress on the home page`

### Task 10: Recorrido completo y publicación

**Files:**
- Create: `e2e/nominations-stage.spec.ts`, `supabase/nominations.sql`
- Modify: `e2e/database.ts`, `package.json` (`db:nominations`), `docs/publicar.md`, `CLAUDE.md`

- [ ] **Step 1: Recorridos.** Un miembro nomina a una persona, añade a otra y manda un clip pequeño generado para la prueba; el admin lo aprueba; otro miembro lo nomina; el admin cierra y la portada dice Votación.
- [ ] **Step 2: Secreto.** Guardar **todas** las respuestas de red durante el recorrido. Las del miembro sobre clips no contienen el nombre ni los identificadores del autor. Las del admin no contienen nominaciones ajenas ni recuentos.
- [ ] **Step 3: Ejecutar todo:** `db:test`, `web:test`, `web:build`, `e2e` → PASS. **Commit:** `test: the whole nominations stage`
- [ ] **Step 4: Revisión independiente** de la rama y arreglos.
- [ ] **Step 5: Publicar, con permiso del usuario:** migraciones, `main`, y prueba con un clip real desde un móvil.

**Hasta que exista el plan 3 no se debe cerrar esta etapa en la web real:** la votación aún no tiene pantalla.
