import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const CLEAN =
  'set client_min_messages = warning; truncate public.members, public.editions cascade; delete from auth.users;';

/** Only reaches the LOCAL container of this project. All of it is applied, or nothing. */
function run(...sql: string[]): void {
  execFileSync(
    'docker',
    ['exec', '-i', 'supabase_db_milky-awards', 'psql', '-U', 'postgres', '-q', '-v', 'ON_ERROR_STOP=1', '-1'],
    { input: sql.join('\n'), stdio: ['pipe', 'ignore', 'inherit'] },
  );
}

const file = (name: string) => readFileSync(join(__dirname, '..', 'supabase', name), 'utf8');

/** Puts the database back to its seed, in the first stage. */
export function resetData(): void {
  run(CLEAN, file('seed.sql'));
}

/** The seed, already in the second stage. */
export function resetToNominations(): void {
  run(CLEAN, file('seed.sql'), file('nominations.sql'));
}

/** The seed, already in the third stage. */
export function resetToVoting(): void {
  run(CLEAN, file('seed.sql'), file('nominations.sql'), file('voting.sql'));
}

/** The seed, with every vote cast and ready for the gala: a tie in the second award, nobody in the third. */
export function resetToGala(): void {
  run(CLEAN, file('seed.sql'), file('nominations.sql'), file('voting.sql'), file('gala.sql'));
}
