import { computed, inject, Injectable, signal } from '@angular/core';
import { EditionStore } from '../../core/edition-store';
import { AppError } from '../../data/app-error';
import { ClipSubmitter } from '../../data/clips';
import { Clip, NominationRules, NominationStep, Person, VideoFile } from '../../data/models';
import { NominationReader, Nominator } from '../../data/nominations';
import { PersonReader } from '../../data/people';

/** What was on the page is no longer there. */
const GONE = ['person_not_found', 'clip_not_found', 'category_not_found'];

export function isDone(step: NominationStep): boolean {
  return step.chosen_ids.length > 0;
}

/** Whether this member cannot choose more here. */
export function isFull(step: NominationStep, rules: NominationRules): boolean {
  return step.chosen_ids.length >= rules.nominations_per_category;
}

function without(step: NominationStep, id: string): NominationStep {
  const others = <T>(list: T[]) => list.filter((_, at) => step.chosen_ids[at] !== id);
  return { ...step, chosen_ids: others(step.chosen_ids), chosen_names: others(step.chosen_names) };
}

/** Choosing again also settles whatever an admin had taken out. */
function including(step: NominationStep, id: string, name: string): NominationStep {
  const rest = without(step, id);
  return {
    ...rest,
    chosen_ids: [...rest.chosen_ids, id],
    chosen_names: [...rest.chosen_names, name],
    gone_names: [],
  };
}

/** State of the nominations page. */
@Injectable()
export class NominateStore {
  private readonly reader = inject(NominationReader);
  private readonly nominator = inject(Nominator);
  private readonly submitter = inject(ClipSubmitter);
  private readonly peopleReader = inject(PersonReader);
  private readonly editions = inject(EditionStore);

  private readonly _steps = signal<NominationStep[] | null>(null);
  private readonly _rules = signal<NominationRules | null>(null);
  private readonly _people = signal<Person[]>([]);
  private readonly _error = signal<unknown>(null);
  private readonly _failure = signal<unknown>(null);
  /** What the database has, to go back to it when a change fails. */
  private readonly saved = new Map<string, NominationStep>();
  /** The last change of each category, so that they arrive in the order they were made. */
  private readonly queue = new Map<string, Promise<void>>();

  readonly people = this._people.asReadonly();
  /** Null until loaded. */
  readonly rules = this._rules.asReadonly();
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
      const [steps, people, rules] = await Promise.all([
        this.reader.list(),
        this.peopleReader.everyone(),
        this.reader.rules(),
      ]);
      for (const step of steps) this.saved.set(step.category_id, step);
      this._people.set(people);
      this._rules.set(rules);
      this._steps.set(steps);
    } catch (error) {
      this._error.set(error);
    }
  }

  forgetFailure(): void {
    this._failure.set(null);
  }

  /** Chooses someone, or takes them back. */
  setPerson(category: string, { id, display_name }: Person, chosen: boolean): Promise<void> {
    return this.set(category, id, display_name, chosen, () =>
      this.nominator.nominatePerson(category, id),
    );
  }

  /** Chooses a clip, or takes it back. */
  setClip(category: string, { id, title }: Clip, chosen: boolean): Promise<void> {
    return this.set(category, id, title, chosen, () => this.nominator.nominateClip(category, id));
  }

  // These change the candidates. They reject with an `AppError` if it could not be done.

  addPerson(category: string, name: string): Promise<void> {
    return this.change(category, () => this.nominator.nominateNewPerson(category, name));
  }

  sendLink(category: string, title: string, url: string): Promise<void> {
    return this.change(category, () => this.submitter.submitLink(category, title, url));
  }

  sendFile(
    category: string,
    title: string,
    video: VideoFile,
    progress: (part: number) => void,
  ): Promise<void> {
    return this.change(category, () => this.submitter.submitFile(category, title, video, progress));
  }

  withdrawClip(category: string, clip: Clip): Promise<void> {
    return this.change(category, () => this.submitter.withdraw(clip));
  }

  private async change(category: string, work: () => Promise<unknown>): Promise<void> {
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

  /** Shows the change at once and saves it. If it fails, only that change is undone. */
  private async set(
    category: string,
    id: string,
    name: string,
    chosen: boolean,
    nominate: () => Promise<void>,
  ): Promise<void> {
    const shown = this._steps()?.find((step) => step.category_id === category);
    if (!shown) return;
    const change = (step: NominationStep) =>
      chosen ? including(step, id, name) : without(step, id);
    const save = chosen ? nominate : () => this.nominator.remove(category, id);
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

  private put(step: NominationStep): void {
    this._steps.update(
      (steps) => steps?.map((it) => (it.category_id === step.category_id ? step : it)) ?? null,
    );
  }
}
