import { Page } from '@playwright/test';
import { environment } from '../web/src/environments/environment.development';

const STORAGE_KEY = `sb-${new URL(environment.supabaseUrl).hostname.split('.')[0]}-auth-token`;

/** Signs in with a seed user. Discord cannot be automated, so this enters by password, only local. */
export async function signInAs(page: Page, email: string): Promise<void> {
  const response = await page.request.post(
    `${environment.supabaseUrl}/auth/v1/token?grant_type=password`,
    { headers: { apikey: environment.supabaseKey }, data: { email, password: 'milky-local' } },
  );
  if (!response.ok()) throw new Error(`Cannot sign in as ${email}: ${await response.text()}`);
  const session = await response.text();
  await page.goto('/entrar');
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [STORAGE_KEY, session]);
  await page.goto('/');
}
