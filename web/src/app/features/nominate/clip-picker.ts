import { Component, computed, inject, input, resource, signal } from '@angular/core';
import { errorMessage } from '../../core/error-messages';
import { ClipReader } from '../../data/clips';
import { Clip, NominationRules, NominationStep } from '../../data/models';
import { ClipPlayer } from '../../shared/clip-player';
import { Notice } from '../../shared/notice';
import { ClipForm } from './clip-form';
import { isFull, NominateStore } from './nominate-store';
import { syncChoices } from '../../shared/sync-choices';

/** Chooses clips of a category, or sends more. */
@Component({
  selector: 'app-clip-picker',
  imports: [ClipForm, ClipPlayer, Notice],
  template: `
    @if (clips.hasValue()) {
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
                    type="checkbox"
                    [value]="clip.id"
                    [checked]="step().chosen_ids.includes(clip.id)"
                    [disabled]="full() && !step().chosen_ids.includes(clip.id)"
                    (change)="choose(clip, $event, group)"
                  />
                  <span class="font-semibold">
                    {{ step().chosen_ids.includes(clip.id) ? 'Nominado' : 'Nominar' }}
                    <span class="sr-only">«{{ clip.title }}»</span>
                  </span>
                </label>
                @if (clip.mine) {
                  <p>Lo mandaste tú.</p>
                }
              </li>
            }
          </ul>
        </fieldset>
      } @else {
        <p class="text-lg">Todavía no hay clips aprobados aquí.</p>
      }

      @if (waiting().length) {
        <ul class="mt-8 flex flex-col gap-2">
          @for (clip of waiting(); track clip.id) {
            <li class="wrap-anywhere">
              <strong>Mandaste «{{ clip.title }}».</strong> Falta que un admin lo apruebe para que
              salga aquí.
            </li>
          }
        </ul>
      }
      @if (sending()) {
        <app-clip-form
          class="mt-8 block"
          [category]="step().category_id"
          [rules]="rules()"
          [nominates]="!full()"
          (closed)="close()"
        />
      } @else if (mine() < rules().clips_per_category) {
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
  private readonly store = inject(NominateStore);

  readonly step = input.required<NominationStep>();
  readonly rules = input.required<NominationRules>();
  protected readonly full = computed(() => isFull(this.step(), this.rules()));

  protected readonly clips = resource({
    params: () => this.step().category_id,
    loader: ({ params: category }) => this.reader.inCategory(category),
  });
  protected readonly error = computed(() => {
    const error = this.clips.error();
    return error ? errorMessage(error) : null;
  });
  protected readonly shown = this.withStatus('approved');
  /** One's own that nobody has reviewed: they do not compete yet. */
  protected readonly waiting = this.withStatus('pending');
  /** How many of these are one's own. */
  protected readonly mine = computed(
    () => [...this.shown(), ...this.waiting()].filter((clip) => clip.mine).length,
  );

  protected readonly playing = signal<string | null>(null);
  protected readonly sending = signal(false);

  /** One per clip: the player only has to know how to get its file. */
  private readonly loaders = new Map<string, () => Promise<string>>();
  protected loader({ path }: Clip): () => Promise<string> {
    const key = path ?? '';
    if (!this.loaders.has(key)) this.loaders.set(key, () => this.reader.url(key));
    return this.loaders.get(key)!;
  }

  protected async choose(clip: Clip, event: Event, group: HTMLElement): Promise<void> {
    const { checked } = event.target as HTMLInputElement;
    await this.store.setClip(this.step().category_id, clip, checked);
    syncChoices(group, this.step().chosen_ids);
    if (this.store.choices.failure()) this.clips.reload(); // it may be gone
  }

  protected close(): void {
    this.sending.set(false);
    this.clips.reload();
  }

  private withStatus(status: Clip['status']) {
    return computed(() =>
      this.clips.hasValue() ? this.clips.value().filter((clip) => clip.status === status) : [],
    );
  }
}
