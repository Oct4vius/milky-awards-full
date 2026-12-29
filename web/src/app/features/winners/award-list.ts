import { Component, inject, input } from '@angular/core';
import { ClipReader } from '../../data/clips';
import { WinnersOfYear } from '../../data/gala';
import { Avatar } from '../../shared/avatar';
import { ClipPlayer } from '../../shared/clip-player';

/** The awards of one year, with whoever won them. */
@Component({
  selector: 'app-award-list',
  imports: [Avatar, ClipPlayer],
  template: `
    <ul class="grid gap-x-12 gap-y-10 sm:grid-cols-2 xl:grid-cols-3">
      @for (award of awards(); track award.id) {
        <li>
          <h3 class="text-lg font-semibold text-faint">{{ award.title }}</h3>
          @for (winner of award.winners; track $index) {
            @if (award.kind === 'moment') {
              <p class="mt-1 mb-2 font-display text-2xl leading-tight wrap-anywhere">
                {{ winner.name }}
              </p>
              <app-clip-player
                [title]="winner.name"
                [youtubeId]="winner.youtube_id"
                [load]="loader(winner.path)"
              />
            } @else {
              <p class="mt-2 flex items-center gap-3 font-display text-3xl leading-tight">
                <app-avatar class="size-12!" [name]="winner.name" [url]="winner.avatar_url" />
                <span class="min-w-0 wrap-anywhere">{{ winner.name }}</span>
              </p>
            }
          } @empty {
            <p class="mt-2 font-display text-2xl leading-tight">Nadie. Se secó la leche.</p>
          }
        </li>
      }
    </ul>
  `,
})
export class AwardList {
  private readonly clips = inject(ClipReader);

  readonly awards = input.required<WinnersOfYear['awards']>();

  private readonly loaders = new Map<string | null, () => Promise<string>>();

  /** The same function every time, or the player would think that the clip changed. */
  protected loader(path: string | null): () => Promise<string> {
    let loader = this.loaders.get(path);
    if (!loader) this.loaders.set(path, (loader = () => this.clips.url(path!)));
    return loader;
  }
}
