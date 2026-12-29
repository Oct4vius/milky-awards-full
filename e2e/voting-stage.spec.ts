import { expect, Page, test } from '@playwright/test';
import { resetToVoting } from './database';
import { ADMIN, MEMBER, signInAs } from './session';
import { expectSilenceAbout, identityOf, listen } from './traffic';

test.beforeEach(() => resetToVoting());

const status = (page: Page, text: string) => expect(page.getByText(text)).toBeVisible();

test('the group votes, from the first choice to the gala', async ({ browser }) => {
  const open = async (email: string) => {
    const page = await (await browser.newContext()).newPage();
    const heard = listen(page);
    await signInAs(page, email);
    return { page, heard };
  };
  const [{ page: member, heard: memberHeard }, { page: admin, heard: adminHeard }] =
    await Promise.all([open('miembro@local.test'), open('admin@local.test')]);

  await test.step('a member votes for someone and changes their mind', async () => {
    await status(member, 'Llevas 0 de 7');
    await member.getByRole('link', { name: 'Votar' }).click();
    await expect(member.getByRole('radio', { name: 'Miembro Local' })).toBeDisabled();
    await member.getByText('Zutano', { exact: true }).click();
    await status(member, 'Votaste por Zutano.');
    await member.getByText('Tía Ángela', { exact: true }).click();
    await status(member, 'Votaste por Tía Ángela.');
    await member.reload();
    await status(member, 'Llevas 1 de 7');
  });

  await test.step('and goes through the rest', async () => {
    for (let voted = 1; voted < 7; voted++) {
      await member.getByRole('link', { name: 'Siguiente' }).click();
      await status(member, 'Tienes un solo voto');
      await member.locator('fieldset label', { has: member.locator('input:enabled') }).first().click();
      await status(member, 'Votaste por');
    }
    await status(member, 'Ya votaste en todas.');
    await member.getByRole('link', { name: 'Listo, a la portada' }).click();
    await status(member, 'Ya terminaste');
  });

  await test.step('an admin knows how many finished, and moves on to the gala', async () => {
    await admin.goto('/votar');
    await status(admin, 'Llevas 0 de 7');
    await admin.goto('/admin/etapa');
    await status(admin, 'Terminaron 1 de 3.');
    await admin.getByRole('button', { name: 'Cerrar ahora' }).click();
    await admin.getByRole('button', { name: 'Sí, cerrar' }).click();
    await admin.getByRole('button', { name: 'Pasar a Gala' }).click();
    await admin.getByRole('button', { name: 'Sí, pasar' }).click();
    await status(admin, 'Vamos por Gala');
  });

  await test.step('everyone still sees their own votes', async () => {
    await member.goto('/votar');
    await status(member, 'Ya cerró. Esto fue lo que votaste.');
    await status(member, 'Tía Ángela');
    await admin.goto('/votar');
    await expect(admin.getByText('Sin votar')).toHaveCount(7);
  });

  await test.step('nothing said who voted, nor for whom', async () => {
    const toMember = await memberHeard();
    const toAdmin = await adminHeard();
    // The member competes, so their name is on the ballot: only their account must stay out.
    const [, account] = identityOf(toAdmin, ...ADMIN);
    expectSilenceAbout([account], toMember);
    expectSilenceAbout([identityOf(toMember, ...MEMBER)[1]], toAdmin);

    const rows = (source: string, heard = toAdmin) =>
      heard
        .filter((answer) => answer.source.endsWith(source))
        .flatMap(({ body }): Record<string, unknown>[] => JSON.parse(body.slice(body.indexOf('\n') + 1) || '[]'));
    const votes = rows('/list_votes');
    expect(votes.length).toBeGreaterThan(0);
    expect(votes.every(({ finalist_id }) => finalist_id === null)).toBe(true);
    for (const finalist of rows('/list_finalists')) {
      expect(Object.keys(finalist).sort()).toEqual([
        'avatar_url', 'category_id', 'id', 'mine', 'name', 'path', 'youtube_id',
      ]);
    }
    for (const row of rows('/admin_voting_status')) {
      expect(Object.keys(row).sort()).toEqual(['finished', 'voters']);
    }
  });
});
