import { AppError } from '../app-error';
import { EditionReader, NominationCloser, StageAdmin, VotingCloser } from '../editions';
import { CutLine, Edition, EditionContents, NominationStatus, VotingStatus } from '../models';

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
    const deadline = (closesAt ?? new Date(Date.now() - 1)).toISOString();
    if (edition.stage === 'categories') edition.categories_close_at = deadline;
    else if (edition.stage === 'nominations') edition.nominations_close_at = deadline;
    else edition.voting_close_at = deadline;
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

  /** The edition, or the error that the database would raise. */
  edition(): Edition {
    if (!this.result) throw new AppError('no_edition');
    if (this.result instanceof AppError) throw this.result;
    return this.result;
  }

  requireFuture(date: Date): void {
    if (date.getTime() <= Date.now()) throw new AppError('deadline_in_past');
  }
}

export function aCategoryStatus(changes: Partial<NominationStatus> = {}): NominationStatus {
  lines++;
  return {
    category_id: `status-${lines}`,
    title: `Categoría ${lines}`,
    enough: true,
    pending_clips: 0,
    ...changes,
  };
}

export class FakeNominationCloser implements NominationCloser {
  constructor(
    private readonly editions: FakeEditions,
    public categories: NominationStatus[] = [],
  ) {}

  async status(): Promise<NominationStatus[]> {
    return structuredClone(this.categories);
  }

  async dropCategory(id: string): Promise<void> {
    this.requireClosed();
    const category = this.categories.find(({ category_id }) => category_id === id);
    if (!category) throw new AppError('category_not_found');
    if (category.enough) throw new AppError('category_has_enough');
    this.categories.splice(this.categories.indexOf(category), 1);
  }

  async close(votingClosesAt: Date): Promise<void> {
    const edition = this.requireClosed();
    this.editions.requireFuture(votingClosesAt);
    if (this.categories.length === 0) throw new AppError('no_categories');
    if (this.categories.some((category) => category.pending_clips)) {
      throw new AppError('pending_clips');
    }
    if (this.categories.some((category) => !category.enough)) {
      throw new AppError('not_enough_candidates');
    }
    edition.stage = 'voting';
    edition.voting_close_at = votingClosesAt.toISOString();
  }

  private requireClosed(): Edition {
    const edition = this.editions.edition();
    if (Date.parse(edition.nominations_close_at!) > Date.now()) {
      throw new AppError('stage_still_open');
    }
    return edition;
  }
}

export class FakeVotingCloser implements VotingCloser {
  /** When set, closing fails with it. */
  failure: AppError | null = null;

  constructor(
    private readonly editions: FakeEditions,
    public result: VotingStatus = { finished: 0, voters: 0 },
  ) {}

  async status(): Promise<VotingStatus> {
    return { ...this.result };
  }

  async close(): Promise<void> {
    if (this.failure) throw this.failure;
    const edition = this.editions.edition();
    if (Date.parse(edition.voting_close_at!) > Date.now()) throw new AppError('stage_still_open');
    edition.stage = 'gala';
  }
}
