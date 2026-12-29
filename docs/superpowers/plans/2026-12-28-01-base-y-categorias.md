# Base y categorías: plan de implementación (1 de 4)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Una web publicada donde los invitados entran con Discord, sugieren y apoyan categorías, y un admin cierra la etapa con las 15 definitivas.

**Architecture:** Angular sin servidor propio habla con Supabase. Las lecturas pasan por RLS y las escrituras solo por funciones SQL `security definer` que comprueban quién llama, la etapa y la fecha. La web traduce los códigos de error de esas funciones a textos con el tono del grupo.

**Tech Stack:** Angular 22, Tailwind 4, Vitest, supabase-js 2, Supabase CLI 3 (Postgres, pgTAP; requiere Docker), Playwright, Vercel.

**Spec:** `docs/superpowers/specs/2026-12-28-milky-awards-design.md`

## Los cuatro planes

| Plan | Entrega | Pasos del diseño |
|---|---|---|
| **1. Este** | La etapa 1 funcionando en internet | 1 y 2 |
| 2. Nominados y clips | La etapa 2 | 3 |
| 3. Votación | La etapa 3 | 4 |
| 4. Gala y palmarés | La etapa 4, empezando por bocetos | 5 y 6 |

Cada plan se escribe al llegar a él, con lo aprendido en el anterior.

## Global Constraints

- Quedan **15** categorías: las obligatorias y las opcionales con más apoyos.
- Etapas: `categories → nominations → voting → gala → finished`. Nunca se retrocede. Solo hay una edición sin terminar.
- Pasada la fecha de cierre, la base de datos rechaza cambios. La etapa la cambia un admin, no el reloj.
- Ninguna tabla admite escritura directa de `anon` ni `authenticated`. RLS activo en todas.
- `anon` no puede leer tablas ni ejecutar funciones.
- Toda función `security definer` lleva `set search_path = ''` y nombres con esquema.
- La identidad de Discord se lee de `auth.identities`, nunca de `raw_user_meta_data`.
- Las funciones fallan con `raise exception '<código>'`; la web lo recibe en `error.message`.
- Ningún secreto en `web/` ni en git. En `web/` solo van la URL y la clave publicable.
- Textos en español dominicano, claros sobre qué pasó. Código, tablas y commits en inglés.
- **DRY y SOLID como se definen en `CLAUDE.md`.** Solo `web/src/app/data/supabase/` importa supabase-js; el resto depende de las clases abstractas de `data/`, conectadas en `app.config.ts`.
- Supabase local en los puertos 5532x. No detener contenedores de otros proyectos.
- Diseño para móvil primero, desde 360 px.
- Usar `angular-developer` en todo el código Angular y `frontend-design` en cada pantalla.

## Review Focus

1. Un admin escribe el usuario de Discord como `@Fulano ` → debe reconocer a `fulano` al entrar (Task 2).
2. Se sugiere "Mejor  Jugada" cuando ya existe "mejor jugáda" → se rechaza por repetida (Task 4).
3. Doble toque en "Ete tiene que ir", o dos pestañas → cuenta un solo apoyo (Task 4).
4. El plazo vence con la página abierta → el apoyo se deshace y se explica por qué (Tasks 4 y 7).
5. Se desactiva a alguien con la sesión abierta → pierde el acceso al momento; el último admin no puede quitarse a sí mismo (Tasks 2 y 6).

## Archivos

