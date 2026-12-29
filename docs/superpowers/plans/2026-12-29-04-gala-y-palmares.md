# Gala y palmarés: plan de implementación (4 de 4)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Un admin presenta la gala compartiendo pantalla, la web revela los ganadores uno a uno y, al terminar, quedan en el palmarés.

**Architecture:** Postgres calcula y guarda cada ganador en el momento de revelarlo. En la web, una máquina de pasos (`Show`) recorre la noche y no sabe de animaciones; cada escena es una pieza registrada que construye líneas de tiempo de GSAP. El ensayo es otra implementación de los mismos datos.

**Tech Stack:** el de los planes 1 a 3 y GSAP 3.15 (con SplitText). Sonido con Web Audio, sin librerías.

**Spec:** `docs/superpowers/specs/2026-12-28-milky-awards-design.md`

**Bocetos aprobados:** `.superpowers/bocetos-gala/`, fuera del repo. El aprobado es el 5: `a.js` (vasos), `d.js` (nevera, con y sin inundación), `sound.js`. Sirven de referencia visual y de tiempos; el código se escribe de nuevo, con tipos y pruebas.

## Global Constraints

- Valen las de los planes 1 a 3 y `CLAUDE.md`.
- **Secreto:** antes de revelar un premio, ninguna respuesta de la red dice quién ganó, cuántos votos hay ni si hay empate o está desierto. Hasta que la gala termina, solo los admins leen los ganadores ya revelados.
- `reveal_winner` es la única que cuenta votos. Repetirla devuelve lo mismo, aunque los datos hayan cambiado.
- Teclas: flecha derecha o espacio avanza, flecha izquierda vuelve, `M` silencia, `F` pantalla completa. Una pulsación durante una animación la completa y no salta al paso siguiente.
- El escenario mide 1920 × 1080 y se escala entero. Ningún texto baja de 56 px en esa medida.
- El orden de las escenas: la última es `finale`; las demás, impares `glasses` y pares `fridge`.
- Los videos de YouTube van sin nada encima. Mientras suena un clip o un video, la música calla.
- Los enlaces de YouTube del grupo no van al repo, tampoco a los planes ni a las pruebas.

## Review Focus

1. El presentador recarga en el redoble o con el ganador en pantalla → vuelve al mismo paso, y el ganador es el mismo (Tasks 1, 4 y 8).
2. Se cae la conexión al revelar → sigue el redoble, se avisa sin tapar la escena y otra pulsación reintenta (Task 4).
3. Doble pulsación o tecla mantenida → no se salta un premio ni revela dos veces (Task 4).
4. Más de 4 finalistas por empate, un nombre de 40 letras o un empate de 3 o más ganadores → todo cabe y se lee (Task 5).
5. Un clip borrado, un YouTube que no deja verse o que tarda → sale su título y se puede seguir (Task 6).

## Task 1: la gala, en la base de datos

**Files:** `supabase/migrations/20261229001500_gala.sql`, `supabase/tests/gala_test.sql`

**Produces:**
- `gala_state (edition_id pk, award integer, step integer, started_at)`. `award`: 0 es la apertura, de 1 a n los premios y n + 1 el cierre.
- `categories.revealed_at` y `winners (category_id, finalist_id)`, con la misma clave compuesta hacia `finalists` que usa `votes`.
- `gala_videos (stage edition_stage pk, youtube_id)`. Se llena a mano.
- `admin_gala()` → `category_id, title, description, kind, revealed_at, winner_ids uuid[]`, por `position`.
- `admin_gala_state()` → `award, step, started_at`; vacía si no ha empezado.
- `admin_gala_videos()` → `stage, youtube_id`.
- `admin_order_awards(p_categories uuid[])`: exactamente las categorías de la gala, sin repetir (`awards_mismatch`), y solo antes de empezar (`gala_started`).
- `admin_start_gala()`: repetirla no cambia nada.
- `admin_save_gala_step(p_award integer, p_step integer)`: volver atrás siempre se puede; avanzar, de premio en premio y con el actual revelado (`award_not_revealed`). Sin empezar: `gala_not_started`.
- `reveal_winner(p_category uuid) returns uuid[]`: los más votados; vacía si nadie votó. Si no es el premio actual y no estaba revelado, `not_this_award`.
- `admin_finish_gala()`: todos revelados (`award_not_revealed`); etapa `finished`.

