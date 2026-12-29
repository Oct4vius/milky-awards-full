import { Component, computed, input, output } from '@angular/core';
import { errorMessage } from '../../core/error-messages';
import { Notice } from '../../shared/notice';

/** What to show while something loads, or if it could not. */
@Component({
  selector: 'app-load-state',
  imports: [Notice],
  template: `
    @if (message(); as message) {
      <app-notice>
        <span>{{ message }}</span>
        <button class="link" type="button" (click)="retry.emit()">Probar otra vez</button>
      </app-notice>
    } @else {
      <p class="text-faint" role="status">Sirviendo la leche…</p>
    }
  `,
})
export class LoadState {
  readonly error = input<unknown>();
  readonly retry = output<void>();
  protected readonly message = computed(() => {
    const error = this.error();
    return error ? errorMessage(error) : null;
  });
}
