import {
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  output,
  resource,
  signal,
} from '@angular/core';
import { form, FormField, submit } from '@angular/forms/signals';
import { Action } from '../../core/action';
import { AppError } from '../../data/app-error';
import { NominationRules, VideoFile } from '../../data/models';
import { NominationReader } from '../../data/nominations';
import { MilkBar } from '../../shared/milk-bar';
import { Notice } from '../../shared/notice';
import { NominateStore } from './nominate-store';
import { readVideo } from './read-video';

/** Sends a clip of one's own, as a file or a YouTube link. */
@Component({
  selector: 'app-clip-form',
  imports: [FormField, MilkBar, Notice],
  template: `
    <form class="flex max-w-xl flex-col gap-5" novalidate (submit)="send($event)">
      <div>
        <label class="mb-1 block font-semibold" for="clip-title">Título</label>
        <input id="clip-title" class="field" autocomplete="off" [formField]="fields.title" />
      </div>
      <fieldset>
        <legend class="mb-2 font-semibold">¿De dónde sale?</legend>
        <div class="flex flex-wrap gap-3">
          <label class="choice px-5!">
            <input class="sr-only" type="radio" value="file" [formField]="fields.source" />
            <span class="font-semibold">Un video tuyo</span>
          </label>
          <label class="choice px-5!">
            <input class="sr-only" type="radio" value="link" [formField]="fields.source" />
            <span class="font-semibold">Enlace de YouTube</span>
          </label>
        </div>
      </fieldset>
      @if (model().source === 'file') {
        <div>
          <label class="mb-1 block font-semibold" for="clip-file">Escoge el video</label>
          <input
            id="clip-file"
            class="field"
            type="file"
            aria-describedby="clip-file-hint"
            [accept]="rules.value()?.clip_types?.join(',') ?? ''"
            [disabled]="action.running()"
            (change)="pick($event)"
          />
          <p id="clip-file-hint" class="mt-1">{{ limits() }}</p>
        </div>
      } @else {
        <div>
          <label class="mb-1 block font-semibold" for="clip-link">Pega el enlace</label>
          <input
            id="clip-link"
            class="field"
            type="url"
            autocomplete="off"
            placeholder="https://youtu.be/…"
            [formField]="fields.link"
          />
        </div>
      }
      <p>
        Mandarlo lo nomina. <strong>Los admins verán que lo mandaste tú</strong>; el resto del
        grupo, no.
      </p>
      @if (action.error(); as message) {
        <app-notice>{{ message }}</app-notice>
      }
      @if (uploading()) {
        <div>
          <p class="mb-1 font-semibold" role="status">
            Subiendo… {{ percent() }} %. No te vayas hasta que termine.
          </p>
          <app-milk-bar [part]="uploaded() ?? 0" />
        </div>
      }
      <div class="flex flex-wrap gap-3">
        <button class="btn" [disabled]="action.running()">Mandar</button>
        <button
          class="btn btn-outline"
          type="button"
          [disabled]="action.running()"
          (click)="closed.emit()"
        >
          Cancelar
        </button>
      </div>
    </form>
  `,
})
export class ClipForm {
  private readonly store = inject(NominateStore);
  private readonly reader = inject(NominationReader);
  private readonly page = inject(DestroyRef);

  /** Its category. */
  readonly category = input.required<string>();
  /** The clip was sent, or the person changed their mind. */
  readonly closed = output<void>();

  protected readonly action = new Action();
  protected readonly rules = resource({ loader: () => this.reader.rules() });
  protected readonly model = signal({ title: '', source: 'file', link: '' });
  protected readonly fields = form(this.model);
  private video: VideoFile | null = null;

  /** How much of the file is uploaded, from 0 to 1. Null if nothing is being uploaded. */
  protected readonly uploaded = signal<number | null>(null);
  protected readonly uploading = computed(() => this.uploaded() !== null);
  protected readonly percent = computed(() => Math.round((this.uploaded() ?? 0) * 100));
  protected readonly limits = computed(() => {
    const rules = this.rules.value();
    return rules && describeLimits(rules);
  });

  protected async pick(event: Event): Promise<void> {
    const file = (event.target as HTMLInputElement).files?.[0];
    this.video = null;
    if (!file) return;
    await this.action.run(async () => {
      this.video = await readVideo(file, this.rules.value() ?? (await this.reader.rules()));
    });
  }

  protected async send(event: Event): Promise<void> {
    event.preventDefault();
    await submit(this.fields, async () => {
      const sent = await this.action.run(() => this.deliver());
      if (this.page.destroyed) return; // the upload went on in another category
      if (sent) this.closed.emit();
      this.uploaded.set(null);
    });
  }

  private async deliver(): Promise<void> {
    const { title, source, link } = this.model();
    if (source === 'link') return this.store.sendLink(this.category(), title, link);
    if (!this.video) throw new AppError('video_required');
    const progress = (part: number) => this.uploaded.set(part);
    return this.store.sendFile(this.category(), title, this.video, progress);
  }
}

/** For example, "MP4 o WEBM, hasta 20 MB y 45 segundos." */
function describeLimits(rules: NominationRules): string {
  const types = rules.clip_types.map((type) => type.split('/')[1].toUpperCase()).join(' o ');
  const megabytes = Math.floor(rules.clip_max_bytes / 1024 / 1024);
  return `${types}, hasta ${megabytes} MB y ${rules.clip_max_seconds} segundos.`;
}
