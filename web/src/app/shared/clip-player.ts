import { Component, computed, inject, input, linkedSignal, model, resource } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';

const YOUTUBE_ID = /^[\w-]{11}$/;

/** A clip that loads nothing until someone plays it. Has a YouTube video or a file to `load`. */
@Component({
  selector: 'app-clip-player',
  host: { class: 'on-spot relative block aspect-video overflow-hidden' },
  styles: `
    :host {
      border-radius: 1.8rem 1.3rem 2rem 1.4rem;
    }
    .play {
      border-radius: 46% 54% 42% 58% / 57% 44% 56% 43%;
      transition: transform 160ms var(--ease-out);
    }
    @media (hover: hover) and (pointer: fine) {
      button:hover .play {
        transform: scale(1.06);
      }
    }
    button:active .play {
      transform: scale(0.95);
    }
  `,
  template: `
    @if (playing() && !failed()) {
      @if (youtube(); as url) {
        <iframe
          class="size-full"
          allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
          allowfullscreen
          referrerpolicy="strict-origin-when-cross-origin"
          [src]="url"
          [title]="title()"
        ></iframe>
      } @else if (file.hasValue()) {
        <video
          class="size-full"
          autoplay
          controls
          playsinline
          [src]="file.value()"
          [attr.aria-label]="title()"
          (error)="broken.set(true)"
        ></video>
      } @else {
        <p class="grid size-full place-items-center" role="status">Sirviendo la leche…</p>
      }
    } @else {
      <button
        class="grid size-full place-content-center justify-items-center gap-3 p-4 -outline-offset-8"
        type="button"
        [attr.aria-label]="'Ver ' + title()"
        (click)="play()"
      >
        <span class="play grid h-14 w-18 place-items-center bg-milk text-spot">
          <svg class="ml-1 size-6" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path
              d="M5 3.6c0-1.2 1.3-1.9 2.3-1.3l13 8.4c1 .6 1 2 0 2.6l-13 8.4C6.3 22.3 5 21.6 5 20.4z"
            />
          </svg>
        </span>
        @if (failed()) {
          <span class="font-semibold" role="alert"
            >Ese video no abre. Toca para probar otra vez.</span
          >
        }
      </button>
    }
  `,
})
export class ClipPlayer {
  private readonly sanitizer = inject(DomSanitizer);

  readonly title = input.required<string>();
  readonly youtubeId = input<string | null>(null);
  /** Gets the address of the file. Only called when there is no YouTube video. */
  readonly load = input.required<() => Promise<string>>();
  /** Whoever shows several of these can stop one when another plays. */
  readonly playing = model(false);

  protected readonly file = resource({
    params: () => (this.playing() && !this.youtubeId() ? this.load() : undefined),
    loader: ({ params: load }) => load(),
  });
  /** The browser got the video but could not play it. */
  protected readonly broken = linkedSignal({ source: this.playing, computation: () => false });
  protected readonly failed = computed(() => {
    if (!this.playing()) return false;
    return this.broken() || this.file.status() === 'error' || (this.youtubeId() && !this.youtube());
  });

  protected readonly youtube = computed<SafeResourceUrl | null>(() => {
    const id = this.youtubeId();
    if (!id || !YOUTUBE_ID.test(id)) return null; // it goes into an address: nothing else fits
    return this.sanitizer.bypassSecurityTrustResourceUrl(
      `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`,
    );
  });

  protected play(): void {
    if (this.playing()) this.file.reload();
    this.playing.set(true);
    this.broken.set(false);
  }
}
