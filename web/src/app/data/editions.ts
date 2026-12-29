import { Edition } from './models';

export abstract class EditionReader {
  /** The edition in progress, or null if there is none. */
  abstract current(): Promise<Edition | null>;
}
