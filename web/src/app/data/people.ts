import { Person } from './models';

export abstract class PersonReader {
  /** Everyone who can be nominated, by name. */
  abstract everyone(): Promise<Person[]>;
}
