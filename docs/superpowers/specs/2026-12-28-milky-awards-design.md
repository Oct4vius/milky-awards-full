# Milky Awards: diseño

Fecha: 2026-12-28. Estado: **aprobado por el usuario el 2026-12-28**.

Lo marcado con **[Tú]** lo decidió el usuario. Todo lo demás es propuesta de Claude y se puede cambiar.

## Qué es y para qué

Web privada de premios para un grupo de amigos. El grupo elige las categorías, nomina y vota, y todo termina en una gala en vivo por Discord. **[Tú]** La web es el escenario de esa gala.

Sale bien si:

- participar en cada etapa lleva pocos minutos, también desde el móvil;
- nadie sabe quién ganó hasta que se revela;
- la gala funciona de principio a fin sin tocar código ni la base de datos.

Sería un fracaso, aunque funcionara, si alguien puede ver los resultados antes, si la gala se traba en directo o si parece un formulario genérico sin el humor del grupo.

**Fuera de esta versión:** varios grupos, registro abierto, bot de Discord, votación en vivo durante la gala, chat o comentarios, app móvil y edición de video.

## Enfoque elegido

| Enfoque | Resultado |
|---|---|
| **Angular + Supabase** **[Tú]** | Elegido. Menos backend que escribir. A cambio, los permisos y el secreto viven en Postgres y necesitan pruebas |
| Angular + NestJS | Descartado. Más código, y habría que montar aparte el login y los clips |
| Next.js + Supabase | Descartado. Cambia de framework sin mejorar la gala |

## Etapas

Una edición por año. Siempre está en una de estas etapas:

`categorías → nominados → votación → gala → terminada`

- Las tres primeras tienen fecha de cierre. Pasada la fecha, la base de datos rechaza cambios y la portada dice que se está contando.
- **Un admin pulsa para pasar a la siguiente etapa.** No ocurre sola, porque puede haber empates que resolver. También puede adelantar o alargar el cierre.
- No se vuelve a una etapa anterior.
- **[Tú]** Solo **el dueño** de la web, y no los demás admins, puede borrar unos premios abiertos por error, solo durante la etapa de categorías y después de ver cuántas categorías y apoyos se pierden. La lista de invitados no se toca.
- **[Tú]** Hay un único dueño, que se marca a mano en la base de datos. Ningún admin puede sacarlo ni editarlo. Él solo puede cambiar su nombre visible: tampoco puede sacarse, porque nadie podría devolverle el acceso.

### 1. Categorías

- Cualquiera sugiere una categoría, con título y descripción opcional. Un admin la aprueba (puede corregir el título), la rechaza y marca si es **de persona** o **de momento**.
- Los admins crean las obligatorias, que entran siempre.
- Cada persona apoya todas las opcionales que quiera y puede quitar su apoyo. El número de apoyos es visible, como hasta ahora.
- **[Tú]** Quedan **15**: las obligatorias y las opcionales con más apoyos hasta completar.
- Si hay empate en el último puesto, el admin elige entre las empatadas. Si no se llega a 15, el admin puede alargar la etapa o seguir con las que haya.

### 2. Nominados

