import { inject, Injectable } from '@angular/core';
import { MemberAdmin, MembershipClaimer } from '../members';
import { Member, MemberDetails, MemberInput } from '../models';
import { SUPABASE } from './client';
import { unwrap } from './unwrap';

@Injectable()
export class SupabaseMembershipClaimer extends MembershipClaimer {
  private readonly supabase = inject(SUPABASE);

  override claim(): Promise<Member> {
    return unwrap(this.supabase.rpc('claim_membership'));
  }
}

@Injectable()
export class SupabaseMemberAdmin extends MemberAdmin {
  private readonly supabase = inject(SUPABASE);

  override list(): Promise<MemberDetails[]> {
    return unwrap(this.supabase.rpc('admin_list_members'));
  }

  override async save({ id, displayName, discordUsername, isAdmin }: MemberInput): Promise<void> {
    await unwrap(
      this.supabase.rpc('admin_save_member', {
        // Null creates. The generated types do not know that arguments can be null.
        p_id: id!,
        p_display_name: displayName,
        p_discord_username: discordUsername,
        p_is_admin: isAdmin,
      }),
    );
  }

  override async setActive(id: string, active: boolean): Promise<void> {
    await unwrap(this.supabase.rpc('admin_set_member_active', { p_id: id, p_active: active }));
  }
}
