import { computed, inject, Injectable, signal } from '@angular/core';
import { EditionStore } from '../../core/edition-store';
import { AppError } from '../../data/app-error';
import { CategoryReader, CategorySupporter } from '../../data/categories';
import { Category, CategoryRules } from '../../data/models';

/** A second tap this close to the first is the same tap, not a change of mind. */
const DOUBLE_TAP = 500;

const STAGE_MOVED = ['stage_closed', 'wrong_stage', 'no_edition'];

/** State of the categories page. */
@Injectable()
export class CategoriesStore {
  private readonly reader = inject(CategoryReader);
  private readonly supporter = inject(CategorySupporter);
  private readonly editions = inject(EditionStore);

  private readonly _items = signal<Category[]>([]);
  private readonly _rules = signal<CategoryRules | null>(null);
  private readonly _error = signal<unknown>(null);
  private readonly _failure = signal<{ id: string; error: unknown } | null>(null);
  private readonly saving = new Set<string>();
  private readonly lastTap = new Map<string, number>();

  readonly items = this._items.asReadonly();
  /** Null until loaded. */
  readonly rules = this._rules.asReadonly();
  /** Why the page could not load. */
  readonly error = this._error.asReadonly();
  /** The last support that could not be saved. */
  readonly failure = this._failure.asReadonly();

  /** Whether people can suggest and support right now. */
  readonly open = computed(() => {
    const current = this.editions.current();
    return current?.stage.id === 'categories' && current.open;
  });

  async load(): Promise<void> {
    this._error.set(null);
    try {
      const [items, rules] = await Promise.all([this.reader.list(), this.reader.rules()]);
      // Sorted only here: a list that moves under your finger makes you press the wrong button.
      this._items.set(items.sort((a, b) => b.supports - a.supports));
      this._rules.set(rules);
    } catch (error) {
      this._error.set(error);
    }
  }

  async toggleSupport(id: string): Promise<void> {
    const before = this._items().find((item) => item.id === id);
    const repeated = Date.now() - (this.lastTap.get(id) ?? 0) < DOUBLE_TAP;
    if (!before || repeated || this.saving.has(id)) return;
    this.lastTap.set(id, Date.now());

    const supported = !before.supported_by_me;
    this.saving.add(id);
    this._failure.set(null);
    this.update(id, supported, before.supports + (supported ? 1 : -1));
    try {
      this.update(id, supported, await this.supporter.setSupport(id, supported));
    } catch (error) {
      this.update(id, before.supported_by_me, before.supports);
      this._failure.set({ id, error });
      this.checkStage(error);
    } finally {
      this.saving.delete(id);
    }
  }

  /** Rejects with an `AppError` if it could not be sent. */
  async suggest(title: string, description: string): Promise<void> {
    try {
      await this.supporter.suggest(title, description);
    } catch (error) {
      this.checkStage(error);
      throw error;
    }
    await this.load();
  }

  private update(id: string, supported_by_me: boolean, supports: number): void {
    this._items.update((items) =>
      items.map((item) => (item.id === id ? { ...item, supported_by_me, supports } : item)),
    );
  }

  /** An admin may have closed the stage while this page was open. */
  private checkStage(error: unknown): void {
    if (error instanceof AppError && STAGE_MOVED.includes(error.code)) void this.editions.reload();
  }
}
