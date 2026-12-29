import { Ballot } from './models';

export abstract class BallotReader {
  /** Every category, in order, with its finalists by name and this member's own vote. */
  abstract list(): Promise<Ballot[]>;
}

export abstract class Voter {
  /** Votes, or changes the vote of that category. */
  abstract vote(finalist: string): Promise<void>;
}
