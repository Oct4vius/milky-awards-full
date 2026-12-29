import { Component, computed, inject, input, output, resource } from '@angular/core';
import { Action } from '../../core/action';
import { supportCount } from '../../core/support-count';
import { StageAdmin } from '../../data/editions';
import { Edition } from '../../data/models';
import { ConfirmButton } from '../../shared/confirm-button';
import { Notice } from '../../shared/notice';
import { LoadState } from './load-state';

/** Undoes awards opened by mistake, saying first what goes with them. */
@Component({
  selector: 'app-delete-edition',
  imports: [ConfirmButton, LoadState, Notice],
  host: { class: 'flex max-w-md flex-col gap-4' },
  template: `
    @if (contents.hasValue()) {
      <p>¿Los abriste sin querer? Se pueden borrar mientras vayan por esta etapa.</p>
      @if (action.error(); as message) {
        <app-notice>{{ message }}</app-notice>
      }
      <app-confirm-button
        label="Borrar estos premios"
        [question]="question()"
        confirmLabel="Sí, borrar"
        [disabled]="action.running()"
        (confirmed)="delete()"
      />
    } @else {
      <app-load-state [error]="contents.error()" (retry)="contents.reload()" />
    }
  `,
})
export class DeleteEdition {
  private readonly stages = inject(StageAdmin);

  readonly edition = input.required<Edition>();
  readonly deleted = output<void>();

  protected readonly action = new Action();
  /** Asked again each time the edition is reloaded. */
  protected readonly contents = resource({
    params: () => this.edition(),
    loader: () => this.stages.countContents(),
  });
  protected readonly question = computed(() => {
    const { categories, supports } = this.contents.value()!;
    const lost = categories
      ? `Se pierden ${categories} ${categories === 1 ? 'categoría' : 'categorías'} y ${supportCount(supports)}.`
      : 'Todavía no tienen categorías.';
    return `¿Borrar los Milky Awards ${this.edition().year}? ${lost} No se puede deshacer.`;
  });

  protected async delete(): Promise<void> {
    if (await this.action.run(() => this.stages.deleteEdition(this.edition().id))) {
      this.deleted.emit();
    } else {
      this.contents.reload();
    }
  }
}
