import { Page } from '@playwright/test';
import { environment } from '../web/src/environments/environment.development';

/** The name and the account of the local users. */
export const ADMIN = ['Admin Local', '5eed0000-0000-0000-0000-000000000001'] as const;
export const MEMBER = ['Miembro Local', '5eed0000-0000-0000-0000-000000000002'] as const;

const STORAGE_KEY = `sb-${new URL(environment.supabaseUrl).hostname.split('.')[0]}-auth-token`;

/** The session of a seed user. Discord cannot be automated, so this enters by password, only local. */
async function openSession(page: Page, email: string): Promise<string> {
  const response = await page.request.post(
    `${environment.supabaseUrl}/auth/v1/token?grant_type=password`,
    { headers: { apikey: environment.supabaseKey }, data: { email, password: 'milky-local' } },
  );
  if (!response.ok()) throw new Error(`Cannot sign in as ${email}: ${await response.text()}`);
  return response.text();
}

/** Asks for the membership many times at once, as several tabs would. Returns each status. */
export async function claimAtOnce(page: Page, email: string, times: number): Promise<number[]> {
  const { access_token } = JSON.parse(await openSession(page, email));
  const headers = { apikey: environment.supabaseKey, authorization: `Bearer ${access_token}` };
  const claim = () =>
    page.request.post(`${environment.supabaseUrl}/rest/v1/rpc/claim_membership`, { headers, data: {} });
  const responses = await Promise.all(Array.from({ length: times }, claim));
  return responses.map((response) => response.status());
}

export async function signInAs(page: Page, email: string): Promise<void> {
  const session = await openSession(page, email);
  await page.goto('/entrar');
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [STORAGE_KEY, session]);
  await page.goto('/');
}
