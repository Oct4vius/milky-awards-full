import { AppError } from '../app-error';
import { unwrap } from './unwrap';

const failure = (status: number, code: string, message: string) =>
  Promise.resolve({ data: null, status, error: { code, message } });

const codeOf = (request: Parameters<typeof unwrap>[0]) =>
  unwrap(request).then(
    () => 'no error',
    (error: unknown) => (error instanceof AppError ? error.code : error),
  );

describe('unwrap', () => {
  it('returns the data', async () => {
    expect(await unwrap(Promise.resolve({ data: 7, status: 200, error: null }))).toBe(7);
  });

  it('keeps the code raised by our own functions', async () => {
    expect(await codeOf(failure(400, 'P0001', 'stage_closed'))).toBe('stage_closed');
  });

  it('recognises a lost connection', async () => {
    expect(await codeOf(failure(0, '', 'TypeError: Failed to fetch'))).toBe('network');
  });

  it('recognises an expired session', async () => {
    expect(await codeOf(failure(401, 'PGRST303', 'JWT expired'))).toBe('session_expired');
  });

  it('never shows internal database messages', async () => {
    expect(await codeOf(failure(500, '42883', 'function x does not exist'))).toBe('unexpected');
  });
});