```
.gitignore                     excluye Back-end/, Front-end/, .env, node_modules
package.json                   CLI de Supabase, Playwright y comandos del proyecto
supabase/
  config.jsonc                  Discord, URLs de retorno
  seed.sql                     datos SOLO locales
  migrations/                  una por tarea: members, editions, categories, closing
  tests/                       un archivo pgTAP por migración
web/src/app/
  data/
    models.ts                  tipos derivados de los generados
    app-error.ts               AppError(code)
    auth-gateway.ts            entrar, salir y saber quién hay
    members.ts                 MembershipClaimer, MemberAdmin
    editions.ts                EditionReader, StageAdmin
    categories.ts              CategoryReader, CategorySupporter, CategoryAdmin
    supabase/                  una implementación por archivo, cliente y tipos generados
    fakes/                     las mismas interfaces, en memoria
  core/
    session.ts                 quién ha entrado
    guards.ts                  memberGuard, adminGuard
    edition-store.ts           edición y etapa actuales
    error-messages.ts          código → texto
  features/
    sign-in/                   entrar y "sin invitación"
    home/                      portada
    categories/                apoyar y sugerir
    admin/                     invitados, categorías y etapa
  shared/                      piezas visuales comunes
e2e/                           Playwright
.github/workflows/ci.yml       pruebas en cada push
```

---

### Task 1: Proyecto en marcha

**Files:**
- Create: `.gitignore`, `package.json`, `supabase/config.jsonc`, `web/**`, `web/src/app/data/supabase/client.ts`, `supabase/.env.example`, `.github/workflows/ci.yml`
- Modify: `CLAUDE.md` (comandos)
- Test: `web/src/app/app.spec.ts`

**Interfaces:**
- Produces: `SUPABASE: InjectionToken<SupabaseClient<Database>>` en `data/supabase/client.ts`; `environment = { supabaseUrl: string, supabaseKey: string }`; comandos `npm run db:start | db:reset | db:test | db:types | web | web:test | web:build | e2e`.

- [ ] **Step 1:** El usuario ya inició el repositorio en la raíz, con `.gitignore` y `.gitattributes`. Usarlo. Comprobar que excluye `Back-end/`, `Front-end/`, `node_modules/`, `.env` y `.env.*` (salvo `.env.example`).
- [ ] **Step 2:** Comprobar que no se cuela nada antiguo ni secreto.

Run: `git add -A && git status --short`
Expected: solo `.claude/`, `.gitattributes`, `.gitignore`, `CLAUDE.md`, `docs/`, `skills-lock.json`.

- [ ] **Step 3:** Commit `docs: add design, plan and project skills`. Remoto: `milky-awards-full`. Push a `main`.
- [ ] **Step 4:** Crear la web y la configuración local.

```bash
npx @angular/cli@22 new milky-awards --directory web --style tailwind --routing --ssr=false --test-runner vitest --skip-git --ai-config none --defaults
npm init -y && npm i -D supabase@3 @playwright/test
npx supabase init
npm --prefix web i @supabase/supabase-js
```

- [ ] **Step 5:** En `config.jsonc`: `project_id = "milky-awards"`, todos los puertos 5432x pasan a 5532x, `site_url = "http://localhost:4200"`, retorno permitido `http://localhost:4200/**`, y `[auth.external.discord]` con `enabled = true`, `client_id = "env(DISCORD_CLIENT_ID)"`, `secret = "env(DISCORD_CLIENT_SECRET)"`. El email queda activo solo en local, para las pruebas.
- [ ] **Step 6:** Generar los `environments` de Angular con la URL y la clave publicable locales, crear `SUPABASE` con `createClient` (`flowType: 'pkce'`) y añadir los comandos. `.env.example` con `DISCORD_CLIENT_ID=` y `DISCORD_CLIENT_SECRET=` vacíos.
- [ ] **Step 7:** Cambiar `app.spec.ts` para que compruebe que se crea la app y se muestra `<router-outlet>`.

Run: `npm run db:start && npm run web:test && npm run web:build`
Expected: Supabase local arriba, prueba en verde y compilación sin errores.

- [ ] **Step 8:** `ci.yml`, en cada push y pull request, con dos trabajos en paralelo: `web` (`npm ci`, `web:test`, `web:build`) y `database` (`db:start`, `db:test`). Permisos `contents: read` y sin secretos.
- [ ] **Step 9:** Apuntar los comandos en `CLAUDE.md`. Commit `chore: scaffold web app and local supabase`, push, y comprobar con `gh run watch` que los dos trabajos pasan. `db:test` sin archivos de prueba debe contar como correcto; si no, añadir una prueba que compruebe que la extensión pgTAP carga.

