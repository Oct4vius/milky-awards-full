import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { AppError } from '../data/app-error';
import { errorMessage } from './error-messages';

const GENERIC = 'Algo salió mal y no se guardó. Prueba otra vez.';

describe('errorMessage', () => {
  it('explains known errors in the group’s voice', () => {
    expect(errorMessage(new AppError('stage_closed'))).toBe(
      'Ya eso cerró, mi loco. Se acabó el tiempo de esta etapa.',
    );
    expect(errorMessage(new AppError('duplicate_title'))).toBe('Esa vaina ya existe, di otra.');
  });

  it('falls back for anything unknown', () => {
    expect(errorMessage(new AppError('who_knows'))).toBe(GENERIC);
    expect(errorMessage(new Error('boom'))).toBe(GENERIC);
    expect(errorMessage(new AppError('constructor'))).toBe(GENERIC);
  });

  it('covers what can go wrong with a file before the database sees it', () => {
    for (const code of [
      'network',
      'video_required',
      'clip_too_big',
      'clip_format',
      'clip_too_long',
    ]) {
      expect(errorMessage(new AppError(code))).not.toBe(GENERIC);
    }
  });

  it('covers every error the database can raise', () => {
    const migrations = join(process.cwd(), '..', 'supabase', 'migrations');
    const sql = readdirSync(migrations).map((file) => readFileSync(join(migrations, file), 'utf8'));
    const codes = new Set(
      [...sql.join('\n').matchAll(/raise exception '(\w+)'/g)].map((match) => match[1]),
    );
    expect(codes.size).toBeGreaterThan(20);
    expect([...codes].filter((code) => errorMessage(new AppError(code)) === GENERIC)).toEqual([]);
  });
});