- [ ] Pruebas que fallan: ganador, empate de 2 y de 3, desierta, repetir la revelación tras cambiar un voto, revelar otro premio, avanzar sin revelar, volver atrás, ordenar antes y después de empezar, no admin en cada función, tablas sin lectura, otra etapa
- [ ] Migración, pruebas en verde, commit

## Task 2: el palmarés, en la base de datos

**Files:** `supabase/migrations/20261229001600_winners.sql`, `supabase/tests/winners_test.sql`

**Produces:** `list_winners()` → `year, category_id, title, kind, name, avatar_url, path, youtube_id`, solo de ediciones `finished`; una desierta sale una vez, con `name` nulo. Año más reciente primero.

- [ ] Pruebas que fallan: un miembro no recibe nada durante la gala, aunque haya premios revelados; al terminar, todo; dos ediciones; el clip ganador de una edición pasada se puede seguir viendo
- [ ] Migración, `db:types`, pruebas en verde, commit

## Task 3: los datos en la web y el ensayo

**Files:** `web/src/app/data/gala.ts`, `data/supabase/supabase-gala.ts`, `data/fakes/fake-gala.ts`, `data/rehearsal/rehearsal-gala.ts`, `core/error-messages.ts`

**Produces:**
```ts
interface Award { id: string; title: string; description: string | null; kind: CategoryKind; finalists: Finalist[]; revealedAt: string | null }
interface GalaPosition { award: number; step: number }
abstract class GalaProgram { abstract awards(): Promise<Award[]>; abstract videos(): Promise<GalaVideo[]>; abstract position(): Promise<GalaPosition | null> }
abstract class GalaPresenter { abstract reveal(award: string): Promise<Finalist[]>; abstract save(position: GalaPosition): Promise<void> }
abstract class GalaAdmin { abstract order(awards: string[]): Promise<void>; abstract start(): Promise<void>; abstract finish(): Promise<void> }
abstract class WinnersReader { abstract list(): Promise<WinnersOfYear[]> }
```
- `RehearsalGala` implementa `GalaProgram` y `GalaPresenter` con 5 premios inventados: uno normal, uno de clips, un empate, uno desierto y el último. No recibe `SupabaseClient`. Guarda la posición en la memoria de la pestaña.

- [ ] Una misma tanda de pruebas de comportamiento para el fake y el ensayo; una prueba de que el ensayo no llama a la red
- [ ] Implementaciones, pruebas en verde, commit

## Task 4: el motor de la gala

**Files:** `web/src/app/features/gala/show.ts`, `running-order.ts`, `scenes/scene.ts`, `gala.ts` (página), `sound/sound.ts`, `sound/instruments.ts`; `app.routes.ts` (`/gala` y `/gala/ensayo`, fuera de `Shell`, con `adminGuard`); dependencia `gsap`

**Produces:**
```ts
type SceneId = 'opening' | 'glasses' | 'fridge' | 'finale' | 'video' | 'closing';
function runningOrder(awards: Award[], videos: GalaVideo[]): Act[];
interface Scene { steps: number; play(step: number): Animation; settle(step: number): void; reveal?(winners: Finalist[]): Animation; destroy(): void }
interface Animation { finish(): void; readonly done: Promise<void> }
```
- `runningOrder`: apertura con el video de Gala, premios por turnos, los otros tres videos tras los premios `round(n·k/4)` y el cierre.
- `Show`: `next()`, `back()`, `resume(position)`, y las señales `act`, `step`, `waiting` y `error`. Guarda la posición en cada paso; si guardar falla, sigue y reintenta en el siguiente.
- El ganador se pide al salir del redoble, y la escena construye la revelación con la respuesta.
- `Sound`: `play(name)`, `mix(levels)`, `mute()`. Tras recargar, el navegador exige una pulsación para sonar: la página muestra "Toca para seguir con la gala".
- Con "reducir movimiento", cada paso aparece ya terminado.

