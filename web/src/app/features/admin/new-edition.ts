import { Component, inject, output, signal } from '@angular/core';
import { form, FormField } from '@angular/forms/signals';
import { Action } from '../../core/action';
import { STAGES } from '../../core/stages';
import { StageAdmin } from '../../data/editions';
import { ConfirmButton } from '../../shared/confirm-button';
import { DateField } from '../../shared/date-field';
import { Notice } from '../../shared/notice';

@Component({
  selector: 'app-new-edition',
  imports: [ConfirmButton, DateField, FormField, Notice],
  template: `
    <div class="flex max-w-md flex-col gap-4">
      <div>
        <label class="mb-1 block font-semibold" for="edition-year">Año</label>
        <input id="edition-year" class="field" type="number" [formField]="fields.year" />
      </div>
      <app-date-field [label]="'Cierre de ' + firstStage" [(value)]="closesAt" />
      @if (action.error(); as message) {
        <app-notice>{{ message }}</app-notice>
      }
      <app-confirm-button
        label="Abrir los premios"
        [question]="'¿Abrir los Milky Awards ' + model().year + '? El año no se puede cambiar.'"
        confirmLabel="Sí, abrir"
        [disabled]="!closesAt() || action.running()"
        (confirmed)="open()"
      />
    </div>
  `,
})
export class NewEdition {
  private readonly stages = inject(StageAdmin);

  readonly opened = output<void>();
  protected readonly firstStage = STAGES[0].title;
  protected readonly action = new Action();
  protected readonly closesAt = signal<Date | null>(null);
  protected readonly model = signal({ year: new Date().getFullYear() });
  protected readonly fields = form(this.model);

  protected async open(): Promise<void> {
    const closesAt = this.closesAt();
    if (!closesAt) return;
    const work = () => this.stages.createEdition(this.model().year, closesAt);
    if (await this.action.run(work)) this.opened.emit();
  }
}
