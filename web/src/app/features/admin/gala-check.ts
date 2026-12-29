import { Component, DestroyRef, inject, input, signal } from '@angular/core';
import { STAGES } from '../../core/stages';
import { ClipReader } from '../../data/clips';
import { Award, GalaVideo } from '../../data/gala';
import { Notice } from '../../shared/notice';
import { Sound } from '../gala/sound/sound';

interface Playable {
  name: string;
  path: string | null;
  youtube_id: string | null;
}

/** Before going on stage: plays a fanfare and tries every clip and video of the night. */
@Component({
  selector: 'app-gala-check',
  imports: [Notice],
  host: { class: 'flex flex-col items-start gap-4' },
  template: `
    <h2 class="text-3xl">Antes de empezar</h2>
    <p class="max-w-[46ch]">
      Hazlo en la computadora que va a compartir pantalla. Tiene que sonar una fanfarria.
    </p>
    <button class="btn btn-outline" type="button" [disabled]="checking()" (click)="check()">
      {{ checking() ? 'Comprobando…' : 'Comprobar todo' }}
    </button>
    @if (failed(); as names) {
      @if (names.length) {
        <app-notice>
          <div>
            <p>Esto no abre. Mira si lo borraron o si está privado en YouTube:</p>
            <ul class="mt-1 list-disc pl-5">
              @for (name of names; track $index) {
                <li>{{ name }}</li>
              }
            </ul>
          </div>
        </app-notice>
      } @else {
        <p class="font-semibold" role="status">Todo abre. Si oíste la fanfarria, estás listo.</p>
      }
    }
  `,
})
export class GalaCheck {
  private readonly clips = inject(ClipReader);
  private readonly sound = new Sound();

  readonly awards = input.required<Award[]>();
  readonly videos = input.required<GalaVideo[]>();

  protected readonly checking = signal(false);
  /** Names of what does not open. Null until it is checked. */
  protected readonly failed = signal<string[] | null>(null);

  constructor() {
    inject(DestroyRef).onDestroy(() => this.sound.destroy());
  }

  protected async check(): Promise<void> {
    this.checking.set(true);
    this.failed.set(null);
    void this.sound
      .start()
      .then(() => this.sound.play('fanfare'))
      .catch(() => undefined);
    const all: Playable[] = [
      ...this.videos().map(({ stage, youtubeId }) => ({
        name: `El video de ${STAGES.find(({ id }) => id === stage)?.title}`,
        path: null,
        youtube_id: youtubeId,
      })),
      ...this.awards()
        .filter(({ kind }) => kind === 'moment')
        .flatMap(({ finalists }) => finalists),
    ];
    const results = await Promise.all(all.map((item) => this.opens(item).catch(() => false)));
    this.failed.set(all.filter((_, i) => !results[i]).map(({ name }) => name));
    this.checking.set(false);
  }

  private async opens({ path, youtube_id }: Playable): Promise<boolean> {
    // YouTube tells about any video that can be watched in another page.
    const address = path
      ? await this.clips.url(path)
      : `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://youtu.be/${youtube_id}`)}`;
    // One byte is enough to know that a file is there.
    const response = await fetch(address, path ? { headers: { Range: 'bytes=0-0' } } : undefined);
    return response.ok;
  }
}
