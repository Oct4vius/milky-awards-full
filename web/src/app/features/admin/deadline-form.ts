import { Component, inject, input, output, signal } from '@angular/core';
import { Action } from '../../core/action';
import { StageAdmin } from '../../data/editions';
import { ConfirmButton } from '../../shared/confirm-button';
import { DateField } from '../../shared/date-field';
import { Notice } from '../../shared/notice';

/** Moves the deadline of the current stage, or closes it right now. */
@Component({
  selector: 'app-deadline-form',
  imports: [ConfirmButton, DateField, Notice],
  host: { class: 'flex max-w-md flex-col gap-4' },
  template: `
    <app-date-field label="Nuevo cierre" [(value)]="closesAt" />
    @if (action.error(); as message) {
      <app-notice>{{ message }}</app-notice>
    }
    <div class="flex flex-wrap gap-3">
      <button
        class="btn"
        type="button"
        [disabled]="!closesAt() || action.running()"
        (click)="move(closesAt())"
      >
        Cambiar el cierre
      </button>
      @if (open()) {
        <app-confirm-button
          label="Cerrar ahora"
          question="¿Cerrar ya? Nadie podrá cambiar nada."
          confirmLabel="Sí, cerrar"
          [disabled]="action.running()"
          (confirmed)="move(null)"
        />
      }
    </div>
  `,
})
export class DeadlineForm {
  private readonly stages = inject(StageAdmin);

  /** Whether the stage still takes changes. */
  readonly open = input.required<boolean>();
  readonly moved = output<void>();
  protected readonly action = new Action();
  protected readonly closesAt = signal<Date | null>(null);

  protected async move(closesAt: Date | null): Promise<void> {
    if (await this.action.run(() => this.stages.setDeadline(closesAt))) this.moved.emit();
  }
}
