import { Component, computed, ElementRef, inject, input, signal, viewChild } from '@angular/core';
import { form, FormField, maxLength, submit, validate } from '@angular/forms/signals';
import { Action } from '../../core/action';
import { CategoryRules } from '../../data/models';
import { Notice } from '../../shared/notice';
import { CategoriesStore } from './categories-store';

@Component({
  selector: 'app-suggest-form',
  imports: [FormField, Notice],
  templateUrl: './suggest-form.html',
})
export class SuggestForm {
  private readonly store = inject(CategoriesStore);
  private readonly titleInput = viewChild.required<ElementRef<HTMLInputElement>>('titleInput');

  readonly rules = input.required<CategoryRules>();

  private readonly model = signal({ title: '', description: '' });
  protected readonly fields = form(this.model, (path) => {
    validate(path.title, ({ value }) => {
      const { title_min, title_max } = this.rules();
      const length = value().trim().length;
      if (length >= title_min && length <= title_max) return undefined;
      return { kind: 'length', message: `El título va de ${title_min} a ${title_max} letras.` };
    });
    maxLength(path.description, () => this.rules().description_max);
  });

  protected readonly sent = signal(false);
  protected readonly action = new Action();
  protected readonly titleError = computed(() => {
    const title = this.fields.title();
    return title.touched() ? title.errors()[0]?.message : undefined;
  });

  focus(): void {
    this.titleInput().nativeElement.focus();
  }

  protected async send(event: Event): Promise<void> {
    event.preventDefault();
    this.sent.set(false);
    await submit(this.fields, async () => {
      const { title, description } = this.model();
      const work = () => this.store.suggest(title.trim(), description.trim());
      if (!(await this.action.run(work))) return;
      this.fields().reset({ title: '', description: '' });
      this.sent.set(true);
    });
    if (this.fields.title().invalid() && !this.sent()) this.focus();
  }
}
