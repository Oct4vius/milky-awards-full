import { Component, model } from '@angular/core';
import { KIND_LABELS } from '../../core/category-kinds';
import { CategoryKind } from '../../data/models';

let count = 0;

/** Whether people compete, or clips. */
@Component({
  selector: 'app-kind-picker',
  host: { class: 'block' },
  template: `
    <fieldset class="flex flex-wrap gap-x-6">
      <legend class="mb-1 font-semibold">¿Quién compite?</legend>
      @for (option of options; track option.kind) {
        <label class="flex min-h-11 items-center gap-2">
          <input
            class="size-5"
            type="radio"
            [name]="name"
            [value]="option.kind"
            [checked]="kind() === option.kind"
            (change)="kind.set(option.kind)"
          />
          {{ option.label }}
        </label>
      }
    </fieldset>
  `,
})
export class KindPicker {
  readonly kind = model<CategoryKind | null>(null);
  protected readonly name = `kind-${count++}`;
  protected readonly options = (Object.keys(KIND_LABELS) as CategoryKind[]).map((kind) => ({
    kind,
    label: KIND_LABELS[kind],
  }));
}
