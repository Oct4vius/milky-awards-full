import { Component, input } from '@angular/core';

/** How much is done, as milk filling a tube. Only a picture: say it in words next to it. */
@Component({
  selector: 'app-milk-bar',
  host: { class: 'block h-5 overflow-hidden rounded-full bg-spot p-1', 'aria-hidden': 'true' },
  styles: `
    .milk {
      transition: transform 500ms var(--ease-in-out);
    }
  `,
  template: `
    <div class="h-full overflow-hidden rounded-full">
      <div
        class="milk h-full rounded-full bg-milk"
        [style.transform]="'translateX(' + (part() - 1) * 100 + '%)'"
      ></div>
    </div>
  `,
})
export class MilkBar {
  /** From 0 to 1. */
  readonly part = input.required<number>();
}
