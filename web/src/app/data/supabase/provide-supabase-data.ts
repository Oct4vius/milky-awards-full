import { EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';
import { AuthGateway } from '../auth-gateway';
import { CategoryAdmin, CategoryReader, CategorySupporter } from '../categories';
import { EditionReader, StageAdmin } from '../editions';
import { MemberAdmin, MembershipClaimer } from '../members';
import { StageVideoReader } from '../stage-videos';
import { SupabaseAuthGateway } from './supabase-auth';
import { SupabaseCategories } from './supabase-categories';
import { SupabaseEditions } from './supabase-editions';
import { SupabaseMemberAdmin, SupabaseMembershipClaimer } from './supabase-members';
import { SupabaseStageVideos } from './supabase-stage-videos';

/** Connects every contract in `data/` to Supabase. */
export function provideSupabaseData(): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: AuthGateway, useClass: SupabaseAuthGateway },
    { provide: MembershipClaimer, useClass: SupabaseMembershipClaimer },
    { provide: MemberAdmin, useClass: SupabaseMemberAdmin },
    SupabaseEditions,
    { provide: EditionReader, useExisting: SupabaseEditions },
    { provide: StageAdmin, useExisting: SupabaseEditions },
    SupabaseCategories,
    { provide: CategoryReader, useExisting: SupabaseCategories },
    { provide: CategorySupporter, useExisting: SupabaseCategories },
    { provide: CategoryAdmin, useExisting: SupabaseCategories },
    { provide: StageVideoReader, useClass: SupabaseStageVideos },
  ]);
}
