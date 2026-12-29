import { EditionStage } from '../models';
import { StageVideoReader } from '../stage-videos';

export class FakeStageVideos implements StageVideoReader {
  constructor(private readonly clips: Partial<Record<EditionStage, Blob>> = {}) {}

  async find(stage: EditionStage): Promise<Blob | null> {
    return this.clips[stage] ?? null;
  }
}
