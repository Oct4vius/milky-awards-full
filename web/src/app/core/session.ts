import { inject, Injectable, signal } from '@angular/core';
import { AppError } from '../data/app-error';
import { AuthGateway } from '../data/auth-gateway';
import { MembershipClaimer } from '../data/members';
import { Member } from '../data/models';

export type SessionStatus = 'loading' | 'signed-out' | 'not-invited' | 'member' | 'error';

function isNotInvited(error: unknown): boolean {
  return error instanceof AppError && error.code === 'not_invited';
}

/** Who is using the app. */
@Injectable({ providedIn: 'root' })
export class Session {
  private readonly auth = inject(AuthGateway);
  private readonly claimer = inject(MembershipClaimer);

  private readonly _status = signal<SessionStatus>('loading');
  private readonly _member = signal<Member | null>(null);
  private readonly _error = signal<unknown>(null);
  private loading: Promise<void> | null = null;

  readonly status = this._status.asReadonly();
  readonly member = this._member.asReadonly();
  /** Why `status` is `error`. */
  readonly error = this._error.asReadonly();

  constructor() {
    this.auth.onSignOut(() => this.set('signed-out'));
  }

  /** Resolves once we know who this is. Never rejects: see `status`. */
  ready(): Promise<void> {
    return (this.loading ??= this.load());
  }

  retry(): Promise<void> {
    this.loading = null;
    this.set('loading');
    return this.ready();
  }

  /** Checks that a member is still invited. Any other failure changes nothing. */
  async verify(): Promise<void> {
    if (this._status() !== 'member') return;
    try {
      await this.claimer.claim();
    } catch (error) {
      if (isNotInvited(error)) this.set('not-invited');
    }
  }

  signIn(): Promise<void> {
    return this.auth.signInWithDiscord();
  }

  signOut(): Promise<void> {
    return this.auth.signOut();
  }

  private async load(): Promise<void> {
    try {
      if (!(await this.auth.isSignedIn())) return this.set('signed-out');
      this.set('member', { member: await this.claimer.claim() });
    } catch (error) {
      if (isNotInvited(error)) return this.set('not-invited');
      this.set('error', { error });
    }
  }

  private set(status: SessionStatus, detail: { member?: Member; error?: unknown } = {}): void {
    this._member.set(detail.member ?? null);
    this._error.set(detail.error ?? null);
    this._status.set(status);
  }
}
