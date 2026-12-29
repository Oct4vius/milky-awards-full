import { Component, computed, effect, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { EditionStore } from '../../core/edition-store';
import { errorMessage } from '../../core/error-messages';
import { timeLeft } from '../../core/time';
import { MilkBar } from '../../shared/milk-bar';
import { Notice } from '../../shared/notice';
import { ClipPicker } from './clip-picker';
import { isDone, NominateStore } from './nominate-store';
import { PersonPicker } from './person-picker';

/** Goes through the categories one by one. Each choice is saved at once. */
@Component({
  selector: 'app-nominate',
  imports: [ClipPicker, MilkBar, Notice, PersonPicker, RouterLink],
  providers: [NominateStore],
  host: { class: 'flex grow flex-col' },
  templateUrl: './nominate.html',
})
export class Nominate {
  protected readonly store = inject(NominateStore);
  protected readonly editions = inject(EditionStore);

  /** The category on show, from the address. Without one, the first that is left. */
  readonly category = input<string | undefined>(undefined, { alias: 'categoria' });

  protected readonly isDone = isDone;

  protected readonly error = computed(() => {
    const error = this.store.error() ?? this.editions.error();
    return error ? errorMessage(error) : null;
  });
  protected readonly failure = computed(() => {
    const failure = this.store.failure();
    return failure ? errorMessage(failure) : null;
  });
  /** Nothing is shown until both are known, so the page does not change under your finger. */
  protected readonly steps = computed(() => (this.editions.loaded() ? this.store.steps() : null));
  protected readonly stage = computed(() => this.editions.current()?.stage.id);
  protected readonly left = computed(() => timeLeft(this.editions.current()?.msLeft ?? 0));

  protected readonly view = computed(() => {
    const steps = this.steps() ?? [];
    const index = steps.findIndex((step) => step.category_id === this.category());
    if (index < 0) return null;
    const step = steps[index];
    const isLast = index === steps.length - 1;
    return {
      step,
      previous: steps[index - 1],
      next: steps[index + 1],
      /** After the last one, whatever was skipped. */
      skipped: isLast ? steps.find((other) => other !== step && !isDone(other)) : undefined,
      finished: isLast && steps.every(isDone),
    };
  });

  constructor() {
    this.reload();
    const router = inject(Router);
    effect(() => {
      const steps = this.steps();
      if (!steps?.length || !this.store.open() || this.view()) return;
      const first = steps.find((step) => !isDone(step)) ?? steps[0];
      // The address stays put after choosing, so the page does not jump to the next one.
      void router.navigate(['/nominar'], {
        queryParams: { categoria: first.category_id },
        replaceUrl: true,
      });
    });
    effect(() => {
      this.category();
      this.store.forgetFailure();
    });
  }

  protected reload(): void {
    void this.editions.reload();
    void this.store.load();
  }
}
