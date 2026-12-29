import { Category, CategoryKind, CategoryRules, ReviewDecision } from './models';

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

export abstract class CategoryAdmin {
  /** An empty description means none. */
  abstract createRequired(title: string, description: string, kind: CategoryKind): Promise<void>;
  abstract review(id: string, decision: ReviewDecision): Promise<void>;
  abstract remove(id: string): Promise<void>;
}
