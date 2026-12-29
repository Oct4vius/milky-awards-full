# Milky Awards

Los premios de un grupo de amigos, de principio a fin: el grupo decide qué se premia, nomina, vota, y todo termina en una gala en vivo por Discord. La web es el escenario.

![Cuatro vasos de leche con los finalistas. La leche sube y baja hasta que se le bota al ganador y llena la pantalla con su nombre](docs/imagenes/gala.gif)

**In English:** a private awards site for a group of friends. They suggest categories, nominate, vote, and then watch the winners revealed live on a shared screen. Built with Angular, Supabase (Postgres) and GSAP. The interesting part: results stay secret until the reveal, even for admins, because every rule lives in the database and not in the browser.

## Cómo funciona

![Portada con un vaso de leche que se llena según avanzan las etapas](docs/imagenes/portada.webp)

| Etapa | Qué pasa |
|---|---|
| **Categorías** | Cualquiera sugiere, un admin aprueba y el grupo apoya. Quedan 15 |
| **Nominados** | Cada persona nomina hasta 4 amigos o clips por categoría. Pasan los 4 con más nominaciones |
| **Votación** | Un voto por persona y categoría |
| **Gala** | Alguien comparte pantalla en Discord y avanza con el teclado, a su ritmo |

![Las pantallas de Categorías, Nominados y Votación en un teléfono](docs/imagenes/etapas.webp)

La gala alterna dos escenas, los vasos y la nevera, y guarda otra para el último premio. El sonido se genera en el navegador, sin archivos de audio. Si se recarga la página, sigue donde iba.

![La escena de la nevera: un cartón de leche con la foto de la ganadora y el cartel ¡Apareció!](docs/imagenes/gala-nevera.webp)

Al terminar, los ganadores quedan en el palmarés, con sus empates y sus premios desiertos.

![El palmarés con los ganadores de cada categoría](docs/imagenes/palmares.webp)

*Los nombres y premios de las imágenes son inventados.*

## Lo interesante por dentro

- **Postgres decide, la web muestra.** Los cortes, los empates, los plazos y los ganadores se calculan en funciones SQL con pruebas. Ninguna tabla admite escritura directa.
- **Secreto de verdad.** La API no devuelve los resultados antes de revelarlos, tampoco a los admins, y nadie puede consultar en la web quién votó por quién.
- **La gala no se puede adelantar.** Cada ganador se calcula y se guarda en el momento de revelarlo, y solo si ya se revelaron los anteriores.
- **Lo aprobado es lo que se ve.** Cada clip queda atado a la versión exacta del archivo que se mandó. Si alguien lo cambia después, deja de mostrarse.
- **Ensayo sin riesgos.** La gala se puede ensayar con datos inventados. Es otra implementación de la misma interfaz, sin forma de llegar a los datos reales.
- **Más de 700 pruebas**, entre la base de datos, la web y el recorrido completo de cada etapa en teléfono y computadora. Se ejecutan en cada push.

## Tecnologías

| Parte | Con qué |
|---|---|
| Web | Angular 22, TypeScript, Tailwind 4 |
| Datos | Supabase: Postgres con RLS, entrada con Discord y almacenamiento privado |
| Gala | GSAP y Web Audio |
| Pruebas | pgTAP, Vitest y Playwright, con GitHub Actions |
| Publicación | Vercel |

```
web/src/app/
  data/       qué se puede pedir, y sus implementaciones: Supabase, ensayo y pruebas
  core/       sesión, permisos de ruta y textos de error
  features/   una carpeta por pantalla
  shared/     piezas visuales
supabase/
  migrations/ tablas, permisos y funciones
  tests/      pgTAP
e2e/          Playwright
```

## Probarlo en tu computadora

Hace falta Node y Docker.

```bash
npm ci && npm --prefix web ci
npm run db:start   # Supabase local
npm run db:reset   # tablas y datos inventados
npm run web        # http://localhost:4200
```

Para entrar con Discord en local, copia `supabase/.env.example` a `supabase/.env` y pon las claves de tu propia aplicación de Discord. Tu usuario también tiene que estar en la lista: la [guía](docs/publicar.md) trae la consulta que lo añade.

```bash
npm run db:test    # base de datos
npm run web:test   # web
npm run e2e        # recorrido en el navegador
```

La web publicada es privada: solo entra quien está en la lista de invitados.

Más detalles en el [diseño](docs/superpowers/specs/2026-12-28-milky-awards-design.md) y en la [guía para publicarla](docs/publicar.md).
