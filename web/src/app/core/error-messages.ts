import { AppError } from '../data/app-error';

const GENERIC = 'Algo salió mal y no se guardó. Prueba otra vez.';

/** Every error text in the app. Each one says what happened and, if it can be fixed, how. */
const MESSAGES = new Map<string, string>([
  // Connection and account
  ['network', 'No hay conexión. Revisa tu internet y prueba otra vez.'],
  ['session_expired', 'Tu sesión se venció. Sal y vuelve a entrar.'],
  ['sign_in_failed', 'Discord no te dejó pasar. Dale otra vez y acepta el permiso.'],
  ['not_invited', 'Tú no estás en la lista, mi loco. Pídele a un admin que te anote.'],
  ['not_a_member', 'Ya tú no estás en la lista. Habla con un admin.'],
  ['not_admin', 'Eso es cosa de admins.'],
  ['not_owner', 'Eso solo lo puede hacer quien manda en los premios.'],

  // Stages
  ['no_edition', 'Todavía no hay premios en marcha.'],
  ['wrong_stage', 'Esa etapa no es la de ahora. Recarga la página.'],
  ['stage_closed', 'Ya eso cerró, mi loco. Se acabó el tiempo de esta etapa.'],
  ['stage_still_open', 'Todavía hay tiempo corriendo. Cierra la etapa antes de pasar a la otra.'],
  ['deadline_in_past', 'Esa fecha ya pasó. Pon una que esté por venir.'],
  ['edition_in_progress', 'Ya hay unos premios en marcha. Termínalos antes de empezar otros.'],
  ['invalid_year', 'Ese año no cuadra. Pon el de ahora, el pasado o el que viene.'],
  ['year_taken', 'Ese año ya tuvo sus premios.'],

  // Categories
  ['duplicate_title', 'Esa vaina ya existe, di otra.'],
  ['already_rejected', 'Mentira, ete no va no. Esa ya la rechazaron.'],
  ['already_suggested', 'Ya alguien la sugirió. Falta que un admin la mire.'],
  ['invalid_title', 'Ese título es muy corto o muy largo.'],
  ['invalid_description', 'Te pasaste escribiendo. Acorta la descripción.'],
  ['not_supportable', 'Esa categoría no se puede apoyar. Recarga para ver cómo quedó.'],
  ['category_not_found', 'Esa categoría ya no existe. Recarga la página.'],
  ['kind_required', 'Falta decir si es de persona o de momento.'],
  ['too_many_required', 'Ya las obligatorias llenaron todos los puestos.'],
  ['pending_suggestions', 'Quedan sugerencias sin revisar. Apruébalas o recházalas primero.'],
  ['tiebreak_required', 'Hay un empate. Elige cuáles pasan.'],
  ['invalid_tiebreak', 'Ese desempate no cuadra. Elige solo entre las empatadas.'],
  ['no_categories', 'No hay ni una categoría aprobada. Así no se puede seguir.'],

  // Nominations
  ['wrong_kind', 'Eso no va en esta categoría. Recarga la página.'],
  ['self_nomination', '¿Tú mismo? Mentira, ete no va no. Elige a otro.'],
  ['person_not_found', 'Esa persona ya no se puede elegir. Elige a otra.'],
  ['invalid_clip_title', 'Ese título es muy corto o muy largo.'],
  ['invalid_link', 'Ese enlace no es de un video de YouTube. Cópialo otra vez.'],
  ['clip_too_long', 'Ese clip dura mucho. Córtalo y prueba otra vez.'],
  ['video_required', 'Falta el video. Escoge uno de los tuyos.'],
  ['clip_too_big', 'Ese video pesa mucho. Hazlo más corto o súbelo a YouTube y pega el enlace.'],
  [
    'clip_format',
    'Ese tipo de video no corre aquí. Pásalo a MP4 o súbelo a YouTube y pega el enlace.',
  ],
  ['clip_missing', 'El video no llegó completo. Mándalo otra vez.'],
  ['too_many_nominations', 'Ya escogiste todos los que se puede aquí. Quita uno primero.'],
  ['too_many_clips', 'Ya mandaste todos los clips que se puede aquí.'],
  [
    'too_many_files',
    'Ya subiste todos los videos que te tocan. Sube los próximos a YouTube y pega el enlace.',
  ],
  ['clip_not_found', 'Ese clip ya no se puede elegir. Elige otro.'],
  ['pending_clips', 'Quedan clips sin revisar. Apruébalos o recházalos primero.'],
  [
    'not_enough_candidates',
    'Hay categorías sin candidatos suficientes. Sácalas o alarga la etapa.',
  ],
  ['category_has_enough', 'Esa categoría ya tiene con qué competir. No hace falta sacarla.'],

  // Votes
  ['self_vote', '¿Por ti mismo? Mentira, ete no va no. Vota por otro.'],
  ['finalist_not_found', 'Por ahí ya no se puede votar. Escoge otra opción.'],

  // Gala
  ['gala_not_started', 'La gala no ha empezado. Dale a empezar en la página de admin.'],
  ['gala_started', 'La gala ya empezó y el orden no se puede cambiar.'],
  ['awards_mismatch', 'Los premios cambiaron mientras los ordenabas. Recarga la página.'],
  ['award_not_revealed', 'Falta revelar un premio antes de seguir.'],
  ['not_this_award', 'Todavía no le toca a ese premio. Recarga para volver a donde iba.'],

  // Guest list
  ['invalid_name', 'Ese nombre está vacío o es muy largo.'],
  ['invalid_username', 'Ese usuario de Discord no es válido. Va en minúscula, sin espacios ni @.'],
  ['username_required', 'Un admin tiene que poder entrar. Ponle su usuario de Discord.'],
  ['person_exists', 'Ya esa persona está en la lista. Búscala por su nombre.'],
  ['person_removed', 'A esa persona la sacó un admin. Pregúntale antes de añadirla.'],
  [
    'too_many_new_people',
    'Ya añadiste mucha gente nueva. Pídele a un admin que añada a los demás.',
  ],
  ['username_taken', 'Ese usuario de Discord ya está en la lista.'],
  [
    'username_locked',
    'Esa persona ya entró con su cuenta y no se le puede cambiar. Si la perdió, sácala e invítala otra vez.',
  ],
  [
    'owner_protected',
    'A quien manda en los premios no lo toca nadie. Solo puede cambiarse el nombre.',
  ],
  ['last_admin', 'No nos podemos quedar sin admins. Nombra otro y que entre primero.'],
  ['member_not_found', 'Esa persona ya no está en la lista. Recarga la página.'],
]);

export function errorMessage(error: unknown): string {
  return (error instanceof AppError && MESSAGES.get(error.code)) || GENERIC;
}
