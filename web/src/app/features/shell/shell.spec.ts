import { TestBed } from '@angular/core/testing';
import { JEFA } from '../../data/fakes/fake-members';
import { Session } from '../../core/session';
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
});
