import { expect, test } from '@playwright/test';
import { resetData } from './database';
import { claimAtOnce, signInAs } from './session';

const IDEA = 'Rey del ragequit';

test.beforeEach(() => resetData());

test('the group picks its categories, from the first idea to nominations', async ({ browser }) => {
  const [member, admin] = await Promise.all(
    ['miembro@local.test', 'admin@local.test'].map(async (email) => {
      const page = await (await browser.newContext()).newPage();
      await signInAs(page, email);
      return page;
    }),
  );
  const idea = member.getByRole('listitem').filter({ hasText: IDEA });

  await test.step('a member looks at what comes next, and returns', async () => {
    const title = member.getByRole('heading', { level: 1 });
    await member.getByRole('button', { name: 'Gala' }).click();
    await expect(title).toHaveText('Gala');
    await expect(member.getByText('Todavía no empieza.')).toBeVisible();
    await member.getByRole('button', { name: 'Categorías' }).click();
    await expect(title).toHaveText('Categorías');
  });

  await test.step('a member suggests', async () => {
    await member.getByRole('link', { name: 'Escoger categorías' }).click();
    await member.getByLabel('Título').fill(IDEA);
    await member.getByRole('button', { name: 'Mandar sugerencia' }).click();
    await expect(idea).toContainText('Esperando a que un admin la mire');
  });

  await test.step('an admin approves it and rejects the rest', async () => {
    await admin.getByRole('link', { name: 'Admin', exact: true }).click();
    await admin.getByRole('navigation').getByRole('link', { name: 'Categorías' }).click();
    const pending = admin.locator('section', { hasText: 'Por revisar' }).getByRole('listitem');
    await expect(pending).toHaveCount(3);
    const mine = pending.last();
    await expect(mine.getByLabel('Título')).toHaveValue(IDEA);
    await mine.getByLabel('De persona').check();
    await mine.getByRole('button', { name: 'Aprobar' }).click();
    for (const left of [2, 1]) {
      await expect(pending).toHaveCount(left);
      await pending.first().getByRole('button', { name: 'Rechazar' }).click();
    }
    await expect(admin.getByText('No hay nada por revisar.')).toBeVisible();
  });

  await test.step('the member supports it, and it stays supported', async () => {
    await member.reload();
    await idea.getByRole('button', { name: 'Ete tiene que ir' }).click();
    await expect(idea).toContainText('1');
    await member.waitForLoadState('networkidle');
    await member.reload();
    await expect(idea.getByRole('button', { name: 'Mentira ete no va no' })).toBeVisible();
    await expect(idea).toContainText('1');
  });

  await test.step('the admin closes while the member still has the page open', async () => {
    await admin.getByRole('link', { name: 'Etapa' }).click();
    await admin.getByRole('button', { name: 'Cerrar ahora' }).click();
    await admin.getByRole('button', { name: 'Sí, cerrar' }).click();
    await expect(admin.getByText('Cerrada', { exact: true })).toBeVisible();

    await idea.getByRole('button').click();
    await expect(idea.getByRole('alert')).toContainText('Ya eso cerró, mi loco.');
    await expect(idea).toContainText('1');
    await expect(member.getByText('Cerrado. Se está contando.')).toBeVisible();
    await expect(member.getByRole('button', { name: 'Mandar sugerencia' })).toHaveCount(0);
  });

  await test.step('the admin moves on to nominations', async () => {
    await expect(admin.getByRole('listitem').filter({ hasText: IDEA })).toContainText('1 apoyo');
    const nextYear = new Date().getFullYear() + 1;
    await admin.getByLabel('Cierre de Nominados').fill(`${nextYear}-12-31T20:00`);
    await admin.getByRole('button', { name: 'Pasar a Nominados' }).click();
    await admin.getByRole('button', { name: 'Sí, pasar' }).click();
    await expect(admin.getByText('Vamos por Nominados')).toBeVisible();

    await member.goto('/');
    await expect(member.getByRole('heading', { level: 1 })).toHaveText('Nominados');
    await member.goto('/categorias');
    await expect(member.locator('section', { hasText: 'Las que van' })).toContainText(IDEA);
  });
});

test('an admin deletes awards opened by mistake and opens them again', async ({ page }) => {
  await signInAs(page, 'admin@local.test');
  await page.goto('/admin/etapa');
  await page.getByRole('button', { name: 'Borrar estos premios' }).click();
  await expect(page.getByText(/Se pierden \d+ categorías y \d+ apoyos/)).toBeVisible();
  await page.getByRole('button', { name: 'Sí, borrar' }).click();
  await expect(page.getByText('No hay premios en marcha.')).toBeVisible();

  const year = new Date().getFullYear();
  await page.getByLabel('Cierre de Categorías').fill(`${year + 1}-12-31T20:00`);
  await page.getByRole('button', { name: 'Abrir los premios' }).click();
  await page.getByRole('button', { name: 'Sí, abrir' }).click();
  await expect(page.getByText(`Milky Awards ${year}`)).toBeVisible();
  await expect(page.getByText('Todavía no hay ninguna categoría aprobada.')).toBeVisible();
});

test('the first sign-in works in several tabs at once', async ({ page }) => {
  const statuses = await claimAtOnce(page, 'miembro@local.test', 8);
  expect(statuses).toEqual(Array(8).fill(200));
});

test('someone without an invite stays outside', async ({ page }) => {
  await signInAs(page, 'intruso@local.test');
  await expect(page).toHaveURL('/sin-invitacion');
  await page.goto('/categorias');
  await expect(page).toHaveURL('/sin-invitacion');
});

test('members cannot open admin pages', async ({ page }) => {
  await signInAs(page, 'miembro@local.test');
  await page.goto('/admin/etapa');
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('link', { name: 'Admin', exact: true })).toHaveCount(0);
});
