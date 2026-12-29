import { Component, inject, input, output, resource } from '@angular/core';
import { Action } from '../../core/action';
import { STAGES } from '../../core/stages';
import { VotingCloser } from '../../data/editions';
import { ConfirmButton } from '../../shared/confirm-button';
import { Notice } from '../../shared/notice';
import { LoadState } from './load-state';

/** End of the third stage: how many people are done, and the step to the gala. */
@Component({
  selector: 'app-close-voting',
  imports: [ConfirmButton, LoadState, Notice],
  host: { class: 'flex flex-col gap-10' },
  template: `
    @if (!status.hasValue()) {
      <app-load-state [error]="status.error()" (retry)="status.reload()" />
    } @else {
      <section>
        <h2 class="text-3xl">{{ open() ? 'Cómo va la votación' : 'Así quedó' }}</h2>
        <p class="mt-3 text-lg font-semibold">
          Terminaron {{ status.value().finished }} de {{ status.value().voters }}.
        </p>
        <p class="mt-1">Quiénes son y por quién votaron no lo ve nadie, ni los admins.</p>
      </section>

      @if (!open()) {
        <section class="flex max-w-md flex-col gap-4">
          <h2 class="text-3xl">Siguiente etapa</h2>
          @if (!next.action) {
            <p class="font-semibold">
              Ojo: la gala todavía no está hecha en la web. Si pasas ahora, el grupo se queda
              esperando.
            </p>
          }
          @if (action.error(); as message) {
            <app-notice>{{ message }}</app-notice>
          }
          <app-confirm-button
            [label]="'Pasar a ' + next.title"
            question="¿Seguro? Ya nadie podrá votar y no se puede volver atrás."
            confirmLabel="Sí, pasar"
            [disabled]="action.running()"
            (confirmed)="moveOn()"
          />
        </section>
      }
    }
  `,
})
export class CloseVoting {
  private readonly closer = inject(VotingCloser);

  readonly open = input.required<boolean>();
  readonly closed = output<void>();

  protected readonly next = STAGES[3];
  protected readonly action = new Action();
  /** Asked again when the stage closes, since that fixes the result. */
  protected readonly status = resource({
    params: () => ({ open: this.open() }),
    loader: () => this.closer.status(),
  });

  protected async moveOn(): Promise<void> {
    if (await this.action.run(() => this.closer.close())) this.closed.emit();
  }
}
