import { Component, computed, input, linkedSignal } from '@angular/core';

/** Someone's photo, or their initial if there is none or it does not load. */
@Component({
  selector: 'app-avatar',
  host: {
    class:
      'inline-grid size-9 shrink-0 place-items-center overflow-hidden rounded-full bg-spot font-display text-milk',
    'aria-hidden': 'true',
  },
  template: `
    @if (photo(); as url) {
      <img class="size-full object-cover" [src]="url" alt="" (error)="photo.set(null)" />
    } @else {
      {{ initial() }}
    }
  `,
})
export class Avatar {
  readonly name = input.required<string>();
  readonly url = input<string | null>(null);

  protected readonly photo = linkedSignal(() => this.url());
  protected readonly initial = computed(() => [...this.name().trim()][0]?.toLocaleUpperCase('es'));
}