---

### Task 2: Invitados y permisos

**Files:**
- Create: `supabase/migrations/<ts>_members.sql`, `supabase/seed.sql`
- Test: `supabase/tests/members_test.sql`

**Interfaces:**
- Produces, tabla `members`: `id uuid`, `display_name text`, `discord_username text unique`, `discord_id text unique null`, `user_id uuid unique null → auth.users`, `avatar_url text null`, `is_admin bool`, `active bool`, `created_at`.
- Produces, internas: `private.normalize_username(text) → text`, `private.current_member_id() → uuid` (null si no es miembro activo), `private.is_admin() → bool`, `private.require_member() → uuid` (error `not_a_member`), `private.require_admin() → uuid` (error `not_admin`).
- Produces, públicas: `claim_membership() → members`, `admin_list_members() → setof members`, `admin_save_member(p_id uuid, p_display_name text, p_discord_username text, p_is_admin bool) → uuid` (`p_id` null crea), `admin_set_member_active(p_id uuid, p_active bool) → void`.
- Errores: `not_invited`, `username_taken`, `last_admin`, `invalid_name`.

- [ ] **Step 1: Escribir las pruebas.** Usuarios de prueba insertados en `auth.users` y `auth.identities` con `provider = 'discord'`, `provider_id` e `identity_data = {"name":"fulano#0","picture":"https://x/a.png"}`. Para cambiar de usuario: `set local role authenticated; set local request.jwt.claim.sub = '<uuid>';`.

```sql
-- un invitado guardado como '@Fulano ' entra con la cuenta 'fulano'
select is((select discord_id from claim_membership()), '1001', 'claim binds the discord id');
select is((select avatar_url from claim_membership()), 'https://x/a.png', 'claim refreshes the avatar');
-- tras cambiar identity_data.name a 'otro#0'
select is((select display_name from claim_membership()), 'Fulano', 'a renamed account keeps its membership');
-- otra cuenta que ahora usa el nombre 'fulano'
select throws_ok('select claim_membership()', 'P0001', 'not_invited', 'a bound invite cannot be taken over');
-- raw_user_meta_data dice 'fulano', la identidad dice 'intruso'
select throws_ok('select claim_membership()', 'P0001', 'not_invited', 'profile metadata is not trusted');
-- usuario de email, sin identidad de discord
select throws_ok('select claim_membership()', 'P0001', 'not_invited', 'email users get nothing');
-- miembro normal
select throws_ok('select discord_username from members', '42501', null, 'usernames are hidden from members');
select throws_ok('select * from admin_list_members()', 'P0001', 'not_admin', 'members cannot list invites');
select throws_ok($$update members set is_admin = true$$, '42501', null, 'no direct writes');
-- miembro desactivado, con la misma sesión
select is_empty('select id from members', 'deactivated members lose access at once');
-- único admin
select throws_ok($$select admin_set_member_active('<admin>', false)$$, 'P0001', 'last_admin', 'cannot remove last admin');
-- anon
select throws_ok('select id from members', '42501', null, 'anon reads nothing');
select throws_ok('select claim_membership()', '42501', null, 'anon runs nothing');
```

Añadir también `last_admin` al quitar `is_admin` con `admin_save_member`, y `username_taken` con `'@FULANO'`.

- [ ] **Step 2:** Run: `npm run db:test`. Expected: FAIL, no existe `claim_membership`.
- [ ] **Step 3:** Escribir la migración. Al principio, revocar los privilegios por defecto para todo lo que se cree después:

```sql
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on functions from anon, authenticated;
alter default privileges for role postgres revoke execute on functions from public;
```

`normalize_username` quita espacios y `@` inicial y pasa a minúsculas. `claim_membership` busca primero por `discord_id = provider_id`; si no hay, un invitado activo sin `discord_id` cuyo usuario sea `split_part(identity_data->>'name', '#', 1)`. Cada vez actualiza la foto y el usuario de Discord, salvo que ese usuario ya figure en otro invitado; el nombre visible solo lo cambia un admin. `authenticated` recibe `select` solo en `id, display_name, avatar_url, is_admin, active`; la política exige `private.current_member_id() is not null`. Dar `usage` en `private` y `execute` solo donde haga falta. Si al probar como `authenticated` fallan las funciones de pgTAP por falta de permiso, concederlo dentro de la transacción de la prueba, nunca en la migración.

