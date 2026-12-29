import { Provider } from '@angular/core';
import { AppError } from '../app-error';
import { AuthGateway } from '../auth-gateway';
import { CategoryAdmin, CategoryReader, CategorySupporter } from '../categories';
import { EditionReader, StageAdmin } from '../editions';
import { MemberAdmin, MembershipClaimer } from '../members';
import { Edition, Member } from '../models';
import { StageVideoReader } from '../stage-videos';
import { FakeAuthGateway } from './fake-auth';
import { FakeCategories } from './fake-categories';
import { FakeEditions } from './fake-editions';
import { FakeMemberAdmin, FakeMembershipClaimer } from './fake-members';
import { FakeStageVideos } from './fake-stage-videos';

export interface FakeDataOptions {
  signedIn?: boolean;
  member?: Member | AppError | null;
  edition?: Edition | AppError | null;
  /** For tests that change the edition, instead of `edition`. */
  editions?: FakeEditions;
  categories?: FakeCategories;
  members?: FakeMemberAdmin;
}

/** Everything `data/` offers, in memory. By default: Fulano, signed in, in the first stage. */
export function provideFakeData(options: FakeDataOptions = {}): Provider[] {
  const editions = options.editions ?? new FakeEditions(options.edition);
  const categories = options.categories ?? new FakeCategories();
  return [
    { provide: AuthGateway, useValue: new FakeAuthGateway(options.signedIn) },
    { provide: MembershipClaimer, useValue: new FakeMembershipClaimer(options.member) },
    { provide: MemberAdmin, useValue: options.members ?? new FakeMemberAdmin() },
    { provide: EditionReader, useValue: editions },
    { provide: StageAdmin, useValue: editions },
    { provide: CategoryReader, useValue: categories },
    { provide: CategorySupporter, useValue: categories },
    { provide: CategoryAdmin, useValue: categories },
    { provide: StageVideoReader, useValue: new FakeStageVideos() },
  ];
}
