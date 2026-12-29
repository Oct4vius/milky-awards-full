import { Component, computed, inject, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EditionStore } from '../../core/edition-store';
import { errorMessage } from '../../core/error-messages';
import { timeLeft } from '../../core/time';
import { Category } from '../../data/models';
import { Notice } from '../../shared/notice';
import { CategoriesStore } from './categories-store';
import { CategoryRow } from './category-row';
import { SuggestForm } from './suggest-form';

@Component({
  selector: 'app-categories',
  imports: [CategoryRow, Notice, RouterLink, SuggestForm],
  providers: [CategoriesStore],
  host: { class: 'flex grow flex-col' },
  templateUrl: './categories.html',
})
export class Categories {
  protected readonly store = inject(CategoriesStore);
  private readonly editions = inject(EditionStore);
  protected readonly suggestForm = viewChild(SuggestForm);

  protected readonly error = computed(() => {
    const error = this.store.error() ?? this.editions.error();
    return error ? errorMessage(error) : null;
  });
  protected readonly failure = computed(() => {
    const failure = this.store.failure();
    return failure && { id: failure.id, message: errorMessage(failure.error) };
  });

  /** Nothing is shown until both are known, so the page does not change under your finger. */
  protected readonly ready = computed(() => !!this.store.rules() && this.editions.loaded());
  protected readonly counting = computed(
    () => this.editions.current()?.stage.id === 'categories' && !this.store.open(),
  );
  protected readonly left = computed(() => timeLeft(this.editions.current()?.msLeft ?? 0));

  protected readonly mine = this.pick(
    (item) => item.suggested_by_me && ['suggested', 'rejected'].includes(item.status),
  );
  protected readonly required = this.pick(
    (item) => item.status === 'approved' && item.origin === 'required',
  );
  protected readonly optional = this.pick(
    (item) => item.status === 'approved' && item.origin === 'optional',
  );
  protected readonly selected = this.pick((item) => item.status === 'selected');
  protected readonly discarded = this.pick((item) => item.status === 'discarded');

  constructor() {
    this.reload();
  }

  protected supportLabel(item: Category): string {
    return item.supported_by_me ? 'Mentira ete no va no' : 'Ete tiene que ir';
  }

  protected reload(): void {
    void this.editions.reload();
    void this.store.load();
  }

  private pick(test: (item: Category) => boolean) {
    return computed(() => this.store.items().filter(test));
  }
}
