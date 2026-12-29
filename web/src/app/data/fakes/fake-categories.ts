import { AppError } from '../app-error';
import { CategoryAdmin, CategoryReader, CategorySupporter } from '../categories';
import { Category, CategoryKind, CategoryRules, ReviewDecision } from '../models';

/** Why a title is taken when members cannot see the category that has it. */
const TAKEN: Partial<Record<Category['status'], string>> = {
  rejected: 'already_rejected',
  suggested: 'already_suggested',
};

let created = 0;

export function aCategory(changes: Partial<Category> = {}): Category {
  created++;
  return {
    id: `category-${created}`,
    title: `Categoría ${created}`,
    description: null,
    kind: 'person',
    origin: 'optional',
    status: 'approved',
    supports: 0,
    supported_by_me: false,
    suggested_by_me: false,
    suggested_by_name: null,
    ...changes,
  };
}

export class FakeCategories implements CategoryReader, CategorySupporter, CategoryAdmin {
  /** Every request to change something, in order. */
  readonly requests: string[] = [];
  /** When set, every change fails with it. */
  failure: AppError | null = null;
  /** When set, changes wait for it. */
  delay: Promise<void> | null = null;

  constructor(public items: Category[] = []) {}

  async list(): Promise<Category[]> {
    return structuredClone(this.items);
  }

  async rules(): Promise<CategoryRules> {
    return { total: 15, title_min: 3, title_max: 80, description_max: 300 };
  }

  async suggest(title: string, description: string): Promise<void> {
    await this.request(`suggest ${title}`);
    this.assertTitleFree(title);
    this.items.push(
      aCategory({
        title,
        description: description || null,
        kind: null,
        status: 'suggested',
        suggested_by_me: true,
      }),
    );
  }

  async setSupport(id: string, supported: boolean): Promise<number> {
    await this.request(`${supported ? 'support' : 'withdraw'} ${id}`);
    const item = this.items.find((candidate) => candidate.id === id);
    if (!item || item.origin !== 'optional' || item.status !== 'approved') {
      throw new AppError('not_supportable');
    }
    if (item.supported_by_me !== supported) item.supports += supported ? 1 : -1;
    item.supported_by_me = supported;
    return item.supports;
  }

  async createRequired(title: string, description: string, kind: CategoryKind): Promise<void> {
    await this.request(`require ${title}`);
    this.assertTitleFree(title);
    this.items.push(
      aCategory({ title, description: description || null, kind, origin: 'required' }),
    );
  }

  async review(id: string, decision: ReviewDecision): Promise<void> {
    await this.request(`${decision.approve ? 'approve' : 'reject'} ${id}`);
    const item = this.find(id);
    if (!decision.approve) {
      item.status = 'rejected';
      return;
    }
    this.assertTitleFree(decision.title, id);
    Object.assign(item, { status: 'approved', title: decision.title, kind: decision.kind });
  }

  async remove(id: string): Promise<void> {
    await this.request(`remove ${id}`);
    this.items.splice(this.items.indexOf(this.find(id)), 1);
  }

  private find(id: string): Category {
    const item = this.items.find((candidate) => candidate.id === id);
    if (!item) throw new AppError('category_not_found');
    return item;
  }

  private assertTitleFree(title: string, except?: string): void {
    const same = this.items.find(
      (item) => item.title.toLowerCase() === title.toLowerCase() && item.id !== except,
    );
    if (same) throw new AppError(TAKEN[same.status] ?? 'duplicate_title');
  }

  private async request(name: string): Promise<void> {
    this.requests.push(name);
    await this.delay;
    if (this.failure) throw this.failure;
  }
}
