import { AppError } from '../app-error';
import { Ballot, Finalist } from '../models';
import { BallotReader, Voter } from '../votes';

let created = 0;

export function aFinalist(name: string, changes: Partial<Finalist> = {}): Finalist {
  return {
    id: `finalist-${name}`,
    category_id: '',
    name,
    avatar_url: null,
    path: null,
    youtube_id: null,
    mine: false,
    ...changes,
  };
}

export function aBallot(changes: Partial<Ballot> = {}): Ballot {
  created++;
  return {
    category_id: `ballot-${created}`,
    title: `Categoría ${created}`,
    description: null,
    kind: 'person',
    finalist_id: null,
    finalists: [aFinalist('Luna'), aFinalist('Mengana')],
    ...changes,
  };
}

/** The third stage, as seen by Fulano. */
export class FakeVotes implements BallotReader, Voter {
  /** Every vote sent, in order. */
  readonly requests: string[] = [];
  /** When set, every vote fails with it. */
  failure: AppError | null = null;
  /** When set, votes wait for it. */
  delay: Promise<void> | null = null;

  constructor(public ballots: Ballot[] = []) {}

  async list(): Promise<Ballot[]> {
    return structuredClone(this.ballots);
  }

  async vote(finalist: string): Promise<void> {
    this.requests.push(finalist);
    await this.delay;
    if (this.failure) throw this.failure;
    const ballot = this.ballots.find(({ finalists }) =>
      finalists.some(({ id }) => id === finalist),
    );
    if (!ballot) throw new AppError('finalist_not_found');
    if (ballot.kind === 'person' && ballot.finalists.some((it) => it.id === finalist && it.mine)) {
      throw new AppError('self_vote');
    }
    ballot.finalist_id = finalist;
  }
}
