import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Session, SessionStatus } from './session';

/** Where each kind of visitor belongs. */
export const HOME: Record<SessionStatus, string> = {
  loading: '/entrar',
  'signed-out': '/entrar',
  error: '/entrar',
  'not-invited': '/sin-invitacion',
  member: '/',
};

function allow(test: (session: Session) => boolean): CanActivateFn {
  return async () => {
    const session = inject(Session);
    const router = inject(Router);
    await session.ready();
    return test(session) || router.parseUrl(HOME[session.status()]);
  };
}

// These only decide what to show. The database checks every read and write on its own.
export const memberGuard = allow((session) => session.status() === 'member');
export const adminGuard = allow((session) => session.member()?.is_admin === true);
export const notInvitedGuard = allow((session) => session.status() === 'not-invited');
export const guestGuard = allow((session) => ['signed-out', 'error'].includes(session.status()));