- [ ] **Step 4:** Run: `npm run db:reset && npm run db:test`. Expected: PASS.
- [ ] **Step 5:** `seed.sql`: un admin (`admin@local.test`), un miembro (`miembro@local.test`) y una persona sin invitación (`intruso@local.test`), con contraseña local e identidad de Discord. Commit `feat(db): add invite-only membership`.

---

### Task 3: Ediciones y etapas

**Files:**
- Create: `supabase/migrations/<ts>_editions.sql`
- Test: `supabase/tests/editions_test.sql`

**Interfaces:**
- Consumes: `private.require_admin()`, `private.current_member_id()`.
- Produces: enum `edition_stage`; tabla `editions` (`id`, `year int unique`, `stage`, `categories_close_at`, `nominations_close_at`, `voting_close_at`: `timestamptz null`); `admin_create_edition(p_year int, p_closes_at timestamptz) → uuid`; `admin_set_deadline(p_closes_at timestamptz) → void`, que cambia el cierre de la etapa actual; `private.require_open_stage(p_stage edition_stage) → uuid`, que devuelve la edición y la bloquea con `for share`.
- Errores: `edition_in_progress`, `no_edition`, `wrong_stage`, `stage_closed`, `deadline_in_past`.

- [ ] **Step 1: Escribir las pruebas.**

```sql
select throws_ok($$select admin_create_edition(2027, now() + interval '5 days')$$, 'P0001', 'edition_in_progress', 'one active edition');
select throws_ok($$select admin_set_deadline(now() - interval '1 minute')$$, 'P0001', 'deadline_in_past', 'deadline must be ahead');
select throws_ok($$select private.require_open_stage('voting')$$, 'P0001', 'wrong_stage', 'other stages are shut');
-- categories_close_at = now()
select throws_ok($$select private.require_open_stage('categories')$$, 'P0001', 'stage_closed', 'closes exactly on time');
```

Añadir: un miembro lee la edición, `anon` no, un miembro recibe `not_admin` al crear, y alargar el plazo vuelve a abrir la etapa.

- [ ] **Step 2:** Run: `npm run db:test`. Expected: FAIL, no existe `admin_create_edition`.
- [ ] **Step 3:** Escribir la migración. La edición única se garantiza con un índice único parcial sobre `((true)) where stage <> 'finished'`. Para adelantar el cierre a este momento, `admin_set_deadline(null)` pone `now()`.
- [ ] **Step 4:** Run: `npm run db:reset && npm run db:test`. Expected: PASS. Añadir al `seed.sql` la edición 2026 con cierre a 7 días.
- [ ] **Step 5:** Commit `feat(db): add editions and stage deadlines`.

---

### Task 4: Sugerir, revisar y apoyar

**Files:**
- Create: `supabase/migrations/<ts>_categories.sql`
- Test: `supabase/tests/categories_test.sql`

**Interfaces:**
- Consumes: `private.require_member()`, `private.require_admin()`, `private.require_open_stage('categories')`.
- Produces, tablas: `categories` (`id`, `edition_id`, `title`, `title_key`, `description null`, `kind category_kind null` = `person|moment`, `origin category_origin` = `required|optional`, `status category_status` = `suggested|approved|rejected|selected|discarded`, `suggested_by → members`, `position int null`, `created_at`; única `(edition_id, title_key)`) y `category_supports` (clave `(category_id, member_id)`).
- Produces, funciones: `list_categories() → table(id, title, description, kind, origin, status, supports int, supported_by_me bool, suggested_by_me bool)`, `suggest_category(p_title text, p_description text) → uuid`, `set_category_support(p_category uuid, p_supported bool) → int` (total de apoyos), `admin_create_required(p_title text, p_description text, p_kind category_kind) → uuid`, `admin_review_category(p_category uuid, p_approve bool, p_title text, p_kind category_kind) → void`, `admin_delete_category(p_category uuid) → void`.
- Errores: `duplicate_title`, `invalid_title`, `kind_required`, `not_supportable`, `too_many_required`.

