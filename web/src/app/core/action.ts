import { signal } from '@angular/core';
import { errorMessage } from './error-messages';

/** Something the user asks to change: runs once at a time and remembers how it went. */
export class Action {
  private readonly _running = signal(false);
  private readonly _error = signal<string | null>(null);

  readonly running = this._running.asReadonly();
  /** Text to show if the last run failed. */
  readonly error = this._error.asReadonly();

  /** Resolves to whether it worked. Never rejects. */
  async run(work: () => Promise<void>): Promise<boolean> {
    if (this._running()) return false;
    this._running.set(true);
    this._error.set(null);
    try {
      await work();
      return true;
    } catch (error) {
      this._error.set(errorMessage(error));
      return false;
    } finally {
      this._running.set(false);
    }
  }
}
