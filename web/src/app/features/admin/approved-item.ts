import { Component, inject, input, output } from '@angular/core';
import { Action } from '../../core/action';
import { KIND_LABELS } from '../../core/category-kinds';
import { supportCount } from '../../core/support-count';
import { CategoryAdmin } from '../../data/categories';
import { Category } from '../../data/models';
import { ConfirmButton } from '../../shared/confirm-button';
import { Notice } from '../../shared/notice';

@Component({
  selector: 'li[app-approved-item]',
  imports: [ConfirmButton, Notice],
  host: { class: 'flex flex-wrap items-center justify-between gap-4 py-5' },
  template: `
    <div class="min-w-0">
      <h3 class="text-xl leading-tight font-bold wrap-anywhere">{{ category().title }}</h3>
      <p class="text-faint">{{ details() }}</p>
    </div>
    <app-confirm-button
      label="Borrar"
      question="¿Borrarla con todos sus apoyos?"
      confirmLabel="Sí, borrar"
      [disabled]="action.running()"
      (confirmed)="remove()"
    />
    @if (action.error(); as message) {
      <app-notice class="basis-full">{{ message }}</app-notice>
    }
  `,
})
export class ApprovedItem {
  private readonly categories = inject(CategoryAdmin);

  readonly category = input.required<Category>();
  readonly changed = output<void>();
  protected readonly action = new Action();

  protected details(): string {
    const { kind, origin, supports } = this.category();
    const place = origin === 'required' ? 'Obligatoria' : supportCount(supports);
    return [place, kind && KIND_LABELS[kind].toLowerCase()].filter(Boolean).join(', ');
  }

  protected async remove(): Promise<void> {
    if (await this.action.run(() => this.categories.remove(this.category().id)))
      this.changed.emit();
  }
}
