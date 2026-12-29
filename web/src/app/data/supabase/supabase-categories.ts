import { inject, Injectable } from '@angular/core';
import { CategoryAdmin, CategoryReader, CategorySupporter } from '../categories';
import { Category, CategoryKind, CategoryRules, ReviewDecision } from '../models';
import { SUPABASE } from './client';
import { unwrap } from './unwrap';

@Injectable()
export class SupabaseCategories implements CategoryReader, CategorySupporter, CategoryAdmin {
  private readonly supabase = inject(SUPABASE);

  list(): Promise<Category[]> {
    return unwrap(this.supabase.rpc('list_categories'));
  }

  rules(): Promise<CategoryRules> {
    return unwrap(this.supabase.rpc('category_rules').single());
  }

  async suggest(title: string, description: string): Promise<void> {
    await unwrap(
      this.supabase.rpc('suggest_category', { p_title: title, p_description: description }),
    );
  }

  setSupport(id: string, supported: boolean): Promise<number> {
    return unwrap(
      this.supabase.rpc('set_category_support', { p_category: id, p_supported: supported }),
    );
  }

  async createRequired(title: string, description: string, kind: CategoryKind): Promise<void> {
    await unwrap(
      this.supabase.rpc('admin_create_required', {
        p_title: title,
        p_description: description,
        p_kind: kind,
      }),
    );
  }

  async review(id: string, decision: ReviewDecision): Promise<void> {
    await unwrap(
      this.supabase.rpc('admin_review_category', {
        p_category: id,
        p_approve: decision.approve,
        // Ignored when rejecting. The generated types do not know that arguments can be null.
        p_title: decision.approve ? decision.title : null!,
        p_kind: decision.approve ? decision.kind : null!,
      }),
    );
  }

  async remove(id: string): Promise<void> {
    await unwrap(this.supabase.rpc('admin_delete_category', { p_category: id }));
  }
}
