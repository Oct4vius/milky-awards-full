import { inject, Injectable, signal } from '@angular/core';
import { StepChoices } from '../../core/step-choices';
import { ClipSubmitter } from '../../data/clips';
import { Clip, NominationRules, NominationStep, Person, VideoFile } from '../../data/models';
import { NominationReader, Nominator } from '../../data/nominations';
import { PersonReader } from '../../data/people';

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

  private readonly _rules = signal<NominationRules | null>(null);
  private readonly _people = signal<Person[]>([]);

  readonly choices = new StepChoices<NominationStep>('nominations', async () => {
    const [steps, people, rules] = await Promise.all([
      this.reader.list(),
      this.peopleReader.everyone(),
      this.reader.rules(),
    ]);
    this._people.set(people);
    this._rules.set(rules);
    return steps;
  });
  readonly people = this._people.asReadonly();
  /** Null until loaded. */
  readonly rules = this._rules.asReadonly();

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

  // These bring a new candidate. They reject with an `AppError` if it could not be added.

  addPerson(category: string, name: string): Promise<void> {
    return this.choices.request(category, () => this.nominator.nominateNewPerson(category, name));
  }

  sendLink(category: string, title: string, url: string): Promise<void> {
    return this.choices.request(category, () => this.submitter.submitLink(category, title, url));
  }

  sendFile(
    category: string,
    title: string,
    video: VideoFile,
    progress: (part: number) => void,
  ): Promise<void> {
    return this.choices.request(category, () =>
      this.submitter.submitFile(category, title, video, progress),
    );
  }

  private set(
    category: string,
    id: string,
    name: string,
    chosen: boolean,
    nominate: () => Promise<void>,
  ): Promise<void> {
    return this.choices.choose(
      category,
      (step) => (chosen ? including(step, id, name) : without(step, id)),
      chosen ? nominate : () => this.nominator.remove(category, id),
    );
  }
}
