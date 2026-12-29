import { Category, CategoryRules } from './models';

export abstract class CategoryReader {
  /** What this member may see of the latest edition. */
  abstract list(): Promise<Category[]>;
  abstract rules(): Promise<CategoryRules>;
}

export abstract class CategorySupporter {
  /** An empty description means none. */
  abstract suggest(title: string, description: string): Promise<void>;
  /** Returns how many people support it now. */
  abstract setSupport(id: string, supported: boolean): Promise<number>;
}
