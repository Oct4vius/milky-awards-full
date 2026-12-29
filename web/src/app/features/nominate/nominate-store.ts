import { computed, inject, Injectable, signal } from '@angular/core';
import { EditionStore } from '../../core/edition-store';
import { AppError } from '../../data/app-error';
import { NominationStep, Person } from '../../data/models';
import { NominationReader, Nominator } from '../../data/nominations';
import { PersonReader } from '../../data/people';

/** What was on the page is no longer there. */
const GONE = ['person_not_found', 'clip_not_found', 'category_not_found'];

type Choice = Partial<Pick<NominationStep, 'person_id' | 'clip_id' | 'choice'>>;

export function isDone(step: NominationStep): boolean {
  return !!(step.person_id ?? step.clip_id);
}

/** State of the nominations page. */
@Injectable()
export class NominateStore {
  private readonly reader = inject(NominationReader);
  private readonly nominator = inject(Nominator);
  private readonly peopleReader = inject(PersonReader);
  private readonly editions = inject(EditionStore);

  private readonly _steps = signal<NominationStep[] | null>(null);
  private readonly _people = signal<Person[]>([]);
  private readonly _error = signal<unknown>(null);
  private readonly _failure = signal<unknown>(null);
  /** What the database has, to go back to it when a change fails. */
  private readonly saved = new Map<string, NominationStep>();
  /** The last change of each category, so that they arrive in the order they were made. */
  private readonly queue = new Map<string, Promise<void>>();

  readonly people = this._people.asReadonly();
  /** Every category in order. Null until loaded. */
  readonly steps = this._steps.asReadonly();
  /** Why the page could not load. */
  readonly error = this._error.asReadonly();
  /** Why the last choice was not saved. */
  readonly failure = this._failure.asReadonly();

  readonly done = computed(() => this._steps()?.filter(isDone).length ?? 0);
  /** Whether people can nominate right now. */
  readonly open = computed(() => {
    const current = this.editions.current();
    return current?.stage.id === 'nominations' && current.open;
  });

  async load(): Promise<void> {
    this._error.set(null);
    try {
      const [steps, people] = await Promise.all([this.reader.list(), this.peopleReader.everyone()]);
      for (const step of steps) this.saved.set(step.category_id, step);
      this._people.set(people);
      this._steps.set(steps);
    } catch (error) {
      this._error.set(error);
    }
  }

  forgetFailure(): void {
    this._failure.set(null);
  }

  choosePerson(category: string, person: Person): Promise<void> {
    const choice = { person_id: person.id, choice: person.display_name };
    return this.choose(category, choice, () => this.nominator.nominatePerson(category, person.id));
  }

  /** Adds someone who is not in the list. Rejects with an `AppError` if they could not be added. */
  async addPerson(category: string, name: string): Promise<void> {
    this._failure.set(null);
    try {
      await this.queue.get(category);
      await this.nominator.nominateNewPerson(category, name);
    } catch (error) {
      void this.editions.reloadIfMoved(error);
      throw error;
    }
    await this.load();
  }

  /** Shows the choice at once and saves it. If it fails, the previous one comes back. */
  private async choose(category: string, choice: Choice, save: () => Promise<void>): Promise<void> {
    const before = this._steps()?.find((step) => step.category_id === category);
    if (!before) return;
    const after = { ...before, person_id: null, clip_id: null, notice: null, ...choice };
    this.put(after);
    this._failure.set(null);

    const saving = (this.queue.get(category) ?? Promise.resolve()).then(save);
    const settled = saving.catch(() => {});
    this.queue.set(category, settled);
    const isLast = () => this.queue.get(category) === settled;
    try {
      await saving;
      this.saved.set(category, after);
      if (isLast()) this._failure.set(null);
    } catch (error) {
      if (isLast()) this.put(this.saved.get(category)!);
      this._failure.set(error);
      void this.editions.reloadIfMoved(error);
      if (error instanceof AppError && GONE.includes(error.code)) await this.load();
    }
  }

  private put(step: NominationStep): void {
    this._steps.update(
      (steps) => steps?.map((it) => (it.category_id === step.category_id ? step : it)) ?? null,
    );
  }
}
