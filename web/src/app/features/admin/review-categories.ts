import { Component, computed, inject, resource } from '@angular/core';
import { EditionStore } from '../../core/edition-store';
import { CategoryReader } from '../../data/categories';
import { ApprovedItem } from './approved-item';
import { LoadState } from './load-state';
import { RequiredForm } from './required-form';
import { ReviewItem } from './review-item';

@Component({
  selector: 'app-review-categories',
  imports: [ApprovedItem, LoadState, RequiredForm, ReviewItem],
  templateUrl: './review-categories.html',
})
export class ReviewCategories {
  private readonly reader = inject(CategoryReader);
  protected readonly editions = inject(EditionStore);

  protected readonly categories = resource({ loader: () => this.reader.list() });
  protected readonly editable = computed(() => this.editions.current()?.stage.id === 'categories');

  protected readonly pending = this.withStatus('suggested');
  protected readonly approved = this.withStatus('approved');
  protected readonly rejected = this.withStatus('rejected');

  constructor() {
    void this.editions.reload();
  }

  protected retry(): void {
    void this.editions.reload();
    this.categories.reload();
  }

  private withStatus(status: string) {
    return computed(() =>
      this.categories.hasValue()
        ? this.categories.value().filter((item) => item.status === status)
        : [],
    );
  }
}
