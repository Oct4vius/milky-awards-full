import { EditionStage } from './models';

export abstract class StageVideoReader {
  /** The clip that goes with a stage, or null if there is none to show. */
  abstract find(stage: EditionStage): Promise<Blob | null>;
}
