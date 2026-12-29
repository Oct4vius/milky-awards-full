import { Component } from '@angular/core';

/** The outside of the site: a pool of milk on the cow's hide. */
@Component({
  selector: 'app-door',
  host: { class: 'grid min-h-dvh place-items-center p-5' },
  styles: `
    :host {
      background: url('/cow-hide.svg') center / max(104vw, 156dvh) auto var(--color-hide);
    }
    .pool {
      border-radius: 5.5rem 3.5rem 6.5rem 4rem / 4.5rem 5.5rem 4rem 6rem;
    }
  `,
  template: `
    <main
      class="pool flex w-full max-w-xl flex-col items-start gap-6 bg-milk px-8 py-12 sm:px-14 sm:py-16"
    >
      <ng-content />
    </main>
  `,
})
export class Door {}
