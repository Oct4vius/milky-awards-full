import { expect, Page, test } from '@playwright/test';
import { environment } from '../web/src/environments/environment.development';
import { resetToGala } from './database';
import { signInAs } from './session';
import { Answer, listen } from './traffic';

test.beforeEach(() => resetToGala());

const winners = (page: Page) => page.locator('[data-winners]');
const goOnStage = (page: Page) => page.getByRole('button', { name: 'Salir a escena' }).click();
const heading = (page: Page) => page.getByRole('heading', { level: 1 });

function rows(heard: Answer[], source: string): Record<string, unknown>[] {
  return heard
    .filter((answer) => answer.source.endsWith(source))
    .flatMap(({ body }) => JSON.parse(body.slice(body.indexOf('\n') + 1) || '[]'));
}

test('an admin presents the gala, and the group keeps the winners', async ({ browser }) => {
  const open = async (email: string) => {
    // Without motion every press is one step, so the whole night takes seconds.
    const page = await (await browser.newContext({ reducedMotion: 'reduce' })).newPage();
    await page.route(/youtube|ytimg/, (route) => route.abort());
    const heard = listen(page);
    await signInAs(page, email);
    return { page, heard };
  };
  const [{ page: member, heard: memberHeard }, { page: admin, heard: adminHeard }] =
    await Promise.all([open('miembro@local.test'), open('admin@local.test')]);

  /** One press, and wait until its place is saved. */
  const next = () =>
    Promise.all([
      admin.waitForResponse((response) => response.url().endsWith('/admin_save_gala_step')),
      admin.keyboard.press('ArrowRight'),
    ]);
  const drums = admin.getByText(/¿A quién se le bota la leche\?|¿Quién apareció\?/);
  const nextDrums = async () => {
    do await next();
    while (!(await drums.isVisible()));
  };

  await test.step('orders the awards and starts', async () => {
    await admin.goto('/admin/etapa');
    const awards = admin.locator('app-gala-desk ol li strong');
    await expect(awards).toHaveCount(7);
    const [first, second] = await awards.allTextContents();
    await admin.getByRole('button', { name: `Bajar ${first}` }).click();
    await expect(awards.first()).toHaveText(second);
    await admin.reload();
    await expect(awards.first()).toHaveText(second);
    await admin.getByRole('button', { name: `Subir ${first}` }).click();
    await expect(awards.first()).toHaveText(first);
    await admin.getByRole('button', { name: 'Empezar la gala' }).click();
    await admin.getByRole('button', { name: 'Sí, empezar' }).click();
    await goOnStage(admin);
    await expect(admin.getByText('La gala', { exact: true })).toBeVisible();
  });

  await test.step('a reload in the drums goes on in the drums', async () => {
    await nextDrums();
    await admin.reload();
    await goOnStage(admin);
    await expect(drums).toBeVisible();
    await expect(winners(admin)).toHaveCount(0);
  });

  await test.step('and with a winner out, shows the same one', async () => {
    await next();
    const said = await winners(admin).textContent();
    await admin.reload();
    await goOnStage(admin);
    await expect(winners(admin)).toHaveText(said!);
  });

  await test.step('without a connection it waits, and then reveals the tie', async () => {
    await nextDrums();
    await admin.context().setOffline(true);
    await admin.keyboard.press('ArrowRight');
    await expect(admin.getByRole('alert')).toContainText('No hay conexión');
    await expect(winners(admin)).toHaveCount(0);
    await admin.context().setOffline(false);
    await next();
    await expect(winners(admin)).toContainText('¡Aparecieron!');
  });

  await test.step('nobody won the third one', async () => {
    await nextDrums();
    await next();
    await expect(winners(admin)).toContainText('Se secó la leche');
  });

  await test.step('meanwhile the group cannot see any winner', async () => {
    await member.reload();
    await expect(heading(member)).toHaveText('Gala');
    await member.goto('/palmares');
    await expect(member.getByText('Aquí van a salir los ganadores')).toBeVisible();
    const heard = await memberHeard();
    expect(heard.some(({ source }) => source.endsWith('/list_winners'))).toBe(true);
    expect(rows(heard, '/list_winners')).toEqual([]);
    await member.goto('/gala');
    await expect(member).toHaveURL('/');
  });

  await test.step('goes on until the closing', async () => {
    const closing = admin.getByRole('heading', { name: 'Se acabó la leche' });
    while (!(await closing.isVisible())) await next();
    await expect(admin.getByText('Nadie', { exact: true })).toHaveCount(1);
  });

  await test.step('nothing told the winners ahead, not even to the admin', async () => {
    const programme = rows(await adminHeard(), '/admin_gala');
    const hidden = programme.filter(({ revealed_at }) => revealed_at === null);
    expect(hidden.length).toBeGreaterThan(0);
    expect(hidden.every(({ winner_ids }) => winner_ids === null)).toBe(true);
  });

  await test.step('ends the gala, and everyone sees the winners', async () => {
    await admin.goto('/admin/etapa');
    await admin.getByRole('button', { name: 'Terminar la gala' }).click();
    await admin.getByRole('button', { name: 'Sí, terminar' }).click();
    await expect(admin.getByText('No hay premios en marcha')).toBeVisible();
    await member.goto('/');
    await expect(heading(member)).toHaveText(/Milky Awards \d{4}/);
    await expect(member.locator('app-award-list > ul > li')).toHaveCount(7);
    await expect(member.getByText('Nadie. Se secó la leche.')).toHaveCount(1);
  });
});

test('an admin rehearses with everything moving, without touching the database', async ({ page }) => {
  await page.route(/youtube|ytimg/, (route) => route.abort());
  await signInAs(page, 'admin@local.test');
  await page.goto('/gala/ensayo');
  await page.getByRole('button', { name: 'Salir a escena' }).waitFor();
  const asked: string[] = [];
  page.on('request', (request) => {
    if (request.url().startsWith(environment.supabaseUrl)) asked.push(request.url());
  });
  await goOnStage(page);
  const closing = page.getByRole('heading', { name: 'Se acabó la leche' });
  await expect(async () => {
    await page.keyboard.press('ArrowRight');
    await expect(closing).toBeAttached({ timeout: 60 });
  }).toPass({ intervals: [0], timeout: 30_000 });
  await expect(page.locator('li', { hasText: 'Peor excusa' })).toContainText('Fulano y Tía Ángela');
  expect(asked).toEqual([]);
});
