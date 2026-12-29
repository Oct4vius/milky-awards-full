import { Component, computed, inject } from '@angular/core';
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
import { Rehearse } from './rehearse';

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
    Rehearse,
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
          <app-rehearse class="mt-6" />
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
      <app-rehearse class="mt-14" />
    }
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
