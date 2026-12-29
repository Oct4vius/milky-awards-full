import { Component, inject, output, signal } from '@angular/core';
import { form, FormField, submit } from '@angular/forms/signals';
import { Action } from '../../core/action';
import { CategoryAdmin } from '../../data/categories';
import { CategoryKind } from '../../data/models';
import { Notice } from '../../shared/notice';
import { KindPicker } from './kind-picker';

const EMPTY = { title: '', description: '' };

/** Adds a category that goes in no matter what. */
@Component({
  selector: 'app-required-form',
  imports: [FormField, KindPicker, Notice],
  template: `
    <form class="flex flex-col gap-4" novalidate (submit)="add($event)">
      <div>
        <label class="mb-1 block font-semibold" for="required-title">Título</label>
        <input id="required-title" class="field" autocomplete="off" [formField]="fields.title" />
      </div>
      <div>
        <label class="mb-1 block font-semibold" for="required-description">
          Descripción <span class="font-normal">(si hace falta)</span>
        </label>
        <textarea
          id="required-description"
          class="field block"
          rows="2"
          [formField]="fields.description"
        ></textarea>
      </div>
      <app-kind-picker [(kind)]="kind" />
      @if (action.error(); as message) {
        <app-notice>{{ message }}</app-notice>
      }
      <button class="btn btn-milk self-start" [disabled]="!kind() || action.running()">
        Añadir obligatoria
      </button>
    </form>
  `,
})
export class RequiredForm {
  private readonly categories = inject(CategoryAdmin);

  readonly added = output<void>();
  protected readonly action = new Action();
  protected readonly kind = signal<CategoryKind | null>(null);
  private readonly model = signal(EMPTY);
  protected readonly fields = form(this.model);

  protected async add(event: Event): Promise<void> {
    event.preventDefault();
    const kind = this.kind();
    if (!kind) return;
    await submit(this.fields, async () => {
      const { title, description } = this.model();
      if (
        !(await this.action.run(() => this.categories.createRequired(title, description, kind)))
      ) {
        return;
      }
      this.model.set(EMPTY);
      this.kind.set(null);
      this.added.emit();
    });
  }
}
