import { EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';
import { AuthGateway } from '../auth-gateway';
import { CategoryAdmin, CategoryReader, CategorySupporter } from '../categories';
import { ClipAdmin, ClipReader, ClipSubmitter } from '../clips';
import { EditionReader, NominationCloser, StageAdmin, VotingCloser } from '../editions';
import { GalaAdmin, GalaPresenter, GalaProgram, WinnersReader } from '../gala';
import { MemberAdmin, MembershipClaimer } from '../members';
import { NominationReader, Nominator, ProgressReader } from '../nominations';
import { PersonReader } from '../people';
import { StageVideoReader } from '../stage-videos';
import { BallotReader, Voter } from '../votes';
import { SupabaseAuthGateway } from './supabase-auth';
import { SupabaseCategories } from './supabase-categories';
import { SupabaseClips } from './supabase-clips';
import { SupabaseEditions } from './supabase-editions';
import { SupabaseGala, SupabaseWinners } from './supabase-gala';
import { SupabaseMemberAdmin, SupabaseMembershipClaimer } from './supabase-members';
import {
  SupabaseNominationCloser,
  SupabaseNominations,
  SupabasePeople,
} from './supabase-nominations';
import { SupabaseStageVideos } from './supabase-stage-videos';
import { SupabaseVotes, SupabaseVotingCloser } from './supabase-votes';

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
    SupabaseNominations,
    { provide: NominationReader, useExisting: SupabaseNominations },
    { provide: Nominator, useExisting: SupabaseNominations },
    { provide: ProgressReader, useExisting: SupabaseNominations },
    { provide: PersonReader, useClass: SupabasePeople },
    SupabaseClips,
    { provide: ClipReader, useExisting: SupabaseClips },
    { provide: ClipSubmitter, useExisting: SupabaseClips },
    { provide: ClipAdmin, useExisting: SupabaseClips },
    { provide: NominationCloser, useClass: SupabaseNominationCloser },
    SupabaseVotes,
    { provide: BallotReader, useExisting: SupabaseVotes },
    { provide: Voter, useExisting: SupabaseVotes },
    { provide: VotingCloser, useClass: SupabaseVotingCloser },
    { provide: StageVideoReader, useClass: SupabaseStageVideos },
    SupabaseGala,
    { provide: GalaProgram, useExisting: SupabaseGala },
    { provide: GalaPresenter, useExisting: SupabaseGala },
    { provide: GalaAdmin, useExisting: SupabaseGala },
    { provide: WinnersReader, useClass: SupabaseWinners },
  ]);
}
