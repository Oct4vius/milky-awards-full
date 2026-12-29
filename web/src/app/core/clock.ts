import { DestroyRef, inject, Injectable, signal } from '@angular/core';

const TICK = 20_000;

/** The current time as a signal, so that deadlines expire on screen by themselves. */
@Injectable({ providedIn: 'root' })
export class Clock {
  private readonly _now = signal(Date.now());
  readonly now = this._now.asReadonly();

  constructor() {
    const timer = setInterval(() => this.refresh(), TICK);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  refresh(): void {
    this._now.set(Date.now());
  }
}
