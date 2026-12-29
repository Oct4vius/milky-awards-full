import { inject, Injectable } from '@angular/core';
import { MembershipClaimer } from '../members';
import { Member } from '../models';
import { SUPABASE } from './client';
import { unwrap } from './unwrap';

@Injectable()
export class SupabaseMembershipClaimer extends MembershipClaimer {
  private readonly supabase = inject(SUPABASE);

  override claim(): Promise<Member> {
    return unwrap(this.supabase.rpc('claim_membership'));
  }
}
