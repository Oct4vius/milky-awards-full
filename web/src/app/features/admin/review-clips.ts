import { Component, computed, inject, resource } from '@angular/core';
import { EditionStore } from '../../core/edition-store';
import { ClipAdmin } from '../../data/clips';
import { ClipReviewItem } from './clip-review-item';
import { LoadState } from './load-state';

@Component({
  selector: 'app-review-clips',
  imports: [ClipReviewItem, LoadState],
  template: `
    <h1 class="mb-6 text-5xl md:text-6xl">Clips</h1>
    @if (!clips.hasValue() || !editions.loaded()) {
      <app-load-state [error]="clips.error() ?? editions.error()" (retry)="retry()" />
    } @else if (!clips.value().length) {
      <p class="text-lg">Nadie ha mandado clips todavía.</p>
    } @else {
      <div class="flex flex-col gap-12">
        @for (group of groups(); track group.title) {
          <section>
            <h2 class="mb-5 text-3xl">{{ group.title }}</h2>
            <ul class="grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
              @for (clip of group.clips; track clip.id) {
                <li
                  app-clip-review-item
                  [clip]="clip"
                  [editable]="editable()"
                  (reviewed)="clips.reload()"
                ></li>
              }
            </ul>
            @if (!group.clips.length) {
              <p class="text-lg">{{ group.none }}</p>
            }
          </section>
        }
      </div>
    }
  `,
})
export class ReviewClips {
  private readonly admin = inject(ClipAdmin);
  protected readonly editions = inject(EditionStore);

  protected readonly clips = resource({ loader: () => this.admin.toReview() });
  /** Also after the deadline: the stage cannot end with clips waiting. */
  protected readonly editable = computed(() => this.editions.current()?.stage.id === 'nominations');
  protected readonly groups = computed(() => {
    const clips = this.clips.value() ?? [];
    return [
      {
        title: 'Por revisar',
        none: 'No queda ninguno por revisar.',
        clips: clips.filter((clip) => clip.status === 'pending'),
      },
      {
        title: 'Aprobados',
        none: 'Todavía no hay ninguno.',
        clips: clips.filter((clip) => clip.status === 'approved'),
      },
    ];
  });

  constructor() {
    void this.editions.reload();
  }

  protected retry(): void {
    void this.editions.reload();
    this.clips.reload();
  }
}
