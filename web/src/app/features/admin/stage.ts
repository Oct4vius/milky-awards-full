import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EditionStore } from '../../core/edition-store';
import { Session } from '../../core/session';
import { formatDate, timeLeft } from '../../core/time';
import { CloseNominations } from './close-nominations';
import { CloseVoting } from './close-voting';
import { Cut } from './cut';
import { DeadlineForm } from './deadline-form';
import { DeleteEdition } from './delete-edition';
import { GalaDesk } from './gala-desk';
import { LoadState } from './load-state';
import { NewEdition } from './new-edition';

@Component({
  selector: 'app-stage',
  imports: [
    CloseNominations,
    CloseVoting,
    Cut,
    DeadlineForm,
    DeleteEdition,
    GalaDesk,
    LoadState,
    NewEdition,
    RouterLink,
  ],
  template: `
    <h1 class="mb-6 text-5xl md:text-6xl">Etapa</h1>
    @if (editions.error() || !editions.loaded()) {
      <app-load-state [error]="editions.error()" (retry)="editions.reload()" />
    } @else if (editions.current(); as current) {
      <div class="grid gap-x-14 gap-y-12 lg:grid-cols-2">
        <section class="flex flex-col gap-5">
          <div>
            <h2 class="text-3xl">Milky Awards {{ editions.edition()?.year }}</h2>
            <p class="mt-2 text-lg">Vamos por {{ current.stage.title }}</p>
            @if (deadline(); as deadline) {
              <p>
                <strong class="block text-lg">{{ deadline.state }}</strong>
                <span class="text-faint">{{ deadline.date }}</span>
              </p>
            }
          </div>
          @if (current.stage.deadline) {
            <app-deadline-form [open]="current.open" (moved)="editions.reload()" />
          }
          @if (canDelete() && editions.edition(); as edition) {
            <app-delete-edition class="mt-6" [edition]="edition" (deleted)="editions.reload()" />
          }
        </section>
        @if (current.stage.id === 'categories') {
          <app-cut [open]="current.open" (closed)="editions.reload()" />
        } @else if (current.stage.id === 'nominations') {
          <app-close-nominations [open]="current.open" (closed)="editions.reload()" />
        } @else if (current.stage.id === 'voting') {
          <app-close-voting [open]="current.open" (closed)="editions.reload()" />
        } @else if (current.stage.id === 'gala') {
          <app-gala-desk (closed)="editions.reload()" />
        }
      </div>
    } @else {
      <p class="mb-6 max-w-[46ch] text-lg">
        No hay premios en marcha. Al abrirlos, el grupo empieza a sugerir y apoyar categorías.
      </p>
      <app-new-edition (opened)="editions.reload()" />
    }
    <section class="mt-14 max-w-[46ch]">
      <h2 class="text-3xl">Ensayar la gala</h2>
      <p class="mt-2">
        Con premios inventados. Sirve para practicar y para probar el sonido por Discord cuando
        quieras.
      </p>
      <a class="btn btn-outline mt-4" routerLink="/gala/ensayo">Ensayar</a>
    </section>
  `,
})
export class Stage {
  protected readonly editions = inject(EditionStore);
  private readonly session = inject(Session);

  protected readonly canDelete = computed(
    () =>
      this.session.member()?.is_owner === true &&
      this.editions.current()?.stage.id === 'categories',
  );

  protected readonly deadline = computed(() => {
    const current = this.editions.current();
    if (!current?.closesAt) return null;
    return {
      state: current.open ? `Cierra en ${timeLeft(current.msLeft)}` : 'Cerrada',
      date: formatDate(current.closesAt),
    };
  });

  constructor() {
    void this.editions.reload();
  }
}
