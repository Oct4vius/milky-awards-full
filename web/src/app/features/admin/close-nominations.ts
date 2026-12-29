import { Component, computed, inject, input, output, resource, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Action } from '../../core/action';
import { STAGES } from '../../core/stages';
import { NominationCloser } from '../../data/editions';
import { ConfirmButton } from '../../shared/confirm-button';
import { DateField } from '../../shared/date-field';
import { Notice } from '../../shared/notice';
import { LoadState } from './load-state';

/** End of the second stage: what each category lacks, and the step to the vote. */
@Component({
  selector: 'app-close-nominations',
  imports: [ConfirmButton, DateField, LoadState, Notice, RouterLink],
  host: { class: 'flex flex-col gap-10' },
  template: `
    @if (!categories.hasValue()) {
      <app-load-state [error]="categories.error()" (retry)="categories.reload()" />
    } @else {
      <section>
        <h2 class="text-3xl">{{ open() ? 'Cómo va cada categoría' : 'Así quedó' }}</h2>
        <p class="mt-2">Quién va ganando no lo ve nadie, ni los admins.</p>
        <ul class="mt-3 divide-y-2 divide-spot">
          @for (category of categories.value(); track category.category_id) {
            <li class="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 py-3">
              <div class="min-w-0">
                <h3 class="text-lg leading-tight font-bold wrap-anywhere">{{ category.title }}</h3>
                <p>
                  {{ category.enough ? 'Tiene con qué competir' : 'Le faltan candidatos' }}
                </p>
                @if (category.pending_clips; as count) {
                  <a class="link" routerLink="/admin/clips"
                    >{{ count }} {{ count === 1 ? 'clip' : 'clips' }} por revisar</a
                  >
                }
              </div>
              @if (!open() && !category.enough && !category.pending_clips) {
                <app-confirm-button
                  label="Sacar"
                  [question]="'¿Sacar ' + category.title + '? Este año no se premia.'"
                  confirmLabel="Sí, sacar"
                  [disabled]="action.running()"
                  (confirmed)="drop(category.category_id)"
                />
              }
            </li>
          } @empty {
            <li class="py-3 text-lg">No queda ninguna categoría.</li>
          }
        </ul>
      </section>

      @if (action.error(); as message) {
        <app-notice>{{ message }}</app-notice>
      }
      @if (!open()) {
        @if (pending()) {
          <p class="text-lg font-semibold">Para seguir, revisa primero los clips que faltan.</p>
        } @else if (lacking()) {
          <p class="text-lg font-semibold">
            Hay categorías sin candidatos suficientes. Sácalas o alarga la etapa.
          </p>
        } @else if (categories.value().length) {
          <section class="flex max-w-md flex-col gap-4">
            <h2 class="text-3xl">Siguiente etapa</h2>
            @if (!next.action) {
              <p class="font-semibold">
                Ojo: la votación todavía no está hecha en la web. Si pasas ahora, el grupo se queda
                esperando.
              </p>
            }
            <app-date-field [label]="'Cierre de ' + next.title" [(value)]="closesAt" />
            <app-confirm-button
              [label]="'Pasar a ' + next.title"
              question="¿Seguro? Los nominados quedan fijos y no se puede volver atrás."
              confirmLabel="Sí, pasar"
              [disabled]="!closesAt() || action.running()"
              (confirmed)="moveOn()"
            />
          </section>
        }
      }
    }
  `,
})
export class CloseNominations {
  private readonly closer = inject(NominationCloser);

  readonly open = input.required<boolean>();
  readonly closed = output<void>();

  protected readonly next = STAGES[2];
  protected readonly action = new Action();
  protected readonly closesAt = signal<Date | null>(null);

  /** Asked again when the stage closes, since that fixes the result. */
  protected readonly categories = resource({
    params: () => ({ open: this.open() }),
    loader: () => this.closer.status(),
  });
  protected readonly pending = computed(() =>
    this.categories.value()?.some((category) => category.pending_clips),
  );
  protected readonly lacking = computed(() =>
    this.categories.value()?.some((category) => !category.enough),
  );

  protected async drop(id: string): Promise<void> {
    await this.action.run(() => this.closer.dropCategory(id));
    this.categories.reload();
  }

  protected async moveOn(): Promise<void> {
    const closesAt = this.closesAt();
    if (!closesAt) return;
    if (await this.action.run(() => this.closer.close(closesAt))) this.closed.emit();
    else this.categories.reload(); // what was on screen may no longer be true
  }
}
