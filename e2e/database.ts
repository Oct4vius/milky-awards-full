import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const SEED = join(__dirname, '..', 'supabase', 'seed.sql');
const CLEAN =
  'set client_min_messages = warning; truncate public.members, public.editions cascade; delete from auth.users;';

/** Puts the LOCAL database back to its seed. It can only reach the container of this project. */
export function resetData(): void {
  execFileSync(
    'docker',
    ['exec', '-i', 'supabase_db_milky-awards', 'psql', '-U', 'postgres', '-q', '-v', 'ON_ERROR_STOP=1', '-1'],
    { input: `${CLEAN}\n${readFileSync(SEED, 'utf8')}`, stdio: ['pipe', 'ignore', 'inherit'] },
  );
}
