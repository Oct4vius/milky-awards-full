import {
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  resource,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { errorMessage } from '../../core/error-messages';
import { ClipReader } from '../../data/clips';
import { GalaPresenter, GalaProgram } from '../../data/gala';
import { prefersReducedMotion } from '../../shared/reduced-motion';
import { ClipLibrary } from './clip-library';
import { runningOrder } from './running-order';
import { HEIGHT, WIDTH } from './scenes/layout';
import { openScene } from './scenes/registry';
import { Show } from './show';
import { Sound } from './sound/sound';

/** The stage: what the presenter shares on Discord. Made for a big screen and a keyboard. */
@Component({
  selector: 'app-gala',
  imports: [RouterLink],
  host: {
    class: 'on-spot fixed inset-0 block overflow-hidden bg-spot text-milk',
    '(document:keydown)': 'press($event)',
    '(document:visibilitychange)': 'stayAwake()',
    '(window:resize)': 'resize()',
  },
  templateUrl: './gala.html',
})
export class Gala {
  /** Whether it is only to practise. */
  readonly rehearsal = input(false);

  private readonly program = inject(GalaProgram);
  private readonly presenter = inject(GalaPresenter);
  private readonly stage = viewChild.required<ElementRef<HTMLElement>>('stage');

  private readonly sound = new Sound();
  private readonly clips: ClipLibrary;

  protected readonly night = resource({
    loader: async () => {
      const [awards, videos, position] = await Promise.all([
        this.program.awards(),
        this.program.videos(),
        this.program.position(),
        // Texts are measured to fit, so the letters have to be there.
        document.fonts?.load('100px "Bagel Fat One"'),
      ]);
      return { awards, videos, position };
    },
  });
  protected readonly error = computed(() => {
    const error = this.night.error();
    return error ? errorMessage(error) : null;
  });
  protected readonly show = signal<Show | null>(null);

  constructor() {
    const reader = inject(ClipReader);
    this.clips = new ClipLibrary((path) => reader.url(path));
    this.sound.prepare();
    effect(() => {
      const show = this.show();
      if (show) this.clips.keep([show.award(), show.upNext()].filter((award) => !!award));
    });
    inject(DestroyRef).onDestroy(() => {
      this.show()?.destroy();
      this.clips.destroy();
      this.sound.destroy();
    });
  }

  /** Needs a press of the person: before it, browsers do not let the page sound. */
  protected begin(): void {
    const { awards, videos, position } = this.night.value()!;
    this.sound.start().catch(() => undefined); // without sound the show goes on
    this.resize();
    const acts = runningOrder(awards, videos);
    const show = new Show(
      acts,
      (act, winners) =>
        openScene(act, {
          host: this.stage().nativeElement,
          acts,
          winners,
          sound: this.sound,
          clips: this.clips,
          still: prefersReducedMotion(),
        }),
      this.presenter,
    );
    show.resume(position!);
    this.show.set(show);
    this.stayAwake();
  }

  protected press(event: KeyboardEvent): void {
    const show = this.show();
    if (!show || event.ctrlKey || event.metaKey || event.altKey) return;
    // PageUp and PageDown are the buttons of a presentation remote.
    const actions: Record<string, () => unknown> = {
      ArrowRight: () => show.next(),
      ' ': () => show.next(),
      PageDown: () => show.next(),
      ArrowLeft: () => show.back(),
      PageUp: () => show.back(),
      f: () => this.toggleFullscreen(),
      m: () => this.sound.toggle(),
    };
    const action = actions[event.key.length === 1 ? event.key.toLowerCase() : event.key];
    if (!action) return;
    event.preventDefault();
    if (!event.repeat) action();
  }

  /** The stage always measures the same and is scaled to the window. */
  protected resize(): void {
    const scale = Math.min(innerWidth / WIDTH, innerHeight / HEIGHT);
    this.stage().nativeElement.style.scale = String(scale);
  }

  /** Nobody touches the mouse for a while, and the screen must not turn off. */
  protected stayAwake(): void {
    if (!this.show() || document.visibilityState !== 'visible') return;
    navigator.wakeLock?.request('screen').catch(() => undefined);
  }

  private toggleFullscreen(): void {
    const change = document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen();
    change.catch(() => undefined);
  }
}
