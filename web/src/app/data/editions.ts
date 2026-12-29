import { CutLine, Edition, EditionContents, NominationStatus, VotingStatus } from './models';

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

/** Ends the second stage. */
export abstract class NominationCloser {
  abstract status(): Promise<NominationStatus[]>;
  /** Only for categories without enough candidates. */
  abstract dropCategory(id: string): Promise<void>;
  abstract close(votingClosesAt: Date): Promise<void>;
}

/** Ends the third stage. */
export abstract class VotingCloser {
  abstract status(): Promise<VotingStatus>;
  abstract close(): Promise<void>;
}
