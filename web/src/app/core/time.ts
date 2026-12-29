const MINUTE = 60_000;
const UNITS = [
  { ms: 24 * 60 * MINUTE, one: 'día', many: 'días' },
  { ms: 60 * MINUTE, one: 'hora', many: 'horas' },
  { ms: MINUTE, one: 'minuto', many: 'minutos' },
];

/** The time left in its largest unit, rounded down, or null if it is over. */
export function timeLeft(ms: number): string | null {
  if (ms <= 0) return null;
  const unit = UNITS.find((candidate) => ms >= candidate.ms);
  if (!unit) return 'menos de un minuto';
  const count = Math.floor(ms / unit.ms);
  return `${count} ${count === 1 ? unit.one : unit.many}`;
}

const DATE = new Intl.DateTimeFormat('es-DO', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  hour: 'numeric',
  minute: '2-digit',
});

/** For example, "lunes, 5 de enero, 8:00 p. m.", in the visitor's own time zone. */
export function formatDate(iso: string): string {
  return DATE.format(new Date(iso));
}

const TIME = new Intl.DateTimeFormat('es-DO', { hour: 'numeric', minute: '2-digit' });

/** For example, "8:05 p. m.". */
export function formatTime(iso: string): string {
  return TIME.format(new Date(iso));
}
