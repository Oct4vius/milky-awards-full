import { Provider } from '@angular/core';
import { AppError } from '../app-error';
import { AuthGateway } from '../auth-gateway';
import { EditionReader } from '../editions';
import { MembershipClaimer } from '../members';
import { Edition, Member } from '../models';
import { FakeAuthGateway } from './fake-auth';
import { FakeEditionReader } from './fake-editions';
import { FakeMembershipClaimer } from './fake-members';

export interface FakeDataOptions {
  signedIn?: boolean;
  member?: Member | AppError | null;
  edition?: Edition | AppError | null;
}

/** Everything `data/` offers, in memory. By default: Fulano, signed in, in the first stage. */
export function provideFakeData(options: FakeDataOptions = {}): Provider[] {
  return [
    { provide: AuthGateway, useValue: new FakeAuthGateway(options.signedIn) },
    { provide: MembershipClaimer, useValue: new FakeMembershipClaimer(options.member) },
    { provide: EditionReader, useValue: new FakeEditionReader(options.edition) },
  ];
}
