import { Component, input, model } from '@angular/core';

let count = 0;

/** A date and time in the visitor's own time zone. */
@Component({
  selector: 'app-date-field',
  host: { class: 'block' },
  template: `
    <label class="mb-1 block font-semibold" [for]="id">{{ label() }}</label>
    <input class="field" type="datetime-local" [id]="id" (input)="read($event)" />
  `,
})
export class DateField {
  readonly label = input.required<string>();
  readonly value = model<Date | null>(null);
  protected readonly id = `date-field-${count++}`;

  protected read(event: Event): void {
    // Without a time zone in the text, the browser reads it as local time.
    const text = (event.target as HTMLInputElement).value;
    this.value.set(text ? new Date(text) : null);
  }
}
