import { AppError } from '../app-error';
import { CategoryReader, CategorySupporter } from '../categories';
import { Category, CategoryRules } from '../models';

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

export class FakeCategories implements CategoryReader, CategorySupporter {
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
    const same = this.items.find((item) => item.title.toLowerCase() === title.toLowerCase());
    if (same) throw new AppError(same.status === 'rejected' ? 'already_rejected' : 'duplicate_title');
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

  private async request(name: string): Promise<void> {
    this.requests.push(name);
    await this.delay;
    if (this.failure) throw this.failure;
  }
}
