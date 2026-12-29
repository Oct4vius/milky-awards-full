import { Award } from '../../data/gala';

/** The files of the clips, brought ahead so that none stops in the middle of the show. */
export class ClipLibrary {
  private readonly files = new Map<string, Promise<string>>();

  /** `address` gives a link to a file from its path. */
  constructor(private readonly address: (path: string) => Promise<string>) {}

  /** Brings the clips of these awards and lets go of the rest: they do not all fit in memory. */
  keep(awards: Award[]): void {
    const paths = awards.flatMap(({ finalists }) => finalists.flatMap(({ path }) => path ?? []));
    for (const path of [...this.files.keys()]) if (!paths.includes(path)) this.release(path);
    for (const path of paths) this.file(path).catch(() => undefined); // tried again when needed
  }

  /** An address of the file in this device. */
  file(path: string): Promise<string> {
    let file = this.files.get(path);
    if (!file) {
      file = this.download(path);
      this.files.set(path, file);
      file.catch(() => this.files.get(path) === file && this.files.delete(path));
    }
    return file;
  }

  /** A picture of its first second, or null if it cannot be taken. */
  async still(path: string): Promise<string | null> {
    try {
      const video = document.createElement('video');
      video.muted = true;
      video.src = await this.file(path);
      await new Promise((resolve, reject) => {
        video.onseeked = resolve;
        video.onerror = reject;
        video.onloadeddata = () => (video.currentTime = Math.min(1, video.duration / 2));
      });
      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = Math.round((640 * video.videoHeight) / video.videoWidth);
      canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL('image/jpeg', 0.8);
    } catch {
      return null;
    }
  }

  destroy(): void {
    for (const path of [...this.files.keys()]) this.release(path);
  }

  private async download(path: string): Promise<string> {
    const response = await fetch(await this.address(path));
    if (!response.ok) throw new Error(`Clip not available: ${response.status}`);
    return URL.createObjectURL(await response.blob());
  }

  private release(path: string): void {
    const file = this.files.get(path);
    this.files.delete(path);
    file?.then((url) => URL.revokeObjectURL(url)).catch(() => undefined);
  }
}
