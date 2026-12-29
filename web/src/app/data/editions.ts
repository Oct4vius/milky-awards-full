import { CutLine, Edition, EditionContents } from './models';

export abstract class EditionReader {
  /** The edition in progress, or null if there is none. */
  abstract current(): Promise<Edition | null>;
}

export abstract class StageAdmin {
  abstract createEdition(year: number, closesAt: Date): Promise<void>;
  /** Moves the deadline of the current stage. Null closes it right now. */
  abstract setDeadline(closesAt: Date | null): Promise<void>;
  /** What deleting the edition would lose. */
  abstract countContents(): Promise<EditionContents>;
  /** Only during the first stage. The id keeps an old page from deleting newer awards. */
  abstract deleteEdition(id: string): Promise<void>;
  abstract previewCut(): Promise<CutLine[]>;
  /** Ends the first stage. `tiebreak` has the tied categories that make it. */
  abstract closeCategories(tiebreak: string[], nominationsCloseAt: Date): Promise<void>;
}