- **[Tú]** Los propone el grupo.
- **[Tú]** Cada persona nomina **hasta 4** por categoría, tantos como pasan a la votación, y puede cambiarlos hasta el cierre. Con uno ya cuenta como hecha. El voto único es para la etapa siguiente.
- **De persona:** **[Tú]** elige a alguien de la lista de invitados, nunca a sí misma. Si falta alguien, **cualquiera** escribe su nombre y lo nomina al momento; desde ahí sale para todos.
- Una persona añadida así no puede entrar en la web mientras un admin no le ponga su usuario de Discord. No se repiten nombres iguales, y los admins pueden corregirla o sacarla. No se guarda quién la añadió, porque eso diría quién la nominó.
- Cada persona puede añadir hasta 10 nombres por edición. Los demás los añade un admin.
- Si un admin saca a alguien, sus nominaciones dejan de contar y quien lo eligió lo ve y le queda ese hueco libre.
- **De momento:** añade un clip o apoya uno ya aprobado. **[Tú]** Cada persona puede mandar varios. Los que manda quedan nominados mientras le quepan más. **[Tú]** Hasta que un admin lo aprueba, un clip no sale entre los candidatos: quien lo mandó solo ve que está esperando.
- Un admin aprueba los clips. **[Tú]** Los admins ven quién mandó cada clip; el resto del grupo, no. El formulario lo avisa. Si rechaza uno, aunque ya estuviera aprobado, sus nominaciones dejan de contar y quienes lo eligieron lo ven y les queda ese hueco libre. Rechazar no se deshace.
- Lo que se aprueba es lo que se ve: si alguien cambia el archivo de un clip después de mandarlo, ese clip deja de verse para todos.
- Cada persona puede tener guardados hasta 10 videos subidos por edición, porque el espacio es de todos (1 GB). Los enlaces de YouTube no cuentan.
- No se muestran recuentos ni quién nominó a quién, tampoco a los admins. Haber mandado un clip no dice a quién se nominó al final: se puede cambiar.
- Pasan los **4** con más nominaciones. Si hay empate en el cuarto puesto, pasan todos los empatados.
- Si una categoría tiene menos de 2 candidatos, el admin debe alargar la etapa o retirarla. Antes de pasar a votación solo ve si cada categoría tiene suficientes, no quién va ganando.

### 3. Votación

- Un voto por persona y categoría, modificable hasta el cierre. Nadie se vota a sí mismo; votar por un clip propio sí se puede.
- Cada uno ve solo sus votos y cuántas categorías le faltan. Los admins ven cuánta gente ha terminado, no quiénes ni qué han votado.
- Quien ya entró alguna vez cuenta en ese total aunque un admin lo saque, igual que cuentan sus votos. Si no, sacando gente un momento se sabría quién terminó.
- Los finalistas salen por orden alfabético: otro orden diría quién llegó con más nominaciones.
- Si un admin saca a un finalista a mitad de votación, sigue compitiendo, para no anular votos ya dados.
- Los empates y las categorías sin votos no frenan el paso a la gala: se resuelven allí.

### 4. Gala

