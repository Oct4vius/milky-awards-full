/** Any failure coming from `data/`. `code` is the one raised by the database, or `network` / `unexpected`. */
export class AppError extends Error {
  override readonly name = 'AppError';

  constructor(
    readonly code: string,
    options?: ErrorOptions,
  ) {
    super(code, options);
  }
}
