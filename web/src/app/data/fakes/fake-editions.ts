import { AppError } from '../app-error';
import { EditionReader, StageAdmin } from '../editions';
import { CutLine, Edition, EditionContents } from '../models';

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

let lines = 0;

export function aCutLine(changes: Partial<CutLine> = {}): CutLine {
  lines++;
  return {
    category_id: `cut-${lines}`,
    title: `Categoría ${lines}`,
    origin: 'optional',
    supports: 1,
    outcome: 'in',
    open_places: 0,
    ...changes,
  };
}

export class FakeEditions implements EditionReader, StageAdmin {
  cut: CutLine[] = [];
  contents: EditionContents = { categories: 0, supports: 0 };
  /** What the last `closeCategories` received. */
  closedWith: { tiebreak: string[]; nominationsCloseAt: Date } | null = null;

  constructor(public result: Edition | AppError | null = anEdition()) {}

  async current(): Promise<Edition | null> {
    if (this.result instanceof AppError) throw this.result;
    return this.result && { ...this.result };
  }

  async createEdition(year: number, closesAt: Date): Promise<void> {
    if (this.result) throw new AppError('edition_in_progress');
    this.requireFuture(closesAt);
    this.result = anEdition({ year, categories_close_at: closesAt.toISOString() });
  }

  async setDeadline(closesAt: Date | null): Promise<void> {
    const edition = this.edition();
    if (closesAt) this.requireFuture(closesAt);
    edition.categories_close_at = (closesAt ?? new Date(Date.now() - 1)).toISOString();
  }

  async countContents(): Promise<EditionContents> {
    return { ...this.contents };
  }

  async deleteEdition(id: string): Promise<void> {
    const edition = this.edition();
    if (edition.stage !== 'categories' || edition.id !== id) throw new AppError('wrong_stage');
    this.result = null;
  }

  async previewCut(): Promise<CutLine[]> {
    return structuredClone(this.cut);
  }

  async closeCategories(tiebreak: string[], nominationsCloseAt: Date): Promise<void> {
    const edition = this.edition();
    if (Date.parse(edition.categories_close_at!) > Date.now())
      throw new AppError('stage_still_open');
    this.requireFuture(nominationsCloseAt);
    if (tiebreak.length !== (this.cut[0]?.open_places ?? 0))
      throw new AppError('tiebreak_required');
    this.closedWith = { tiebreak, nominationsCloseAt };
    edition.stage = 'nominations';
    edition.nominations_close_at = nominationsCloseAt.toISOString();
  }

  private edition(): Edition {
    if (!this.result) throw new AppError('no_edition');
    if (this.result instanceof AppError) throw this.result;
    return this.result;
  }

  private requireFuture(date: Date): void {
    if (date.getTime() <= Date.now()) throw new AppError('deadline_in_past');
  }
}
