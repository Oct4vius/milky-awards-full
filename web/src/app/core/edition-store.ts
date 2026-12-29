import { inject, Injectable, signal } from '@angular/core';
import { EditionReader } from '../data/editions';
import { Edition } from '../data/models';

/** The edition in progress, shared by every screen. */
@Injectable({ providedIn: 'root' })
export class EditionStore {
  private readonly reader = inject(EditionReader);

  private readonly _edition = signal<Edition | null>(null);
  private readonly _loaded = signal(false);
  private readonly _error = signal<unknown>(null);

  readonly edition = this._edition.asReadonly();
  readonly loaded = this._loaded.asReadonly();
  readonly error = this._error.asReadonly();

  async reload(): Promise<void> {
    this._error.set(null);
    try {
      this._edition.set(await this.reader.current());
      this._loaded.set(true);
    } catch (error) {
      this._error.set(error);
    }
  }
}
