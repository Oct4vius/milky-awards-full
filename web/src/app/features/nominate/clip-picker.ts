import { Component, computed, inject, input, resource, signal } from '@angular/core';
import { Action } from '../../core/action';
import { errorMessage } from '../../core/error-messages';
import { ClipReader } from '../../data/clips';
import { Clip, NominationStep } from '../../data/models';
import { NominationReader } from '../../data/nominations';
import { ClipPlayer } from '../../shared/clip-player';
import { ConfirmButton } from '../../shared/confirm-button';
import { Notice } from '../../shared/notice';
import { ClipForm } from './clip-form';
import { NominateStore } from './nominate-store';
import { syncRadios } from './sync-radios';

/** Chooses one of the clips of a category, or sends more. */
@Component({
  selector: 'app-clip-picker',
  imports: [ClipForm, ClipPlayer, ConfirmButton, Notice],
  template: `
    @if (loaded(); as loaded) {
      @if (shown().length) {
        <fieldset #group>
          <legend class="sr-only">{{ step().title }}</legend>
          <ul class="grid gap-x-6 gap-y-8 sm:grid-cols-2">
            @for (clip of shown(); track clip.id) {
              <li class="flex min-w-0 flex-col gap-3">
                <app-clip-player
                  [title]="clip.title"
                  [youtubeId]="clip.youtube_id"
                  [load]="loader(clip)"
                  [playing]="playing() === clip.id"
                  (playingChange)="playing.set($event ? clip.id : null)"
                />
                <h2 class="font-sans text-lg leading-tight font-bold wrap-anywhere">
                  {{ clip.title }}
                </h2>
                <label class="choice self-start px-5!">
                  <input
                    class="sr-only"
                    type="radio"
                    name="clip"
                    [value]="clip.id"
                    [checked]="clip.id === step().clip_id"
                    (change)="choose(clip, group)"
                  />
                  <span class="font-semibold">
                    {{ clip.id === step().clip_id ? 'Nominado' : 'Nominar' }}
                    <span class="sr-only">«{{ clip.title }}»</span>
                  </span>
                </label>
                @if (clip.mine) {
                  <p>
                    Lo mandaste tú.
                    @if (clip.status === 'pending') {
                      Falta que un admin lo mire.
                    }
                  </p>
                  @if (clip.status === 'pending') {
                    <app-confirm-button
                      label="Quitar"
                      [question]="'¿Quitar «' + clip.title + '»? Se borra.'"
                      confirmLabel="Sí, quitar"
                      [disabled]="action.running()"
                      (confirmed)="withdraw(clip)"
                    />
                  }
                }
              </li>
            }
          </ul>
        </fieldset>
      } @else {
        <p class="text-lg">Nadie ha mandado un clip aquí. Manda tú el primero.</p>
      }

      @if (action.error(); as message) {
        <app-notice class="mt-6">{{ message }}</app-notice>
      }
      @if (sending()) {
        <app-clip-form
          class="mt-8 block"
          [category]="step().category_id"
          [rules]="loaded.rules"
          [nominates]="!step().clip_id"
          (closed)="close()"
        />
      } @else if (mine() < loaded.rules.clips_per_category) {
        <button class="btn btn-outline mt-8" type="button" (click)="sending.set(true)">
          {{ mine() ? 'Mandar otro clip' : 'Mandar un clip' }}
        </button>
      } @else {
        <p class="mt-8 font-semibold">Ya mandaste {{ mine() }} clips aquí, que es el tope.</p>
      }
    } @else if (error(); as message) {
      <app-notice>
        <span>{{ message }}</span>
        <button class="link" type="button" (click)="clips.reload()">Probar otra vez</button>
      </app-notice>
    } @else {
      <p class="text-faint" role="status">Sirviendo la leche…</p>
    }
  `,
})
export class ClipPicker {
  private readonly reader = inject(ClipReader);
  private readonly nominations = inject(NominationReader);
  private readonly store = inject(NominateStore);

  readonly step = input.required<NominationStep>();

  protected readonly clips = resource({
    params: () => this.step().category_id,
    loader: async ({ params: category }) => {
      const [clips, rules] = await Promise.all([
        this.reader.inCategory(category),
        this.nominations.rules(),
      ]);
      return { clips, rules };
    },
  });
  protected readonly loaded = computed(() =>
    this.clips.hasValue() ? this.clips.value() : undefined,
  );
  protected readonly error = computed(() => {
    const error = this.clips.error();
    return error ? errorMessage(error) : null;
  });
  protected readonly shown = computed(
    () => this.loaded()?.clips.filter((clip) => clip.status !== 'rejected') ?? [],
  );
  /** How many of these are one's own. */
  protected readonly mine = computed(() => this.shown().filter((clip) => clip.mine).length);

  protected readonly action = new Action();

  protected readonly playing = signal<string | null>(null);
  protected readonly sending = signal(false);

  /** One per clip: the player only has to know how to get its file. */
  private readonly loaders = new Map<string, () => Promise<string>>();
  protected loader({ path }: Clip): () => Promise<string> {
    const key = path ?? '';
    if (!this.loaders.has(key)) this.loaders.set(key, () => this.reader.url(key));
    return this.loaders.get(key)!;
  }

  protected async choose(clip: Clip, group: HTMLElement): Promise<void> {
    await this.store.chooseClip(this.step().category_id, clip);
    syncRadios(group, this.step().clip_id);
    if (this.store.failure()) this.clips.reload(); // it may be gone
  }

  protected async withdraw(clip: Clip): Promise<void> {
    await this.action.run(() => this.store.withdrawClip(this.step().category_id, clip));
    this.clips.reload();
  }

  protected close(): void {
    this.sending.set(false);
    this.clips.reload();
  }
}
