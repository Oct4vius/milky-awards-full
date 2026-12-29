import { Clip, ClipToReview, VideoFile } from './models';

export abstract class ClipReader {
  /** The approved clips of a category and this member's own. */
  abstract inCategory(category: string): Promise<Clip[]>;
  /** A link to the file that works for an hour. */
  abstract url(path: string): Promise<string>;
}

/** A clip that is sent also becomes the nomination of whoever has none in that category. */
export abstract class ClipSubmitter {
  /** `progress` gets how much is uploaded, from 0 to 1. */
  abstract submitFile(
    category: string,
    title: string,
    video: VideoFile,
    progress: (part: number) => void,
  ): Promise<void>;
  abstract submitLink(category: string, title: string, url: string): Promise<void>;
  /** Takes back a clip of one's own that nobody has reviewed. */
  abstract withdraw(clip: Clip): Promise<void>;
}

export abstract class ClipAdmin {
  /** The ones waiting come first. */
  abstract toReview(): Promise<ClipToReview[]>;
  /** Rejecting is final and deletes the file. */
  abstract review(clip: ClipToReview, approve: boolean): Promise<void>;
}
