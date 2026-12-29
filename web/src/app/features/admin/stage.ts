import { Component, computed, inject } from '@angular/core';
import { EditionStore } from '../../core/edition-store';
import { formatDate, timeLeft } from '../../core/time';
import { Cut } from './cut';
import { DeadlineForm } from './deadline-form';
import { LoadState } from './load-state';
import { NewEdition } from './new-edition';

@Component({
  selector: 'app-stage',
  imports: [Cut, DeadlineForm, LoadState, NewEdition],
  template: `
    <h1 class="mb-6 text-5xl md:text-6xl">Etapa</h1>
    @if (editions.error() || !editions.loaded()) {
      <app-load-state [error]="editions.error()" (retry)="editions.reload()" />
    } @else if (editions.current(); as current) {
      <div class="grid gap-x-14 gap-y-12 lg:grid-cols-2">
        <section class="flex flex-col gap-5">
          <div>
            <h2 class="text-3xl">Milky Awards {{ editions.edition()?.year }}</h2>
            <p class="mt-2 text-lg">
              Vamos por {{ current.stage.title }}. <strong>{{ state() }}</strong>
            </p>
          </div>
          @if (current.stage.deadline) {
            <app-deadline-form [open]="current.open" (moved)="editions.reload()" />
          }
        </section>
        @if (current.stage.id === 'categories') {
          <app-cut [open]="current.open" (closed)="editions.reload()" />
        }
      </div>
    } @else {
      <p class="mb-6 max-w-[46ch] text-lg">
        No hay premios en marcha. Al abrirlos, el grupo empieza a sugerir y apoyar categorías.
      </p>
      <app-new-edition (opened)="editions.reload()" />
    }
  `,
})
export class Stage {
  protected readonly editions = inject(EditionStore);

  protected readonly state = computed(() => {
    const current = this.editions.current();
    if (!current?.closesAt) return '';
    const date = formatDate(current.closesAt);
    return current.open
      ? `Cierra en ${timeLeft(current.msLeft)}, el ${date}.`
      : `Cerrada desde el ${date}.`;
  });

  constructor() {
    void this.editions.reload();
  }
}
