import { Provider } from '@angular/core';
import { AppError } from '../app-error';
import { AuthGateway } from '../auth-gateway';
import { CategoryAdmin, CategoryReader, CategorySupporter } from '../categories';
import { ClipAdmin, ClipReader, ClipSubmitter } from '../clips';
import { EditionReader, NominationCloser, StageAdmin } from '../editions';
import { MemberAdmin, MembershipClaimer } from '../members';
import { Edition, Member } from '../models';
import { NominationReader, Nominator, ProgressReader } from '../nominations';
import { PersonReader } from '../people';
import { StageVideoReader } from '../stage-videos';
import { FakeAuthGateway } from './fake-auth';
import { FakeCategories } from './fake-categories';
import { FakeEditions, FakeNominationCloser } from './fake-editions';
import { FakeMemberAdmin, FakeMembershipClaimer } from './fake-members';
import { FakeNominations } from './fake-nominations';
import { FakeStageVideos } from './fake-stage-videos';

export interface FakeDataOptions {
  signedIn?: boolean;
  member?: Member | AppError | null;
  edition?: Edition | AppError | null;
  /** For tests that change the edition, instead of `edition`. */
  editions?: FakeEditions;
  categories?: FakeCategories;
  members?: FakeMemberAdmin;
  nominations?: FakeNominations;
  closer?: FakeNominationCloser;
}

/** Everything `data/` offers, in memory. By default: Fulano, signed in, in the first stage. */
export function provideFakeData(options: FakeDataOptions = {}): Provider[] {
  const editions = options.editions ?? new FakeEditions(options.edition);
  const categories = options.categories ?? new FakeCategories();
  const nominations = options.nominations ?? new FakeNominations();
  return [
    { provide: AuthGateway, useValue: new FakeAuthGateway(options.signedIn) },
    { provide: MembershipClaimer, useValue: new FakeMembershipClaimer(options.member) },
    { provide: MemberAdmin, useValue: options.members ?? new FakeMemberAdmin() },
    { provide: EditionReader, useValue: editions },
    { provide: StageAdmin, useValue: editions },
    { provide: CategoryReader, useValue: categories },
    { provide: CategorySupporter, useValue: categories },
    { provide: CategoryAdmin, useValue: categories },
    { provide: NominationReader, useValue: nominations },
    { provide: Nominator, useValue: nominations },
    { provide: ProgressReader, useValue: nominations },
    { provide: PersonReader, useValue: nominations },
    { provide: ClipReader, useValue: nominations },
    { provide: ClipSubmitter, useValue: nominations },
    { provide: ClipAdmin, useValue: nominations },
    { provide: NominationCloser, useValue: options.closer ?? new FakeNominationCloser(editions) },
    { provide: StageVideoReader, useValue: new FakeStageVideos() },
  ];
}
