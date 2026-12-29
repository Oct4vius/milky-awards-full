import { AppError } from '../../data/app-error';
import { NominationRules, VideoFile } from '../../data/models';

/** Some phones never say that they cannot open a video. */
const PATIENCE = 15_000; // ms

/**
 * Checks a video before spending anyone's data on uploading it. The database checks it again,
 * except for how long it lasts, which only a browser can tell.
 */
export async function readVideo(file: File, rules: NominationRules): Promise<VideoFile> {
  if (!rules.clip_types.includes(file.type)) throw new AppError('clip_format');
  if (file.size > rules.clip_max_bytes) throw new AppError('clip_too_big');
  const seconds = await measure(file);
  if (Math.floor(seconds) > rules.clip_max_seconds) throw new AppError('clip_too_long');
  return { file, seconds };
}

async function measure(file: File): Promise<number> {
  const url = URL.createObjectURL(file);
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await new Promise<number>((resolve, reject) => {
      const unreadable = () => reject(new AppError('clip_format'));
      timer = setTimeout(unreadable, PATIENCE);
      const video = document.createElement('video');
      video.preload = 'metadata';
      video.onerror = unreadable;
      video.onloadedmetadata = () =>
        Number.isFinite(video.duration) ? resolve(video.duration) : unreadable();
      video.src = url;
    });
  } finally {
    clearTimeout(timer);
    URL.revokeObjectURL(url);
  }
}
