import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { EditionStore } from '../../core/edition-store';
import { Session } from '../../core/session';
import { AppError } from '../../data/app-error';
import { FakeMembershipClaimer, JEFA } from '../../data/fakes/fake-members';
import { MembershipClaimer } from '../../data/members';
import { renderScreen } from '../../testing/render-screen';
import { Shell } from './shell';

describe('Shell', () => {
  it('links to the admin pages only for admins', async () => {
    const { page } = await renderScreen(Shell, { member: JEFA });
    await TestBed.inject(Session).ready();
    await TestBed.tick();
    expect(page.querySelector('a[href="/admin"]')).not.toBeNull();
  });

  it('does not show them to the rest', async () => {
    const { page } = await renderScreen(Shell);
    await TestBed.inject(Session).ready();
    await TestBed.tick();
    expect(page.textContent).toContain('Fulano');
    expect(page.querySelector('a[href="/admin"]')).toBeNull();
  });

  it('leads out someone removed from the list while inside', async () => {
    await renderScreen(Shell, { edition: null });
    await TestBed.inject(Session).ready();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);

    // Without an invite the database shows no edition, as if there were none.
    (TestBed.inject(MembershipClaimer) as FakeMembershipClaimer).result = null;
    await TestBed.inject(EditionStore).reload();
    await TestBed.tick();
    expect(navigate).toHaveBeenCalledWith('/sin-invitacion');
  });

  it('keeps members inside when there is no edition, even if the check fails', async () => {
    await renderScreen(Shell, { edition: null });
    await TestBed.inject(Session).ready();
    (TestBed.inject(MembershipClaimer) as FakeMembershipClaimer).result = new AppError('network');
    await TestBed.inject(EditionStore).reload();
    expect(TestBed.inject(Session).status()).toBe('member');
  });
});
