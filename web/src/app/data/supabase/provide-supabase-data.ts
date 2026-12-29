import { EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';
import { AuthGateway } from '../auth-gateway';
import { CategoryReader, CategorySupporter } from '../categories';
import { EditionReader } from '../editions';
import { MembershipClaimer } from '../members';
import { SupabaseAuthGateway } from './supabase-auth';
import { SupabaseCategories } from './supabase-categories';
import { SupabaseEditionReader } from './supabase-editions';
import { SupabaseMembershipClaimer } from './supabase-members';

/** Connects every contract in `data/` to Supabase. */
export function provideSupabaseData(): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: AuthGateway, useClass: SupabaseAuthGateway },
    { provide: MembershipClaimer, useClass: SupabaseMembershipClaimer },
    { provide: EditionReader, useClass: SupabaseEditionReader },
    SupabaseCategories,
    { provide: CategoryReader, useExisting: SupabaseCategories },
    { provide: CategorySupporter, useExisting: SupabaseCategories },
  ]);
}
