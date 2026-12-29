import { computed, inject, signal } from '@angular/core';
import { AppError } from '../data/app-error';
import { EditionStore } from './edition-store';
import { errorMessage } from './error-messages';
import { ActiveStage } from './stages';
import { timeLeft } from './time';

/** What was on the page is no longer there. */
const GONE = ['person_not_found', 'clip_not_found', 'finalist_not_found', 'category_not_found'];

/**
 * The categories of a stage with what this member chose in each. A choice shows at once and is
 * saved in the order it was made; if it fails, only that one is undone.
 */
export class StepChoices<Step extends { category_id: string }> {
  private readonly editions = inject(EditionStore);

  private readonly _steps = signal<Step[] | null>(null);
  private readonly _error = signal<unknown>(null);
  private readonly _failure = signal<unknown>(null);
  /** What the database has, to go back to it when a change fails. */
  private readonly saved = new Map<string, Step>();
  /** The last change of each category, so that they arrive in the order they were made. */
  private readonly queue = new Map<string, Promise<void>>();

  /** Every category in order. Null until the stage is known too, so that the page does not jump. */
  readonly steps = computed(() => (this.editions.loaded() ? this._steps() : null));
  /** Text to show if the page could not load. */
  readonly error = computed(() => {
    const error = this._error() ?? this.editions.error();
    return error ? errorMessage(error) : null;
  });
  /** Text to show if the last choice was not saved. */
  readonly failure = computed(() => {
    const failure = this._failure();
    return failure ? errorMessage(failure) : null;
  });

  /** Whether the edition is in this stage, open or not. */
  readonly current = computed(() => this.editions.current()?.stage.id === this.stage);
  /** Whether people can choose right now. */
  readonly open = computed(() => this.current() && !!this.editions.current()?.open);
  readonly left = computed(() => timeLeft(this.editions.current()?.msLeft ?? 0));

  constructor(
    private readonly stage: ActiveStage,
    private readonly read: () => Promise<Step[]>,
  ) {}

  /** Asks for everything again, also for the stage. */
  reload(): void {
    void this.editions.reload();
    void this.load();
  }

  async load(): Promise<void> {
    this._error.set(null);
    try {
      const steps = await this.read();
      for (const step of steps) this.saved.set(step.category_id, step);
      this._steps.set(steps);
    } catch (error) {
      this._error.set(error);
    }
  }

  forgetFailure(): void {
    this._failure.set(null);
  }

  /** Shows the change at once and saves it. */
  async choose(
    category: string,
    change: (step: Step) => Step,
    save: () => Promise<void>,
  ): Promise<void> {
    const shown = this._steps()?.find((step) => step.category_id === category);
    if (!shown) return;
    this.put(change(shown));
    this._failure.set(null);

    const saving = (this.queue.get(category) ?? Promise.resolve()).then(save);
    const settled = saving.catch(() => {});
    this.queue.set(category, settled);
    let gone = false;
    try {
      await saving;
      this.saved.set(category, change(this.saved.get(category)!));
    } catch (error) {
      this._failure.set(error);
      void this.editions.reloadIfMoved(error);
      gone = error instanceof AppError && GONE.includes(error.code);
    }
    // Until the last change arrives, the page is ahead of what is saved.
    if (this.queue.get(category) === settled) this.put(this.saved.get(category)!);
    if (gone) await this.load();
  }

  /** For changes that only the database can work out. Rejects if it could not be done. */
  async request(category: string, work: () => Promise<unknown>): Promise<void> {
    this._failure.set(null);
    try {
      await this.queue.get(category);
      await work();
    } catch (error) {
      void this.editions.reloadIfMoved(error);
      throw error;
    }
    await this.load();
  }

  private put(step: Step): void {
    this._steps.update(
      (steps) => steps?.map((it) => (it.category_id === step.category_id ? step : it)) ?? null,
    );
  }
}
