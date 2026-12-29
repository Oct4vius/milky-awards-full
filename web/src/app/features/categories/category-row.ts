import { Component, computed, input } from '@angular/core';
import { Category } from '../../data/models';

const KINDS = { person: 'De persona', moment: 'De momento' };

/** A category in a list. What can be done with it goes inside. */
@Component({
  selector: 'li[app-category-row]',
  host: { class: 'flex gap-4 py-5' },
  styles: `
    .spot {
      border-radius: 46% 54% 42% 58% / 57% 44% 56% 43%;
      transition:
        background-color 160ms ease,
        color 160ms ease;
    }
    :host(:nth-child(2n)) .spot {
      border-radius: 58% 42% 55% 45% / 45% 58% 42% 55%;
    }
    :host(:nth-child(3n)) .spot {
      border-radius: 43% 57% 60% 40% / 52% 40% 60% 48%;
    }
  `,
  template: `
    @if (category().origin === 'optional' && category().kind) {
      <p class="w-16 shrink-0 text-center">
        <span
          class="spot grid h-14 place-items-center font-display text-2xl tabular-nums"
          [class]="category().supported_by_me ? 'bg-snout text-spot' : 'bg-spot text-milk'"
          >{{ category().supports }}</span
        >
        <span class="text-sm text-faint">{{ category().supports === 1 ? 'apoyo' : 'apoyos' }}</span>
      </p>
    }
    <div
      class="flex min-w-0 grow flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6"
    >
      <div class="max-w-full min-w-0">
        <h3 class="text-xl leading-tight font-bold wrap-anywhere">{{ category().title }}</h3>
        @if (category().description; as description) {
          <p class="mt-1 wrap-anywhere">{{ description }}</p>
        }
        @if (kind(); as kind) {
          <p class="mt-1 text-faint">{{ kind }}</p>
        }
      </div>
      <ng-content />
    </div>
  `,
})
export class CategoryRow {
  readonly category = input.required<Category>();
  protected readonly kind = computed(() => {
    const kind = this.category().kind;
    return kind && KINDS[kind];
  });
}
