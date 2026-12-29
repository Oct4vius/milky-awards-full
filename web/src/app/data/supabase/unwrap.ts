import { AppError } from '../app-error';

interface Failure {
  code: string;
  message: string;
}

interface Response {
  data: unknown;
  status: number;
  error: Failure | null;
}

/** What a response carries when it did not fail. */
type Data<R> = Extract<R, { error: null }> extends { data: infer T } ? T : never;

/** Postgres' code for errors raised by our own functions; the message is one of our codes. */
const RAISED_BY_US = 'P0001';

/** Awaits a database request and turns any failure into an `AppError`. */
export async function unwrap<R extends Response>(request: PromiseLike<R>): Promise<Data<R>> {
  const { data, status, error } = await request;
  if (error) throw new AppError(codeFor(status, error), { cause: error });
  return data as Data<R>;
}

function codeFor(status: number, error: Failure): string {
  if (error.code === RAISED_BY_US) return error.message;
  if (status === 0) return 'network';
  if (status === 401) return 'session_expired';
  return 'unexpected';
}
