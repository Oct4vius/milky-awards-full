import { Component, computed, effect, inject, input, output } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MilkBar } from './milk-bar';
import { Notice } from './notice';

export interface PageStep {
  id: string;
  title: string;
  description: string | null;
  /** What was chosen in it, in words. Null if nothing. */
  answer: string | null;
}

/** The texts that change from one stage to another. */
export interface StepPageTexts {
  title: string;
  notStarted: string;
  /** Once closed, above everything that was chosen. */
  closed: string;
  allDone: string;
  /** Once closed, for what was left without choosing. */
  unanswered: string;
}

/**
 * Goes through a list of steps one by one, at `path?categoria=<id>`. Whoever uses it puts the
 * options of the current step inside, and how it is going in an element with `step-status`.
 */
@Component({
  selector: 'app-step-page',
  imports: [MilkBar, Notice, RouterLink],
  host: { class: 'flex grow flex-col' },
  templateUrl: './step-page.html',
})
export class StepPage {
  readonly texts = input.required<StepPageTexts>();
  readonly path = input.required<string>();
  /** Null while loading. */
  readonly steps = input.required<PageStep[] | null>();
  /** The one on show, from the address. Without one, goes to the first that is left. */
  readonly current = input.required<string | undefined>();
  readonly open = input.required<boolean>();
  /** Until it closes, in words. */
  readonly left = input.required<string | null>();
  readonly error = input.required<string | null>();
  readonly failure = input.required<string | null>();
  readonly retry = output<void>();

  protected readonly done = computed(
    () => this.steps()?.filter((step) => step.answer !== null).length ?? 0,
  );

  protected readonly view = computed(() => {
    const steps = this.steps() ?? [];
    const index = steps.findIndex((step) => step.id === this.current());
    if (index < 0) return null;
    const step = steps[index];
    const isLast = index === steps.length - 1;
    return {
      step,
      previous: steps[index - 1],
      next: steps[index + 1],
      /** After the last one, whatever was skipped. */
      skipped: isLast ? steps.find((other) => other !== step && !other.answer) : undefined,
      finished: isLast && this.done() === steps.length,
    };
  });

  constructor() {
    const router = inject(Router);
    effect(() => {
      const steps = this.steps();
      if (!steps?.length || !this.open() || this.view()) return;
      const first = steps.find((step) => !step.answer) ?? steps[0];
      // The address stays put after choosing, so the page does not jump to the next one.
      void router.navigate([this.path()], {
        queryParams: { categoria: first.id },
        replaceUrl: true,
      });
    });
  }
}
