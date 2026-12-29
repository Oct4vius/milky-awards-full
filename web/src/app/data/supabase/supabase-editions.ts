import { inject, Injectable } from '@angular/core';
import { EditionReader } from '../editions';
import { Edition } from '../models';
import { SUPABASE } from './client';
import { unwrap } from './unwrap';

@Injectable()
export class SupabaseEditionReader extends EditionReader {
  private readonly supabase = inject(SUPABASE);

  override current(): Promise<Edition | null> {
    return unwrap(this.supabase.from('editions').select().neq('stage', 'finished').maybeSingle());
  }
}