- [ ] **Step 1: Escribir las pruebas.**

```sql
select throws_ok($$select suggest_category('  MEJOR   jugada ', null)$$, 'P0001', 'duplicate_title', 'ignores case, accents and spacing'); -- existe 'Mejor jugáda'
select throws_ok($$select suggest_category('   ', null)$$, 'P0001', 'invalid_title', 'blank title');
select is(set_category_support('<c1>', true), 1, 'first support');
select is(set_category_support('<c1>', true), 1, 'repeating it does not add');
select is(set_category_support('<c1>', false), 0, 'support can be withdrawn');
select throws_ok($$select set_category_support('<suggested>', true)$$, 'P0001', 'not_supportable', 'only approved optional ones');
select throws_ok($$select admin_review_category('<c2>', true, 'Título', null)$$, 'P0001', 'kind_required', 'approval sets the kind');
select throws_ok($$select admin_review_category('<c2>', true, 'Título', 'person')$$, 'P0001', 'not_admin', 'members cannot approve'); -- como miembro
-- con el plazo vencido
select throws_ok($$select set_category_support('<c1>', true)$$, 'P0001', 'stage_closed', 'no support after closing');
select throws_ok($$select suggest_category('Otra', null)$$, 'P0001', 'stage_closed', 'no suggestions after closing');
```

Añadir: `list_categories` enseña al miembro las aprobadas y sus propias sugerencias, no las ajenas; al admin, todas; nadie lee de quién es cada apoyo en `category_supports`, solo los suyos; la obligatoria número 16 da `too_many_required`; no hay escritura directa.

- [ ] **Step 2:** Run: `npm run db:test`. Expected: FAIL, no existe `suggest_category`.
- [ ] **Step 3:** Escribir la migración. `private.title_key(text)` recorta, junta espacios, pasa a minúsculas y quita tildes con `translate`, conservando la `ñ`. Título de 3 a 80 caracteres y descripción de hasta 300. Los admins pueden revisar, crear y borrar aunque el plazo haya vencido, mientras la etapa siga siendo `categories`.
- [ ] **Step 4:** Run: `npm run db:reset && npm run db:test`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(db): add category suggestions and support`.

---

### Task 5: Cerrar con 15

**Files:**
- Create: `supabase/migrations/<ts>_close_categories.sql`
- Test: `supabase/tests/close_categories_test.sql`

**Interfaces:**
- Produces: `admin_preview_cut() → table(category_id uuid, title text, supports int, outcome text)`, con `outcome` = `in | tied | out`; `admin_close_categories(p_tiebreak uuid[], p_nominations_close_at timestamptz) → void`.
- Errores: `stage_still_open`, `pending_suggestions`, `tiebreak_required`, `invalid_tiebreak`.

- [ ] **Step 1: Escribir las pruebas.** Datos: 6 obligatorias y 11 opcionales aprobadas, así que quedan 9 huecos. Ocho opcionales con 3 apoyos, dos con 2 y una con 1.

```sql
select results_eq(
  'select outcome, count(*)::int from admin_preview_cut() group by 1 order by 1',
  $$values ('in', 14), ('out', 1), ('tied', 2)$$, 'two compete for the last slot');
