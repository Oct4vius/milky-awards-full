import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { AppError } from '../data/app-error';
import { JEFA } from '../data/fakes/fake-members';
import { FakeDataOptions, provideFakeData } from '../data/fakes/provide-fake-data';
import { adminGuard, guestGuard, memberGuard } from './guards';

@Component({ template: '' })
class Page {}

async function visit(url: string, options?: FakeDataOptions): Promise<string> {
  TestBed.configureTestingModule({
    providers: [
      provideFakeData(options),
      provideRouter([
        { path: '', pathMatch: 'full', component: Page, canActivate: [memberGuard] },
        { path: 'admin', component: Page, canActivate: [adminGuard] },
        { path: 'entrar', component: Page, canActivate: [guestGuard] },
        { path: 'sin-invitacion', component: Page },
      ]),
    ],
  });
  const harness = await RouterTestingHarness.create();
  await harness.navigateByUrl(url);
  return TestBed.inject(Router).url;
}

describe('guards', () => {
  it('lets members in', async () => expect(await visit('/')).toBe('/'));
  it('lets admins into admin pages', async () =>
    expect(await visit('/admin', { member: JEFA })).toBe('/admin'));
  it('sends members away from admin pages', async () => expect(await visit('/admin')).toBe('/'));
  it('asks signed-out visitors to sign in', async () => {
    expect(await visit('/admin', { signedIn: false })).toBe('/entrar');
  });
  it('explains the missing invite', async () =>
    expect(await visit('/', { member: null })).toBe('/sin-invitacion'));
  it('offers a retry when the connection fails', async () => {
    expect(await visit('/', { member: new AppError('network') })).toBe('/entrar');
  });
  it('does not ask members to sign in again', async () => expect(await visit('/entrar')).toBe('/'));
});
