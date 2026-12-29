import { TestBed } from '@angular/core/testing';
import { AppError } from '../data/app-error';
import { AuthGateway } from '../data/auth-gateway';
import { FakeAuthGateway } from '../data/fakes/fake-auth';
import { FakeMembershipClaimer, FULANO } from '../data/fakes/fake-members';
import { FakeDataOptions, provideFakeData } from '../data/fakes/provide-fake-data';
import { MembershipClaimer } from '../data/members';
import { Session } from './session';

function setUp(options?: FakeDataOptions) {
  TestBed.configureTestingModule({ providers: provideFakeData(options) });
  return {
    session: TestBed.inject(Session),
    auth: TestBed.inject(AuthGateway) as FakeAuthGateway,
    claimer: TestBed.inject(MembershipClaimer) as FakeMembershipClaimer,
  };
}

describe('Session', () => {
  it('recognises an invited account', async () => {
    const { session } = setUp();
    expect(session.status()).toBe('loading');
    await session.ready();
    expect(session.status()).toBe('member');
    expect(session.member()).toEqual(FULANO);
  });

  it('is signed out without an account', async () => {
    const { session } = setUp({ signedIn: false });
    await session.ready();
    expect(session.status()).toBe('signed-out');
    expect(session.member()).toBeNull();
  });

  it('tells apart an account without an invite', async () => {
    const { session } = setUp({ member: null });
    await session.ready();
    expect(session.status()).toBe('not-invited');
  });

  it('keeps the account signed in when the connection fails, and can retry', async () => {
    const { session, auth, claimer } = setUp({ member: new AppError('network') });
    await session.ready();
    expect(session.status()).toBe('error');
    expect(auth.signedIn).toBe(true);

    claimer.result = FULANO;
    await session.retry();
    expect(session.status()).toBe('member');
  });

  it('forgets the member on sign-out, also from another tab', async () => {
    const { session, auth } = setUp();
    await session.ready();
    await auth.signOut();
    expect(session.status()).toBe('signed-out');
    expect(session.member()).toBeNull();
  });
});
