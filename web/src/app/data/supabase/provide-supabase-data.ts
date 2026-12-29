import { EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';
import { AuthGateway } from '../auth-gateway';
import { EditionReader } from '../editions';
import { MembershipClaimer } from '../members';
import { SupabaseAuthGateway } from './supabase-auth';
import { SupabaseEditionReader } from './supabase-editions';
import { SupabaseMembershipClaimer } from './supabase-members';

/** Connects every contract in `data/` to Supabase. */
export function provideSupabaseData(): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: AuthGateway, useClass: SupabaseAuthGateway },
    { provide: MembershipClaimer, useClass: SupabaseMembershipClaimer },
    { provide: EditionReader, useClass: SupabaseEditionReader },
  ]);
}
