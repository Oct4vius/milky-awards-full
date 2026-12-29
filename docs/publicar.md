# Publicar Milky Awards

Se hace una sola vez. Al final, el grupo entra por la dirección de Vercel con su cuenta de Discord.

**Ninguna clave se pega en el chat ni se sube al repositorio.** La de Discord va directa de Discord a Supabase. Lo único público es la URL de Supabase y su clave *publicable*, que está hecha para ir en la web.

## 1. Supabase

1. Crea un proyecto en [supabase.com/dashboard](https://supabase.com/dashboard). Guarda la contraseña de la base de datos en un sitio seguro.
2. En **Authentication → Sign In / Providers → Discord**, copia la **Callback URL**. Tiene esta forma: `https://<ref>.supabase.co/auth/v1/callback`. `<ref>` es el identificador del proyecto.
3. En esa misma lista de proveedores, desactiva **Email**. Aquí solo se entra con Discord.

## 2. Discord

1. En [discord.com/developers/applications](https://discord.com/developers/applications), pulsa **New Application** y ponle "Milky Awards". Ese nombre y su icono salen cuando tus amigos dan permiso.
2. En **OAuth2 → Redirects**, añade la Callback URL del paso anterior y guarda.
3. Copia el **Client ID** y el **Client Secret** en la pantalla de Discord de Supabase, activa el proveedor y guarda.

## 3. Base de datos

Desde la raíz del repositorio:

```bash
npx supabase login
npx supabase link --project-ref <ref>
npx supabase db push
```

`db push` solo aplica las migraciones. **No uses `--include-seed`**: `seed.sql` crea usuarios de prueba con una contraseña conocida.

Después, en **Advisors → Security Advisor**, revisa los avisos.

Los videos de la portada están en `supabase/stage-videos/`, que no se sube a GitHub: guarda una copia. Se mandan a Supabase una vez, y otra vez si cambias alguno:

```bash
npx supabase storage cp -r supabase/stage-videos ss:/// --linked --experimental --content-type video/mp4
```

Van en MP4, con el nombre de su etapa (`categories`, `nominations`, `voting`, `gala`) y 5 MB como máximo. Sin ellos, la portada sale con la mancha negra.

## 4. Primer admin

La lista de invitados empieza vacía, así que nadie puede entrar. En el **SQL Editor** de Supabase, con tus datos:

```sql
insert into public.members (display_name, discord_username, is_admin, is_owner)
values ('Tu nombre', 'tu_usuario_de_discord', true, true);
```

El usuario de Discord va en minúsculas y sin `@`. `is_owner` te marca como dueño: eres la única persona que puede borrar unos premios abiertos por error. A los demás los invitas desde la web, en **Admin → Invitados**.

## 5. Web

1. Pon la URL del proyecto y la clave publicable (`sb_publishable_...`, en **Settings → API Keys**) en `web/src/environments/environment.ts`. Nunca la clave secreta.
2. En [vercel.com/new](https://vercel.com/new), importa el repositorio y pon **Root Directory** en `web`. Lo demás sale de `web/vercel.json`.
3. En Supabase, **Authentication → URL Configuration**:
   - **Site URL:** la dirección de Vercel, por ejemplo `https://milky-awards.vercel.app`
   - **Redirect URLs:** `https://milky-awards.vercel.app/entrar`

## 6. Videos de la gala

Son los del grupo, en YouTube y como **No listado**: los privados no se ven en otra página. Sus enlaces no van al repositorio. En el **SQL Editor**, con el identificador de 11 caracteres que va al final de cada enlace:

```sql
insert into public.gala_videos (stage, youtube_id) values
  ('gala', '...'), ('categories', '...'), ('nominations', '...'), ('voting', '...')
on conflict (stage) do update set youtube_id = excluded.youtube_id;
```

El de `gala` abre la noche y los demás son las pausas. Sin ellos, la gala funciona igual, sin videos.

## 7. Comprobar

- [ ] Entras con tu cuenta y ves **Admin** arriba.
- [ ] Alguien sin invitación ve "Tú no estás en la lista".
- [ ] Recargar la página en `/categorias` funciona.
- [ ] En la portada se mueve el video detrás del vaso.
- [ ] En **Admin → Etapa** abres los premios y sale la cuenta atrás en la portada.
- [ ] En Nominados, mandas un clip desde un móvil y lo ves en **Admin → Clips**.

## Después

- El plan gratis de Supabase pausa el proyecto tras una semana sin actividad. Se reactiva desde su panel, sin perder datos.
- Cada cambio en `main` se publica solo en Vercel. Las migraciones nuevas no: hay que repetir `npx supabase db push`.
- Los clips del grupo ocupan sitio en Supabase, que da 1 GB gratis. Con 20 MB como máximo caben unos 50, y cada persona puede mandar 5 por categoría. Si se llena, mejor enlaces de YouTube, que no cuentan. El tope está en `nomination_rules()`.

## La noche de la gala

1. **Días antes:** en **Admin → Etapa → Ensayar**, comparte la ventana en Discord con el sonido puesto y pregunta si se ve y se oye bien. Los premios son inventados.
2. **Al pasar a Gala:** ordena los premios y pulsa **Comprobar todo** en la computadora que va a compartir pantalla. Dice qué clips o videos no abren.
3. **Empezar la gala** fija el orden y no se puede repetir. Se avanza con la flecha derecha o el espacio, y se vuelve con la izquierda.
4. **Si se recarga la página o se va la luz**, entra otra vez en **Seguir con la gala**: sigue donde iba, con los mismos ganadores.
5. **Terminar la gala** sale cuando se han revelado todos los premios. Hasta entonces, el grupo no ve ningún ganador en su web.
