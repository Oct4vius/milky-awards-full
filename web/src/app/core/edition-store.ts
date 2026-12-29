import { computed, inject, Injectable, signal } from '@angular/core';
import { AppError } from '../data/app-error';
import { EditionReader } from '../data/editions';
import { Edition } from '../data/models';
import { Clock } from './clock';
import { Session } from './session';
import { STAGES } from './stages';

/** Errors that mean that the stage is not the one on screen. */
const STAGE_MOVED = ['stage_closed', 'wrong_stage', 'no_edition'];

/** The edition in progress, shared by every screen. */
@Injectable({ providedIn: 'root' })
export class EditionStore {
  private readonly reader = inject(EditionReader);
  private readonly clock = inject(Clock);
  private readonly session = inject(Session);

  private readonly _edition = signal<Edition | null>(null);
  private readonly _loaded = signal(false);
  private readonly _error = signal<unknown>(null);

  readonly edition = this._edition.asReadonly();
  readonly loaded = this._loaded.asReadonly();
  readonly error = this._error.asReadonly();

  /**
   * Where the edition is right now. `open` only decides what to show: the database has the last
   * word on whether a change arrives in time.
   */
  readonly current = computed(() => {
    const edition = this._edition();
    const index = STAGES.findIndex((stage) => stage.id === edition?.stage);
    if (!edition || index < 0) return null;

    const stage = STAGES[index];
    const closesAt = stage.deadline ? edition[stage.deadline] : null;
    const msLeft = closesAt ? Math.max(Date.parse(closesAt) - this.clock.now(), 0) : 0;
    return { stage, index, closesAt, msLeft, open: !stage.deadline || msLeft > 0 };
  });

  /** For failed changes: an admin may have closed the stage while the page was open. */
  async reloadIfMoved(error: unknown): Promise<void> {
    if (error instanceof AppError && STAGE_MOVED.includes(error.code)) await this.reload();
  }

  async reload(): Promise<void> {
    this._error.set(null);
    try {
      const edition = await this.reader.current();
      // Someone just removed from the list also gets nothing, and should not be told otherwise.
      if (!edition) await this.session.verify();
      this._edition.set(edition);
      this.clock.refresh(); // a stage closed a moment ago must not look open
      this._loaded.set(true);
    } catch (error) {
      this._error.set(error);
    }
  }
}
