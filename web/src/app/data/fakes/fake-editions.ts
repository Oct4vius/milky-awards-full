import { AppError } from '../app-error';
import { EditionReader } from '../editions';
import { Edition } from '../models';

export const HOUR = 3_600_000;

export function anEdition(changes: Partial<Edition> = {}): Edition {
  return {
    id: 'edition-2026',
    year: 2026,
    stage: 'categories',
    categories_close_at: new Date(Date.now() + 48.5 * HOUR).toISOString(),
    nominations_close_at: null,
    voting_close_at: null,
    created_at: new Date().toISOString(),
    ...changes,
  };
}

export class FakeEditionReader extends EditionReader {
  constructor(public result: Edition | AppError | null = anEdition()) {
    super();
  }

  override async current(): Promise<Edition | null> {
    if (this.result instanceof AppError) throw this.result;
    return this.result;
  }
}