Ver [La gala](#la-gala). Al terminar, los ganadores se publican para todos en el palmarés.

## Entrar

- **[Tú]** Con Discord. Pide usuario, foto y email, que son los permisos que Supabase solicita siempre. Discord no exige revisar la aplicación para esto.
- Los admins llevan la **lista de invitados**: nombre visible y usuario de Discord. Esa lista es también la de personas nominables, así que se puede nominar a quien nunca haya entrado.
- Cuando alguien entra por primera vez, su lugar en la lista queda atado a su cuenta de Discord y ningún admin puede pasarlo a otra: así nadie puede ver ni cambiar votos ajenos. Si se cambia el usuario en Discord, la lista se actualiza sola. Si pierde la cuenta, se le saca y se le invita de nuevo, sin sus votos anteriores.
- En la primera entrada, la cuenta queda unida al invitado por el **identificador** de Discord. Si luego cambia de usuario, sigue funcionando.
- Quien no esté en la lista puede identificarse, pero solo ve un mensaje de que pida acceso.
- La foto se actualiza cada vez que la persona entra. El nombre visible lo ponen los admins. Sin foto, se usa una mancha de vaca con sus iniciales.
- Un invitado se desactiva, no se borra, para conservar ediciones pasadas.
- El primer admin se crea a mano al instalar el proyecto.

## Pantallas

| Pantalla | Quién | Para qué |
|---|---|---|
| Entrar / Sin invitación | Todos | Botón de Discord o aviso |
| Portada | Miembros | Etapa actual, tiempo restante y lo que te falta. Sin premios en marcha, los ganadores de la última gala |
| Categorías | Miembros | Apoyar y sugerir |
| Nominar | Miembros | Recorrer las 15 y elegir hasta 4 personas o clips en cada una |
| Votar | Miembros | Recorrer las 15 y elegir ganador |
| Palmarés | Miembros | Ganadores de cada edición terminada |
| Admin | Admins | Etapas, categorías, clips e invitados |
| Gala | Admins | Presentar o ensayar |

Portada, en el móvil:

```
┌──────────────────────────┐
│ MILKY AWARDS 2026     (o)│
│                          │
│  ETAPA 2 DE 4            │
│  Nominados               │
│  Cierra en 2 días        │
│                          │
│  Llevas 9 de 15          │
│  ███████████░░░░░░       │
│                          │
│  [ Seguir nominando ]    │
│                          │
│  ✓ Categorías            │
│  ● Nominados             │
│  ○ Votación              │
│  ○ Gala                  │
└──────────────────────────┘
```

**[Tú]** Los nombres de las etapas, junto al vaso, se pueden tocar. La portada enseña esa etapa sin cambiar de página: título, texto, video y altura de la leche. Solo es mirar; la etapa la mueve un admin.

- **Pasada:** "Ya cerró" y el botón para ver cómo quedó.
- **Actual:** lo que falta y el botón para participar. Aquí empieza siempre la portada.
- **Futura:** de qué trata y "Todavía no empieza", sin botón. Su video sí se ve.
- "Vamos por aquí" y el rosa se quedan en la etapa real. La que se está mirando va en letra grande.

Nominar y votar van categoría por categoría. Cada elección se guarda al momento, así que se puede salir y seguir después.

## Los videos del grupo

**[Tú]** Los cuatro videos de la primera versión se usan en dos sitios:

| Etapa | Video | Trozo de la portada |
|---|---|---|
| Categorías | 1, Dead by Daylight | del segundo 10 al 18 |
| Nominados | 2, los robots | del 41 al 49 |
| Votación | 4, Lies of P | del 33 al 41 |
| Gala | 3, la fiesta en VRChat | del 52 al 60 |

- **Portada:** dentro de la mancha, detrás del vaso, se repite sin sonido el trozo de la etapa actual. Sobre él va siempre un velo negro del 60 %: con ese velo el texto cumple AA incluso sobre un video blanco. Si no hay video o no carga, queda la mancha negra. Con "reducir movimiento", se ve un fotograma fijo.
- **Gala:** los videos enteros, con sonido, desde YouTube y sin nada encima, porque sus normas no lo permiten. El de Gala abre la noche y los otros tres son pausas repartidas entre los premios. Se pueden saltar.
- **Dónde están:** los trozos, en un espacio privado de Supabase que solo leen los miembros. Ni los videos ni los enlaces de YouTube van al repositorio, que es público: en ellos se leen nombres. Los enlaces se guardan en la base de datos, y solo los leen los admins.
- **El vaso:** **[Tú]** la leche se mueve como un líquido y responde al ratón y al dedo. Con "reducir movimiento", está quieta.

## La gala

La presenta un admin compartiendo pantalla. Secuencia:

```
apertura
  └─ por cada categoría:
       título → nominados, uno a uno → redoble → GANADOR
cierre: todos los ganadores
```

```
┌────────────────────────────────────────────┐
│  MEJOR MOMENTO DEL AÑO             7 / 15  │
│                                            │
│  ┌────────┐ ┌────────┐ ┌────────┐ ┌──────┐ │
│  │ clip 1 │ │ clip 2 │ │ clip 3 │ │clip 4│ │
│  └────────┘ └────────┘ └────────┘ └──────┘ │
│                                            │
│              y el premio va para...        │
└────────────────────────────────────────────┘
```

- **Control:** flecha derecha o espacio avanza, flecha izquierda vuelve atrás, `M` silencia y `F` pone pantalla completa. Una pulsación durante una animación la completa; no salta al paso siguiente.
- **Orden:** el admin ordena las categorías antes de empezar. Al empezar, el orden queda fijo.
- **Sin adelantarse:** solo se revela el premio que toca, y no se pasa al siguiente sin revelarlo. Un admin podría empezar la gala a escondidas, pero queda la hora de cada revelación a la vista de todos los admins.
- **Empate final:** ganan todos los empatados y se muestran juntos.
- **Categoría sin votos:** se anuncia como desierta.
- **Recarga:** se guarda la posición. Al volver, sigue en el mismo paso, y un ganador ya revelado sale igual.
- **Antes de empezar:** la pantalla comprueba sonido, conexión y clips. Los de la siguiente categoría se cargan por adelantado.
- **Si falla un clip:** se ve su título y se puede seguir.
- **Si falla la conexión al revelar:** se queda en el redoble y permite reintentar. Nunca enseña un ganador dudoso.
- **Ensayo:** misma pantalla con datos inventados que vienen en la web, sin consultar la base de datos.
- **Imagen:** letras grandes, contraste alto y sin detalles finos, porque Discord comprime.
- **Spoilers:** los demás no ven los ganadores en su web hasta que la gala termina, porque la transmisión va con retraso.

### Apariencia

**[Tú]** Elegida con bocetos el 29 de diciembre de 2026. Las escenas **se turnan**:

| Premio | Escena | Suspenso | Ganador |
|---|---|---|---|
| 1, 3, 5... | **Vasos** | La foto de cada nominado flota en su vaso y la leche sube y baja | Su vaso se desborda e inunda la pantalla |
| 2, 4, 6... | **Nevera** | Cartones de leche con "Se busca", que tiemblan mientras falla la luz | Apagón, vuelve la luz y cae el sello "¡Apareció!" |
| El último | **Nevera desbordada** | Como la nevera | "¡Apareció!", y su cartón se vira e inunda la pantalla. Nadie lo ha visto antes en toda la noche |

- El movimiento de la leche en el redoble es teatro: no dice nada de los votos.
- **De momento:** cada clip se ve primero en grande y luego ocupa su vaso o su cartón.
- **Desierta:** "Se secó la leche" en los vasos y "No apareció nadie" en la nevera.
- **Sonido:** **[Tú]** música de suspenso, redoble y efectos. Los genera la propia web, sin archivos ni canciones de nadie. En el apagón hay silencio total. Las canciones se paran mientras suena un clip o un video.

## Clips

El plan gratis de Supabase da 1 GB de almacenamiento, 50 MB por archivo y unos 5 GB de descarga al mes, más otros 5 GB si salen de la caché.

- Archivos MP4 o WebM de hasta **20 MB y 45 segundos**, o un enlace de YouTube. Otros enlaces no se aceptan en esta versión, porque no podemos asegurar que se reproduzcan en la gala.
- Hasta 5 clips por persona y categoría, sin contar los rechazados. El tope cuida el espacio, que es de 1 GB para todo el grupo. Un clip mandado no se quita: si es un error, un admin lo rechaza.
- **[Tú]** El formulario recomienda YouTube, en «No listado», para no gastar espacio. En «Privado» no serviría: nadie más podría ver el video.
- Los archivos que ya no usa ningún clip los borran su autor o un admin. Nadie más: Supabase le dice a quien borra de quién era.
- La duración la mide la web al elegir el archivo; Postgres no puede abrir un video. Quien se la salte se topa con el admin que aprueba.
- Solo se descarga el video al darle a reproducir.
- El espacio es privado y se accede con enlaces temporales.

Cálculo: 40 clips de 10 MB son 400 MB. Si 12 personas los ven todos una vez, son 4,8 GB. Cabe, pero sin mucho margen; con más gente conviene usar YouTube.

## Arquitectura

```
Navegador (Angular) ── lecturas, filtradas por RLS ──► Supabase
        │                                              ├─ Auth (Discord)
        ├────── escrituras, solo por funciones ──────► ├─ Postgres
        └────── clips ───────────────────────────────► └─ Storage privado
```

- **Web:** Angular en su última versión estable, sin renderizado en servidor, Tailwind y GSAP. Archivos estáticos en Vercel.
- **Escrituras:** solo mediante funciones SQL (`nominate`, `cast_vote`, `advance_stage`...). Las tablas no admiten escritura directa. Cada función comprueba quién llama, la etapa y la fecha.
- **Lecturas:** con RLS en todas las tablas.
- **Tipos:** se generan desde la base de datos.

### Datos

| Tabla | Contenido | Regla principal |
|---|---|---|
| `editions` | Año, etapa, fechas de cierre | Una sola activa |
| `members` | Nombre, foto, Discord (vacío si solo se puede nominar), admin, dueño, activo | Identificador de Discord único |
| `categories` | Título, tipo, obligatoria u opcional, estado, orden | Título único por edición |
| `category_supports` | Apoyos | Única por categoría y persona |
| `clips` | Archivo o enlace, autor, estado | Hasta 5 por categoría y autor |
| `nominations` | Quién nomina a qué persona o clip | Hasta 4 por categoría y persona, sin repetir candidato |
| `finalists` | Persona o clip que pasa | Única por categoría |
| `votes` | Voto final | Única por categoría y persona; el finalista debe ser de esa categoría |
| `gala_state` | Premio y paso actuales | Una por edición |
| `winners` | Ganadores revelados, uno por empatado | Se escribe solo al revelar |
| `gala_videos` | Enlaces de los videos del grupo | Uno por etapa |

### Secreto y permisos

- En `nominations` y `votes`, cada persona lee solo lo suyo. **No hay excepción para admins.**
- `reveal_winner` funciona solo para un admin, en la etapa de gala y en la categoría que toca. Calcula el ganador, lo guarda y lo devuelve. Si se repite, devuelve lo mismo.
- `winners` lo leen los admins desde que se revela y el resto cuando la gala termina.
- La pertenencia se comprueba con la identidad que guarda Supabase, no con los metadatos del perfil, que el usuario puede modificar.
- **Límite conocido:** quien administre el proyecto de Supabase puede abrir la base de datos y mirar los votos. La web no lo permite, pero contra eso solo vale la confianza.

## Errores

- Los mensajes llevan el tono del grupo y dicen qué pasó y qué hacer.
- Las funciones devuelven códigos (`stage_closed`, `self_nomination`...) y la web los traduce a texto.
- Si falla un guardado, se recupera la elección anterior y se avisa.

## Pruebas

- **Base de datos (pgTAP):** todas las reglas de permisos, secreto, unicidad, cierres, empates y cortes de 15 y 4. Es lo más importante.
- **Web (Vitest):** la secuencia de la gala y la lógica propia de las pantallas.
- **De extremo a extremo (Playwright):** una edición completa, recargar en mitad de la gala y el ensayo.
- **A mano:** un ensayo real por Discord, con sonido, antes de la gala.

## Estructura y orden de trabajo

```
milky-awards/
  web/        Angular
  supabase/   migraciones, funciones y pruebas
  docs/
  Back-end/   versión anterior, fuera del repo nuevo
  Front-end/  versión anterior, fuera del repo nuevo
```

La raíz pasa a ser un repositorio nuevo. Las carpetas antiguas no se borran sin preguntar.

1. Base: proyecto, entrada con Discord, invitados y etapas.
2. Categorías.
3. Nominados y clips.
4. Votación.
5. Gala, empezando por los bocetos.
6. Palmarés.

No hay fecha de gala fijada. Cada paso deja algo usable, así que el grupo puede empezar la etapa 1 mientras se construye el resto.

## Lo que tendrá que hacer el usuario

- Crear la aplicación en el portal de Discord y copiar sus claves en Supabase.
- Crear o elegir el proyecto de Supabase y el de Vercel.
- Dar la lista de invitados y las categorías obligatorias.
- Tras cada gala, guardar una copia de los datos: el plan gratis pausa los proyectos tras una semana sin actividad.

## Lo que queda a criterio de quien lo construya

Nombres internos, organización de componentes, textos concretos dentro del tono, duración de las animaciones y elección de sonidos con licencia libre.
