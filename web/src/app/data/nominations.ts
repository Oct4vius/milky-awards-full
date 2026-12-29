import { NominationRules, NominationStep, Progress } from './models';

export abstract class NominationReader {
  /** Every category, in order, with this member's own choices. */
  abstract list(): Promise<NominationStep[]>;
  abstract rules(): Promise<NominationRules>;
}

export abstract class Nominator {
  abstract nominatePerson(category: string, person: string): Promise<void>;
  /** Adds someone who is not in the list and nominates them. Returns their id. */
  abstract nominateNewPerson(category: string, name: string): Promise<string>;
  abstract nominateClip(category: string, clip: string): Promise<void>;
  /** Takes back a choice, of a person or a clip. */
  abstract remove(category: string, candidate: string): Promise<void>;
}

export abstract class ProgressReader {
  /** Null if the current stage has no steps. */
  abstract mine(): Promise<Progress | null>;
}