select throws_ok($$select admin_close_categories('{}', now() + interval '5 days')$$, 'P0001', 'tiebreak_required', 'tie needs a choice');
select throws_ok($$select admin_close_categories(array['<out>']::uuid[], now() + interval '5 days')$$, 'P0001', 'invalid_tiebreak', 'choice must be tied');
select lives_ok($$select admin_close_categories(array['<tied1>']::uuid[], now() + interval '5 days')$$, 'closes');
select is((select count(*)::int from categories where status = 'selected'), 15, 'exactly 15');
select is((select stage::text from editions), 'nominations', 'moves on');
select throws_ok($$select admin_close_categories('{}', now() + interval '5 days')$$, 'P0001', 'wrong_stage', 'cannot close twice');
```

Añadir: antes del plazo da `stage_still_open`; con sugerencias sin revisar, `pending_suggestions`; con menos de 15 pasan todas y no hay empate; un miembro recibe `not_admin`.

- [ ] **Step 2:** Run: `npm run db:test`. Expected: FAIL, no existe `admin_preview_cut`.
- [ ] **Step 3:** Escribir la migración. Regla del corte: sea `h = 15 − obligatorias` y `s` los apoyos de la opcional número `h`. Con más de `s`, entra; con menos, sale; con exactamente `s`, entra si todas las que tienen `s` caben y, si no, están empatadas. Si `h = 0`, salen todas las opcionales; si hay `h` o menos, entran todas. `admin_close_categories` bloquea la edición con `for update`, marca `selected` o `discarded` y asigna `position` de 1 a n: primero obligatorias, luego por apoyos.
- [ ] **Step 4:** Run: `npm run db:reset && npm run db:test`. Expected: PASS.
- [ ] **Step 5:** Run: `npm run db:types`. Expected: `database.types.ts` incluye `admin_close_categories`. Commit `feat(db): close the category stage with 15`.

---

### Task 6: Entrar y portada

**Files:**
- Create: `web/src/app/data/{models,app-error,auth-gateway,members,editions}.ts` con su `supabase/` y `fakes/`, `web/src/app/core/{session,guards,error-messages,edition-store}.ts`, `web/src/app/features/sign-in/**`, `web/src/app/features/home/**`, `web/src/app/shared/**`
- Modify: `web/src/app/app.routes.ts`, `web/src/app/app.config.ts`, `web/src/styles.css`
- Test: `session.spec.ts`, `error-messages.spec.ts`, `home.spec.ts` junto a cada archivo

**Interfaces:**
- Consumes: `SUPABASE`, `claim_membership()`, tabla `editions`.
- Produces, en `data/`: `class AppError extends Error { code: string }`; clases abstractas `AuthGateway` (`isSignedIn(): Promise<boolean>`, `onSignOut(fn: () => void): void`, `signInWithDiscord(): Promise<void>`, `signOut(): Promise<void>`), `MembershipClaimer` (`claim(): Promise<Member>`) y `EditionReader` (`current(): Promise<Edition | null>`). Todas fallan con `AppError`; un fallo de red es `AppError('network')`.
- Produces: `provideSupabaseData(): EnvironmentProviders`, usado solo en `app.config.ts`, y `provideFakeData(overrides?): Provider[]` para las pruebas.
- Produces, en `core/`: `Session` con `member: Signal<Member | null>`, `status: Signal<'loading' | 'signed-out' | 'not-invited' | 'member' | 'error'>`, `ready(): Promise<void>`, `signIn(): Promise<void>`, `signOut(): Promise<void>`; `memberGuard`, `adminGuard`; `errorMessage(error: unknown): string`; `EditionStore` con `edition: Signal<Edition | null>` y `reload(): Promise<void>`.
- Rutas: `/entrar`, `/sin-invitacion`, `/`, `/categorias`, `/admin/invitados`, `/admin/categorias`, `/admin/etapa`.

- [ ] **Step 1: Escribir las pruebas**, con `provideFakeData()`.
  - `Session`: sin sesión → `signed-out`; `claim_membership` falla con `not_invited` → `not-invited`; responde → `member`; fallo de red → `error`, **sin cerrar la sesión**.
  - `adminGuard`: un miembro va a `/`; alguien sin sesión, a `/entrar`.
  - `errorMessage`: `stage_closed` → `'Ya eso cerró, mi loco. Se acabó el tiempo de esta etapa.'`; `duplicate_title` → `'Esa vaina ya existe, di otra.'`; un código desconocido → `'Algo salió mal y no se guardó. Prueba otra vez.'`; y ningún código de las Tasks 2 a 5 usa ese texto genérico.
  - `Home`: muestra la etapa y el tiempo que queda; con el plazo vencido, `'Cerrado. Se está contando.'`; sin edición, `'Todavía no hay premios en marcha.'`.
- [ ] **Step 2:** Run: `npm run web:test`. Expected: FAIL, no existen los módulos.
- [ ] **Step 3:** Implementar las interfaces, sus versiones Supabase y falsas, y después `core/`. `signInWithDiscord` usa `signInWithOAuth({ provider: 'discord', options: { redirectTo: location.origin } })`. Las pantallas cargan de forma diferida.
- [ ] **Step 4:** Crear la base visual con `frontend-design`: crema y negro, manchas de vaca en SVG (no los PNG de 2 MB), foco visible, contraste AA y `prefers-reduced-motion`. La portada sigue el boceto del diseño.
- [ ] **Step 5:** Comprobar que las capas se respetan. Run: `grep -rl "supabase-js" web/src/app | grep -v data/supabase`. Expected: sin resultados. Añadirlo a `ci.yml`.
- [ ] **Step 6:** Run: `npm run web:test && npm run web:build`. Expected: PASS. Mirar `/entrar` y `/` a 360 px y 1280 px, y enseñar capturas al usuario.
- [ ] **Step 7:** Commit `feat(web): add discord sign-in and home`.

---

### Task 7: Pantalla de categorías

**Files:**
- Create: `web/src/app/data/categories.ts` con su `supabase/` y `fakes/`, `web/src/app/features/categories/{categories,categories-store,suggest-form}.ts` y sus plantillas
- Test: `categories.spec.ts`, `suggest-form.spec.ts`

**Interfaces:**
- Consumes: `list_categories`, `suggest_category`, `set_category_support`, `errorMessage`, `EditionStore`.
- Produces, en `data/`: `CategoryReader` (`list(): Promise<Category[]>`) y `CategorySupporter` (`suggest(title: string, description: string | null): Promise<void>`, `setSupport(id: string, supported: boolean): Promise<number>`).
- Produces: `CategoriesStore` con `items: Signal<Category[]>`, `load()`, `toggleSupport(id: string)`, `suggest(title: string, description: string | null)`.

- [ ] **Step 1: Escribir las pruebas.**
  - Obligatorias y opcionales en secciones separadas; opcionales ordenadas por apoyos y sin moverse mientras se toca.
  - Botones: `'Ete tiene que ir'` y, si ya la apoyas, `'Mentira ete no va no'`.
  - El apoyo se ve al instante; si falla con `stage_closed`, vuelve al valor anterior y muestra el texto.
  - Un segundo toque mientras se guarda no envía otra petición.
  - El formulario no envía títulos de menos de 3 o más de 80 caracteres, y conserva lo escrito si falla.
  - Mis sugerencias pendientes salen como `'Esperando a que un admin la mire'`.
  - Con la etapa cerrada no hay botones ni formulario.
- [ ] **Step 2:** Run: `npm run web:test`. Expected: FAIL.
- [ ] **Step 3:** Implementar las interfaces, el estado, la lista y el formulario con Signal Forms.
- [ ] **Step 4:** Run: `npm run web:test && npm run web:build`. Expected: PASS. Capturas a 360 px y 1280 px.
- [ ] **Step 5:** Commit `feat(web): add category suggestions and support`.

---

### Task 8: Administración

**Files:**
- Create: `web/src/app/features/admin/{members,review-categories,stage}.ts` y sus plantillas
- Modify: `web/src/app/data/{members,editions,categories}.ts` con sus `supabase/` y `fakes/`
- Test: un `.spec.ts` por pantalla

**Interfaces:**
- Consumes: todas las funciones `admin_*` de las Tasks 2 a 5; `CategoryReader`, `EditionStore`.
- Produces, en `data/`:
  - `MemberAdmin`: `list(): Promise<MemberDetails[]>`, `save(member: MemberInput): Promise<void>`, `setActive(id: string, active: boolean): Promise<void>`.
  - `CategoryAdmin`: `createRequired(title: string, description: string | null, kind: CategoryKind): Promise<void>`, `review(id: string, decision: ReviewDecision): Promise<void>`, `remove(id: string): Promise<void>`.
  - `StageAdmin`: `createEdition(year: number, closesAt: Date): Promise<void>`, `setDeadline(closesAt: Date | null): Promise<void>`, `previewCut(): Promise<CutLine[]>`, `closeCategories(tiebreak: string[], nominationsCloseAt: Date): Promise<void>`.

- [ ] **Step 1: Escribir las pruebas.**
  - Invitados: crear, editar y desactivar; indica quién no ha entrado nunca; `last_admin` y `username_taken` muestran su texto.
  - Revisar: no se puede aprobar sin elegir persona o momento; el título se puede corregir; crear obligatoria.
  - Etapa: crear edición, cambiar plazo y cerrar ahora, con confirmación en la propia página, no con `confirm()`.
  - Corte: muestra las que entran, empatan y salen; el botón final solo se activa con los huecos exactos elegidos y la fecha de la etapa 2 puesta.
- [ ] **Step 2:** Run: `npm run web:test`. Expected: FAIL.
- [ ] **Step 3:** Implementar las tres pantallas. Las fechas se escriben en hora local y se envían en UTC.
- [ ] **Step 4:** Run: `npm run web:test && npm run web:build`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(web): add admin screens`.

---

### Task 9: Prueba completa

**Files:**
- Create: `playwright.config.ts`, `e2e/session.ts`, `e2e/category-stage.spec.ts`

**Interfaces:**
- Consumes: usuarios de `seed.sql`.
- Produces: `signInAs(page: Page, email: string): Promise<void>`, que entra con contraseña contra Supabase local y guarda la sesión en el navegador. No añade nada a la web.

- [ ] **Step 1:** Escribir el recorrido: el miembro sugiere → el admin aprueba como persona → el miembro la apoya y recarga, y sigue apoyada → el admin cierra el plazo → la página abierta del miembro muestra el texto de cierre al tocar → el admin confirma → la portada dice `Nominados`. Además: el intruso acaba en `/sin-invitacion` y el miembro no entra en `/admin/etapa`.
- [ ] **Step 2:** Run: `npm run db:reset && npm run e2e`. Expected: PASS en Chromium, tamaño móvil y escritorio.
- [ ] **Step 3:** Si aparece un fallo, añadir primero la prueba en la tarea dueña del código y luego arreglarlo.
- [ ] **Step 4:** Commit `test: cover the category stage end to end`.

---

### Task 10: Publicar

**Files:**
- Create: `web/vercel.json`, `docs/publicar.md`
- Modify: entorno de producción de Angular, `CLAUDE.md`

Requiere al usuario: aplicación de Discord y proyectos de Supabase y Vercel. **Pedir confirmación antes de crear o cambiar nada en sus cuentas.**

- [ ] **Step 1:** Escribir `docs/publicar.md`: crear la aplicación en Discord, poner el retorno `https://<ref>.supabase.co/auth/v1/callback`, copiar las claves en Supabase, desactivar el acceso por email, fijar la URL del sitio y crear el primer admin con un `insert` en `members`.
- [ ] **Step 2:** `npx supabase link` y `npx supabase db push`. **Sin `seed.sql`.** Revisar los avisos de seguridad de Supabase. Expected: ninguno sin explicar.
- [ ] **Step 3:** `vercel.json` redirige todas las rutas a `index.html` y añade `X-Frame-Options: DENY` y `Referrer-Policy: strict-origin-when-cross-origin`. Raíz del proyecto en Vercel: `web`.
- [ ] **Step 4:** Comprobar en la web publicada: entrar con una cuenta real invitada, que otra sin invitación vea el aviso, que recargar `/categorias` funcione y que el registro por email esté cerrado.
- [ ] **Step 5:** Commit `docs: add deployment guide`.
