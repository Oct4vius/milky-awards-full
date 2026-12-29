import { inject, Injectable } from '@angular/core';
import { AppError } from '../app-error';
import { ClipAdmin, ClipReader, ClipSubmitter } from '../clips';
import { Clip, ClipToReview, VideoFile } from '../models';
import { ClipUploader } from './clip-uploader';
import { SUPABASE } from './client';
import { unwrap } from './unwrap';

const AN_HOUR = 3600; // seconds

@Injectable()
export class SupabaseClips implements ClipReader, ClipSubmitter, ClipAdmin {
  private readonly supabase = inject(SUPABASE);
  private readonly uploader = inject(ClipUploader);

  async inCategory(category: string): Promise<Clip[]> {
    return unwrap(this.supabase.rpc('list_clips', { p_category: category }));
  }

  async url(path: string): Promise<string> {
    const { data, error } = await this.files.createSignedUrl(path, AN_HOUR);
    if (error) {
      throw new AppError('status' in error ? 'clip_not_found' : 'network', { cause: error });
    }
    return data.signedUrl;
  }

  async submitFile(
    category: string,
    title: string,
    { file, seconds }: VideoFile,
    progress: (part: number) => void,
  ): Promise<void> {
    const path = await unwrap(this.supabase.rpc('prepare_clip_upload', { p_category: category }));
    await this.uploader.upload(path, file, progress);
    await this.submit(category, title, { path, seconds });
    void this.deleteUnused();
  }

  async submitLink(category: string, title: string, url: string): Promise<void> {
    await this.submit(category, title, { url });
    void this.deleteUnused();
  }

  async withdraw({ id, path }: Clip): Promise<void> {
    await unwrap(this.supabase.rpc('withdraw_clip', { p_clip: id }));
    // It is gone. If the file stays, it is deleted with the next clip of this member.
    if (path) await this.files.remove([path]);
  }

  toReview(): Promise<ClipToReview[]> {
    return unwrap(this.supabase.rpc('admin_list_clips'));
  }

  async review(clip: ClipToReview, approve: boolean): Promise<void> {
    await unwrap(this.supabase.rpc('admin_review_clip', { p_clip: clip.id, p_approve: approve }));
    // The decision is saved. If the file stays, its author deletes it with their next clip.
    if (!approve && clip.path) await this.files.remove([clip.path]);
  }

  private get files() {
    return this.supabase.storage.from('clips');
  }

  private async submit(
    category: string,
    title: string,
    source: { path?: string; seconds?: number; url?: string },
  ): Promise<void> {
    await unwrap(
      this.supabase.rpc('submit_clip', {
        p_category: category,
        p_title: title,
        // Either a file or a link. The generated types do not know that arguments can be null.
        p_path: source.path ?? null!,
        p_seconds: source.seconds ?? null!,
        p_youtube_url: source.url ?? null!,
      }),
    );
  }

  /** Frees the space of this member's replaced clips. Nobody waits for it, nor needs to know. */
  private async deleteUnused(): Promise<void> {
    const { data } = await this.supabase.rpc('my_unused_uploads');
    if (data?.length) await this.files.remove(data);
  }
}
