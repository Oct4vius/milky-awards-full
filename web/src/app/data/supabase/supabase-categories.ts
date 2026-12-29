import { inject, Injectable } from '@angular/core';
import { CategoryReader, CategorySupporter } from '../categories';
import { Category, CategoryRules } from '../models';
import { SUPABASE } from './client';
import { unwrap } from './unwrap';

@Injectable()
export class SupabaseCategories implements CategoryReader, CategorySupporter {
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
}
