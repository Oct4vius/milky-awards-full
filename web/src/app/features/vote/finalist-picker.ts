import { Component, computed, input, signal } from '@angular/core';
import { Ballot, Finalist } from '../../data/models';
import { Avatar } from '../../shared/avatar';
import { syncChoices } from '../../shared/sync-choices';
import { FinalistClip } from './finalist-clip';

/** The finalists of a category, to choose one: people, or clips to watch first. */
@Component({
  selector: 'app-finalist-picker',
  imports: [Avatar, FinalistClip],
  template: `
    <fieldset #group>
      <legend class="sr-only">{{ ballot().title }}</legend>
      @if (ballot().kind === 'person') {
        <div class="grid gap-3 sm:grid-cols-2">
          @for (person of ballot().finalists; track person.id) {
            <label class="choice gap-4! py-3! pl-4!">
              <input
                class="sr-only"
                type="radio"
                name="finalist"
                [value]="person.id"
                [checked]="person.id === ballot().finalist_id"
                [disabled]="person.mine"
                (change)="choose(person, group)"
              />
              <app-avatar
                class="size-14! text-2xl"
                [name]="person.name"
                [url]="person.avatar_url"
              />
              <span class="min-w-0 text-xl leading-tight font-semibold wrap-anywhere">{{
                person.name
              }}</span>
            </label>
          }
        </div>
        @if (competing()) {
          <p class="mt-4 font-semibold">Tú también compites, pero por ti no puedes votar.</p>
        }
      } @else {
        <ul class="grid gap-x-6 gap-y-8 sm:grid-cols-2">
          @for (clip of ballot().finalists; track clip.id) {
            <li class="flex min-w-0 flex-col gap-3">
              <app-finalist-clip
                [clip]="clip"
                [playing]="playing() === clip.id"
                (playingChange)="playing.set($event ? clip.id : null)"
              />
              <h2 class="font-sans text-lg leading-tight font-bold wrap-anywhere">
                {{ clip.name }}
              </h2>
              <label class="choice self-start px-5!">
                <input
                  class="sr-only"
                  type="radio"
                  name="finalist"
                  [value]="clip.id"
                  [checked]="clip.id === ballot().finalist_id"
                  (change)="choose(clip, group)"
                />
                <span class="font-semibold">
                  {{ clip.id === ballot().finalist_id ? 'Tu voto' : 'Votar' }}
                  <span class="sr-only">«{{ clip.name }}»</span>
                </span>
              </label>
              @if (clip.mine) {
                <p>Lo mandaste tú.</p>
              }
            </li>
          }
        </ul>
      }
    </fieldset>
  `,
})
export class FinalistPicker {
  readonly ballot = input.required<Ballot>();
  readonly vote = input.required<(category: string, finalist: string) => Promise<void>>();

  protected readonly competing = computed(() => this.ballot().finalists.some(({ mine }) => mine));
  /** One at a time. */
  protected readonly playing = signal<string | null>(null);

  protected async choose({ id }: Finalist, group: HTMLElement): Promise<void> {
    await this.vote()(this.ballot().category_id, id);
    const chosen = this.ballot().finalist_id;
    syncChoices(group, chosen ? [chosen] : []);
  }
}
