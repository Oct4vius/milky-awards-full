import { AppError } from '../app-error';
import {
  Award,
  GalaAdmin,
  GalaPosition,
  GalaPresenter,
  GalaProgram,
  GalaVideo,
  WinnersOfYear,
  WinnersReader,
} from '../gala';
import { Finalist } from '../models';
import { aFinalist } from './fake-votes';

let created = 0;

export function anAward(changes: Partial<Award> = {}): Award {
  created++;
  return {
    id: `award-${created}`,
    title: `Premio ${created}`,
    description: null,
    kind: 'person',
    finalists: [aFinalist('Luna'), aFinalist('Mengana')],
    revealedAt: null,
    winners: null,
    ...changes,
  };
}

/** The gala in memory. Unless `results` says otherwise, the first finalist wins. */
export class FakeGala implements GalaProgram, GalaPresenter, GalaAdmin, WinnersReader {
  /** Names of the winners by the title of their award. */
  results: Record<string, string[]> = {};
  /** Titles asked to be revealed, in order. */
  readonly revealed: string[] = [];
  /** Every place saved, in order. */
  readonly saved: GalaPosition[] = [];
  finished = false;
  /** When set, everything that changes something fails with it. */
  failure: AppError | null = null;
  /** When set, revealing waits for it. */
  delay: Promise<void> | null = null;
  years: WinnersOfYear[] = [];

  constructor(
    public all: Award[] = [],
    public at: GalaPosition | null = { award: 0, step: 0 },
    public groupVideos: GalaVideo[] = [],
  ) {}

  async awards(): Promise<Award[]> {
    return structuredClone(this.all);
  }

  async videos(): Promise<GalaVideo[]> {
    return this.groupVideos;
  }

  async position(): Promise<GalaPosition | null> {
    return this.at;
  }

  async reveal(id: string): Promise<Finalist[]> {
    const award = this.all.find((it) => it.id === id);
    this.revealed.push(award?.title ?? id);
    await this.delay;
    if (this.failure) throw this.failure;
    if (!this.at) throw new AppError('gala_not_started');
    const turn = this.all.findIndex((it) => !it.winners);
    if (!award || (!award.winners && this.all[turn] !== award))
      throw new AppError('not_this_award');
    const names = this.results[award.title] ?? [award.finalists[0].name];
    award.winners ??= award.finalists.filter(({ name }) => names.includes(name));
    award.revealedAt ??= '2026-12-31T01:00:00Z';
    return structuredClone(award.winners);
  }

  async save(position: GalaPosition): Promise<void> {
    if (this.failure) throw this.failure;
    this.saved.push(position);
    this.at = position;
  }

  async order(awards: string[]): Promise<void> {
    if (this.failure) throw this.failure;
    if (this.at) throw new AppError('gala_started');
    this.all.sort((a, b) => awards.indexOf(a.id) - awards.indexOf(b.id));
  }

  async start(): Promise<void> {
    if (this.failure) throw this.failure;
    this.at ??= { award: 0, step: 0 };
  }

  async finish(): Promise<void> {
    if (this.failure) throw this.failure;
    if (this.all.some(({ winners }) => !winners)) throw new AppError('award_not_revealed');
    this.finished = true;
  }

  async list(): Promise<WinnersOfYear[]> {
    return this.years;
  }
}
