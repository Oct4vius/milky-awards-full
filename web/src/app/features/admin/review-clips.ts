import { Component, computed, inject, resource } from '@angular/core';
import { EditionStore } from '../../core/edition-store';
import { ClipAdmin } from '../../data/clips';
import { ClipToReview } from '../../data/models';
import { ClipReviewItem } from './clip-review-item';
import { LoadState } from './load-state';

/** They arrive in the order of the categories. */
function byCategory(clips: ClipToReview[]) {
  const categories = new Map<string, ClipToReview[]>();
  for (const clip of clips) {
    categories.set(clip.category_title, [...(categories.get(clip.category_title) ?? []), clip]);
  }
  return [...categories].map(([title, clips]) => ({ title, clips }));
}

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
            <div class="flex flex-col gap-10">
              @for (category of group.categories; track category.title) {
                <div>
                  <h3 class="mb-4 text-2xl font-bold wrap-anywhere">{{ category.title }}</h3>
                  <ul class="grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
                    @for (clip of category.clips; track clip.id) {
                      <li
                        app-clip-review-item
                        [clip]="clip"
                        [editable]="editable()"
                        (reviewed)="clips.reload()"
                      ></li>
                    }
                  </ul>
                </div>
              } @empty {
                <p class="text-lg">{{ group.none }}</p>
              }
            </div>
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
        categories: byCategory(clips.filter((clip) => clip.status === 'pending')),
      },
      {
        title: 'Aprobados',
        none: 'Todavía no hay ninguno.',
        categories: byCategory(clips.filter((clip) => clip.status === 'approved')),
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