- [ ] Pruebas que fallan, con escenas de mentira: orden de la noche con 1, 2, 5 y 15 premios; pulsación durante la animación; tecla mantenida; atrás entre premios; recargar en cada tipo de paso; error al revelar y reintento; dos pulsaciones mientras se espera la respuesta revelan una vez
- [ ] Motor, página y sonido, pruebas en verde, commit

## Task 5: las escenas

**Files:** `features/gala/scenes/{opening,glasses,fridge,finale,closing}.ts`, `scenes/{fit-text,rows,carton,flood}.ts`, `scenes/registry.ts`

- `rows(n)`: hasta 5 finalistas en una fila; de 6 en adelante, dos filas.
- `finale` reutiliza `fridge` y `flood`; `glasses` reutiliza `flood` y `shared/liquid.ts`.
- Cierre: todos los ganadores a la vez, con el fondo de leche.

- [ ] Pruebas que fallan: `rows` y el texto que cabe; cada escena registrada dice sus pasos y enseña los nombres de los nominados y de los ganadores
- [ ] Escenas, y capturas a 1920 × 1080 con 2, 4 y 7 finalistas, nombre de 40 letras, empate de 2 y de 4, y desierta. Medir la fluidez en la revelación
- [ ] Commit

## Task 6: clips y videos del grupo

**Files:** `features/gala/scenes/{clip,video}.ts`, `features/gala/preload.ts`

- En una categoría de momento, cada nominado son dos pasos: su clip en grande y su sitio en la escena. Una pulsación corta el clip.
- `preload` pide los archivos de la categoría siguiente mientras se presenta la actual.
- Un clip que falla, o que no empieza en 8 segundos, enseña su título y "Este no quiso salir".

- [ ] Pruebas que fallan, luego código, en verde, commit

## Task 7: preparar, presentar y terminar

**Files:** `features/admin/gala-desk.ts`, `features/admin/stage.ts`, `features/admin/close-voting.ts` (quita el aviso)

- **Orden:** subir y bajar premios con botones; dice cuál va de último y por qué importa.
- **Comprobar:** sonido (suena una fanfarria), conexión y cada clip, con los que fallan por su nombre.
- **Ensayar:** abre `/gala/ensayo`. Se ve siempre, también antes de llegar a la etapa.
- **Empezar:** con confirmación. Después, "Seguir con la gala" y la hora de cada premio revelado.
- **Terminar:** con confirmación, cuando están todos revelados.

- [ ] Pruebas que fallan, luego pantalla, en verde, mirar a 360 y 1280 px, commit

## Task 8: palmarés, recorrido completo y textos

**Files:** `features/winners/winners.ts` (`/palmares`), `features/home/`, `supabase/gala.sql`, `e2e/gala.spec.ts`, `docs/publicar.md`, `CLAUDE.md`, diseño

- Con una edición terminada, la portada enseña el palmarés de ese año. Durante la gala dice que la fiesta es en Discord.
- `gala.sql` y `npm run db:gala` pasan los datos locales a la gala, con un empate y una desierta.

- [ ] Playwright: ordenar, empezar, presentar todos los premios, recargar en el redoble y con un ganador en pantalla, cortar la conexión al revelar, terminar y ver el palmarés como miembro. En ninguna respuesta aparece un ganador antes de tiempo
- [ ] Playwright: el ensayo entero sin una sola petición a la base de datos
- [ ] Todas las pruebas, revisión de la rama completa, commit
- [ ] Con el usuario: un ensayo real por Discord, con sonido
