import { Component, inject, input, linkedSignal, output } from '@angular/core';
import { form, FormField } from '@angular/forms/signals';
import { Action } from '../../core/action';
import { CategoryAdmin } from '../../data/categories';
import { Category, ReviewDecision } from '../../data/models';
import { Notice } from '../../shared/notice';
import { KindPicker } from './kind-picker';

/** A suggestion waiting for a decision, or a rejected one that can still be saved. */
@Component({
  selector: 'li[app-review-item]',
  imports: [FormField, KindPicker, Notice],
  host: { class: 'flex flex-col items-start gap-4 py-6' },
  template: `
    <div class="w-full max-w-xl">
      <label class="mb-1 block font-semibold" [for]="'title-' + category().id">Título</label>
      <input class="field" [id]="'title-' + category().id" [formField]="fields.title" />
      @if (category().description; as description) {
        <p class="mt-2 wrap-anywhere">{{ description }}</p>
      }
      @if (category().suggested_by_name; as name) {
        <p class="mt-1 text-faint">Idea de {{ name }}</p>
      }
    </div>
    <app-kind-picker [(kind)]="kind" />
    @if (action.error(); as message) {
      <app-notice>{{ message }}</app-notice>
    }
    <div class="flex flex-wrap gap-3">
      <button
        class="btn"
        type="button"
        [disabled]="!kind() || action.running()"
        (click)="approve()"
      >
        Aprobar
      </button>
      @if (category().status !== 'rejected') {
        <button
          class="btn btn-outline"
          type="button"
          [disabled]="action.running()"
          (click)="review({ approve: false })"
        >
          Rechazar
        </button>
      }
    </div>
  `,
})
export class ReviewItem {
  private readonly categories = inject(CategoryAdmin);

  readonly category = input.required<Category>();
  readonly changed = output<void>();

  protected readonly action = new Action();
  protected readonly kind = linkedSignal(() => this.category().kind);
  private readonly model = linkedSignal(() => ({ title: this.category().title }));
  protected readonly fields = form(this.model);

  protected approve(): Promise<void> {
    return this.review({ approve: true, title: this.model().title, kind: this.kind()! });
  }

  protected async review(decision: ReviewDecision): Promise<void> {
    const work = () => this.categories.review(this.category().id, decision);
    if (await this.action.run(work)) this.changed.emit();
  }
}
