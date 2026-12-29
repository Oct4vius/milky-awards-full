import { inject, Injectable } from '@angular/core';
import { EditionStage } from '../models';
import { StageVideoReader } from '../stage-videos';
import { SUPABASE } from './client';

@Injectable()
export class SupabaseStageVideos implements StageVideoReader {
  private readonly supabase = inject(SUPABASE);

  async find(stage: EditionStage): Promise<Blob | null> {
    // The file itself, not a signed link: a link works for anyone who gets it.
    const { data } = await this.supabase.storage.from('stage-videos').download(`${stage}.mp4`);
    return data;
  }
}
