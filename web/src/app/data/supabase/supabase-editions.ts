import { inject, Injectable } from '@angular/core';
import { EditionReader, StageAdmin } from '../editions';
import { CutLine, Edition, EditionContents } from '../models';
import { SUPABASE } from './client';
import { unwrap } from './unwrap';

@Injectable()
export class SupabaseEditions implements EditionReader, StageAdmin {
  private readonly supabase = inject(SUPABASE);

  current(): Promise<Edition | null> {
    return unwrap(this.supabase.from('editions').select().neq('stage', 'finished').maybeSingle());
  }

  async createEdition(year: number, closesAt: Date): Promise<void> {
    await unwrap(
      this.supabase.rpc('admin_create_edition', {
        p_year: year,
        p_closes_at: closesAt.toISOString(),
      }),
    );
  }

  async setDeadline(closesAt: Date | null): Promise<void> {
    await unwrap(
      this.supabase.rpc('admin_set_deadline', {
        // Null closes it now. The generated types do not know that arguments can be null.
        p_closes_at: closesAt?.toISOString() ?? null!,
      }),
    );
  }

  countContents(): Promise<EditionContents> {
    return unwrap(this.supabase.rpc('admin_count_edition').single());
  }

  async deleteEdition(id: string): Promise<void> {
    await unwrap(this.supabase.rpc('admin_delete_edition', { p_edition: id }));
  }

  async previewCut(): Promise<CutLine[]> {
    return (await unwrap(this.supabase.rpc('admin_preview_cut'))) as CutLine[];
  }

  async closeCategories(tiebreak: string[], nominationsCloseAt: Date): Promise<void> {
    await unwrap(
      this.supabase.rpc('admin_close_categories', {
        p_tiebreak: tiebreak,
        p_nominations_close_at: nominationsCloseAt.toISOString(),
      }),
    );
  }
}
