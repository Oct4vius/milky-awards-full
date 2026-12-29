import { Component, effect, inject, input, resource, signal } from '@angular/core';
import { ActiveStage } from '../../core/stages';
import { StageVideoReader } from '../../data/stage-videos';
import { prefersReducedMotion } from '../../shared/reduced-motion';

/**
 * The group's clip for a stage, silent and dimmed, to go behind other things. It fills its parent.
 * Decorative: without a clip, or if it fails, nothing shows.
 */
@Component({
  selector: 'app-stage-video',
  host: { 'aria-hidden': 'true' },
  styles: `
    video {
      opacity: 0;
      transition: opacity 700ms ease;
    }
    /* 40% over black: the milk and snout colors stay readable even on a white clip. */
    video.ready {
      opacity: 0.4;
    }
  `,
  template: `
    @if (url(); as url) {
      <video
        class="absolute inset-0 h-full w-full object-cover"
        [class.ready]="ready()"
        [src]="url"
        [autoplay]="!still"
        [muted]="true"
        loop
        playsinline
        disablepictureinpicture
        tabindex="-1"
        (loadeddata)="still && ready.set(true)"
        (playing)="ready.set(true)"
      ></video>
    }
  `,
})
export class StageVideo {
  readonly stage = input.required<ActiveStage>();

  private readonly videos = inject(StageVideoReader);
  private readonly clip = resource({
    params: () => this.stage(),
    loader: ({ params }) => this.videos.find(params),
  });

  protected readonly still = prefersReducedMotion();
  protected readonly url = signal<string | null>(null);
  /** Only shown once it has an image, so that a refused autoplay leaves no play button behind. */
  protected readonly ready = signal(false);

  constructor() {
    effect((onCleanup) => {
      const clip = this.clip.hasValue() ? this.clip.value() : null;
      if (!clip) return;
      const url = URL.createObjectURL(clip);
      // Safari paints no frame of a paused video unless it is asked for a moment of it.
      this.url.set(this.still ? `${url}#t=0.1` : url);
      onCleanup(() => {
        URL.revokeObjectURL(url);
        this.url.set(null);
        this.ready.set(false);
      });
    });
  }
}
