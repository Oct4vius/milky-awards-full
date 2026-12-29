import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AppError } from '../../data/app-error';
import { AuthGateway } from '../../data/auth-gateway';
import { FakeAuthGateway } from '../../data/fakes/fake-auth';
import { FakeMembershipClaimer, FULANO } from '../../data/fakes/fake-members';
import { FakeDataOptions, provideFakeData } from '../../data/fakes/provide-fake-data';
import { MembershipClaimer } from '../../data/members';
import { Session } from '../../core/session';
import { SignIn } from './sign-in';

async function render(options: FakeDataOptions) {
  TestBed.configureTestingModule({ providers: [provideRouter([]), provideFakeData(options)] });
  await TestBed.inject(Session).ready();
  const fixture = TestBed.createComponent(SignIn);
  await fixture.whenStable();
  const page = fixture.nativeElement as HTMLElement;
  const press = async (text: string) => {
    const button = [...page.querySelectorAll('button')].find((b) => b.textContent?.includes(text));
    if (!button) throw new Error(`No button says "${text}"`);
    button.click();
    await fixture.whenStable();
  };
  return { page, press };
}

describe('SignIn', () => {
  it('goes to Discord', async () => {
    const { page, press } = await render({ signedIn: false });
    expect(page.querySelector('[role="alert"]')).toBeNull();
    await press('Entrar con Discord');
    expect((TestBed.inject(AuthGateway) as FakeAuthGateway).signInRequests).toBe(1);
  });

  it('retries without signing in again when the connection fails', async () => {
    const { page, press } = await render({ member: new AppError('network') });
    expect(page.querySelector('[role="alert"]')?.textContent).toContain('No hay conexión');

    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    await press('Probar otra vez');
    expect(navigate).not.toHaveBeenCalled();

    (TestBed.inject(MembershipClaimer) as FakeMembershipClaimer).result = FULANO;
    await press('Probar otra vez');
    expect(navigate).toHaveBeenCalledWith('/');
  });

  it('asks to sign in again when Discord refused, since retrying would fail the same way', async () => {
    const { page } = await render({ member: new AppError('sign_in_failed') });
    expect(page.querySelector('[role="alert"]')?.textContent).toContain('Discord no te dejó pasar');
    expect(page.textContent).not.toContain('Probar otra vez');
  });
});
