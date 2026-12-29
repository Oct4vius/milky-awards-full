import { CategoryKind, EditionStage, Finalist } from './models';

/** One award of the night. */
export interface Award {
  id: string;
  title: string;
  description: string | null;
  kind: CategoryKind;
  /** By name. */
  finalists: Finalist[];
  /** When it was revealed, or null. */
  revealedAt: string | null;
  /** Several if they tie and none if nobody voted. Null until it is revealed. */
  winners: Finalist[] | null;
}

/** One of the group's videos. `stage` is the part of the awards that it is about. */
export interface GalaVideo {
  stage: EditionStage;
  youtubeId: string;
}

/** Where the show is. `award` 0 is the opening; after the last award comes the closing. */
export interface GalaPosition {
  award: number;
  step: number;
}

/** What there is to present. */
export abstract class GalaProgram {
  /** Every award, in the order of the night. */
  abstract awards(): Promise<Award[]>;
  abstract videos(): Promise<GalaVideo[]>;
  /** Null until the gala starts. */
  abstract position(): Promise<GalaPosition | null>;
}

/** What changes while presenting. */
export abstract class GalaPresenter {
  /** Decides and returns the winners. Asked again, it returns the same ones. */
  abstract reveal(award: string): Promise<Finalist[]>;
  abstract save(position: GalaPosition): Promise<void>;
}

/** What an admin does before and after. */
export abstract class GalaAdmin {
  /** Every award, in the new order. Only before the gala starts. */
  abstract order(awards: string[]): Promise<void>;
  abstract start(): Promise<void>;
  /** Ends the edition: everyone can see the winners. */
  abstract finish(): Promise<void>;
}

export interface Winner {
  name: string;
  avatar_url: string | null;
  path: string | null;
  youtube_id: string | null;
}

export interface WinnersOfYear {
  year: number;
  /** In the order of that gala. */
  awards: { id: string; title: string; kind: CategoryKind; winners: Winner[] }[];
}

export abstract class WinnersReader {
  /** Finished editions, latest first. */
  abstract list(): Promise<WinnersOfYear[]>;
}
