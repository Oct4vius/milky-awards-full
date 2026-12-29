import { Component, computed, inject, resource } from '@angular/core';
import { errorMessage } from '../../core/error-messages';
import { WinnersReader } from '../../data/gala';
import { Notice } from '../../shared/notice';
import { AwardList } from './award-list';

/** Every gala so far, latest first. */
@Component({
  selector: 'app-winners',
  imports: [AwardList, Notice],
  host: { class: 'flex flex-col gap-14 px-5 pt-4 pb-20 sm:px-10 lg:px-20' },
  template: `
    <h1 class="text-5xl md:text-7xl">Palmarés</h1>
    @if (error(); as message) {
      <app-notice>
        <span>{{ message }}</span>
        <button class="link" type="button" (click)="years.reload()">Probar otra vez</button>
      </app-notice>
    } @else if (!years.hasValue()) {
      <p class="text-faint" role="status">Sirviendo la leche…</p>
    } @else {
      @for (year of years.value(); track year.year) {
        <section>
          <h2 class="mb-6 text-3xl md:text-4xl">Milky Awards {{ year.year }}</h2>
          <app-award-list [awards]="year.awards" />
        </section>
      } @empty {
        <p class="max-w-[40ch] text-lg">
          Aquí van a salir los ganadores cuando termine la primera gala.
        </p>
      }
    }
  `,
})
export class Winners {
  private readonly reader = inject(WinnersReader);

  protected readonly years = resource({ loader: () => this.reader.list() });
  protected readonly error = computed(() => {
    const error = this.years.error();
    return error ? errorMessage(error) : null;
  });
}
