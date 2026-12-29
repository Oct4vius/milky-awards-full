import { join } from 'node:path';
import { expect, Page, test } from '@playwright/test';
import { resetToNominations } from './database';
import { signInAs } from './session';
import { Answer, listen } from './traffic';

const CLIP = 'La remontada';
const PERSON = 'El que siempre llega tarde';

const ADMIN = ['Admin Local', '5eed0000-0000-0000-0000-000000000001'] as const;
const MEMBER = ['Miembro Local', '5eed0000-0000-0000-0000-000000000002'] as const;

test.beforeEach(() => resetToNominations());

const status = (page: Page, text: string) => expect(page.getByText(text)).toBeVisible();
const card = (page: Page, text: string) => page.getByRole('listitem').filter({ hasText: text });

/** Goes to a category from the page where they are nominated. */
async function goTo(page: Page, category: string) {
  await page.getByRole('link', { name: category }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(category);
}

test('the group nominates, from the first choice to the vote', async ({ browser }) => {
  const open = async (email: string) => {
    const page = await (await browser.newContext()).newPage();
    const heard = listen(page);
    await signInAs(page, email);
    return { page, heard };
  };
  const [{ page: member, heard: memberHeard }, { page: admin, heard: adminHeard }] =
    await Promise.all([open('miembro@local.test'), open('admin@local.test')]);

  await test.step('a member adds someone who was missing', async () => {
    await status(member, 'Llevas 0 de 7');
    await member.getByRole('link', { name: 'Nominar' }).click();
    await goTo(member, PERSON);
    await member.getByLabel('Busca a alguien').fill('Compadre Nuevo');
    await member.getByRole('button', { name: 'Añadir a Compadre Nuevo' }).click();
    await member.getByRole('button', { name: 'Sí, añadir' }).click();
    await status(member, 'Nominaste a Compadre Nuevo');
    await member.getByLabel('Busca a alguien').fill('');
    await member.getByText('Zutano', { exact: true }).click();
    await status(member, 'Nominaste a Compadre Nuevo y Zutano. Te caben 2 más.');
  });

  await test.step('and sends a clip, which waits for an admin', async () => {
    await goTo(member, 'Clip del año');
    await member.getByRole('button', { name: 'Mandar un clip' }).click();
    await member.getByLabel('Título').fill(CLIP);
    await member.getByLabel('Escoge el video').setInputFiles(join(__dirname, 'clip.webm'));
    await member.getByRole('button', { name: 'Mandar', exact: true }).click();
    await status(member, 'Falta que un admin lo mire');
    await status(member, `Nominaste «${CLIP}»`);
    await member.reload();
    await status(member, 'Llevas 2 de 7');
  });

  await test.step('sends another, which is nominated too, and takes it back', async () => {
    // Its card, not its name in the list of all the categories.
    const regret = member.locator('fieldset').getByRole('listitem').filter({ hasText: 'Me arrepentí' });
    await member.getByRole('button', { name: 'Mandar otro clip' }).click();
    await member.getByLabel('Título').fill('Me arrepentí');
    await member.getByText('Enlace de YouTube').click();
    await member.getByLabel('Pega el enlace').fill('https://youtu.be/dQw4w9WgXcQ');
    await member.getByRole('button', { name: 'Mandar', exact: true }).click();
    await expect(regret).toContainText('Lo mandaste tú');
    await status(member, `Nominaste «${CLIP}» y «Me arrepentí»`);
    await regret.getByRole('button', { name: 'Quitar' }).click();
    await member.getByRole('button', { name: 'Sí, quitar' }).click();
    await expect(regret).toHaveCount(0);
    await expect(member.getByRole('button', { name: `Ver ${CLIP}` })).toBeVisible();
  });

  await test.step('nobody else sees it yet, not even an admin who nominates', async () => {
    await admin.goto('/nominar');
    await goTo(admin, 'Clip del año');
    await expect(card(admin, 'La caída del siglo')).toBeVisible();
    await expect(card(admin, CLIP)).toHaveCount(0);
  });

  await test.step('an admin sees who sent it, watches it and approves it', async () => {
    await admin.goto('/admin/clips');
    await expect(card(admin, CLIP)).toContainText('Lo mandó Miembro Local');
    await admin.getByRole('button', { name: `Ver ${CLIP}` }).click();
    await expect(admin.locator('video')).toHaveJSProperty('videoWidth', 32);
    await card(admin, CLIP).getByRole('button', { name: 'Aprobar' }).click();
    await expect(card(admin, CLIP).getByRole('button', { name: 'Aprobar' })).toHaveCount(0);

    const other = card(admin, 'A las tres de la mañana');
    await other.getByRole('button', { name: 'Rechazar' }).click();
    await other.getByRole('button', { name: 'Sí, rechazar' }).click();
    await status(admin, 'No queda ninguno por revisar');
  });

  await test.step('someone invited late nominates that clip', async () => {
    await admin.getByRole('link', { name: 'Invitados' }).click();
    await admin.getByLabel('Nombre').fill('Llegó Tarde');
    await admin.getByLabel('Usuario de Discord').fill('intruso_local');
    await admin.getByRole('button', { name: 'Invitar' }).click();
    await expect(card(admin, 'Llegó Tarde')).toBeVisible();

    const { page: late, heard } = await open('intruso@local.test');
    await late.getByRole('link', { name: 'Nominar' }).click();
    await goTo(late, 'Clip del año');
    await card(late, CLIP).getByText('Nominar').click();
    await status(late, `Nominaste «${CLIP}»`);
    await late.getByRole('button', { name: `Ver ${CLIP}` }).click();
    await expect(late.locator('video')).toHaveJSProperty('videoWidth', 32);
    expectSilenceAbout(identityOf(await memberHeard(), ...MEMBER), await heard());
  });

  await test.step('the admin nominates too', async () => {
    await admin.goto('/nominar');
    await goTo(admin, PERSON);
    await admin.getByText('Tía Ángela', { exact: true }).click();
    await status(admin, 'Nominaste a Tía Ángela');
    await goTo(admin, 'Clip del año');
    await card(admin, 'La caída del siglo').getByText('Nominar').click();
    await status(admin, 'Nominaste «La caída del siglo»');
  });

  await test.step('the admin closes, drops what lacks candidates and moves on', async () => {
    await admin.goto('/admin/etapa');
    await admin.getByRole('button', { name: 'Cerrar ahora' }).click();
    await admin.getByRole('button', { name: 'Sí, cerrar' }).click();
    // The rows, not their buttons: the button of the one that is leaving comes back for a moment.
    const lacking = card(admin, 'Le faltan candidatos');
    for (const left of [5, 4, 3, 2, 1]) {
      await expect(lacking).toHaveCount(left);
      await lacking.first().getByRole('button', { name: 'Sacar', exact: true }).click();
      await lacking.first().getByRole('button', { name: 'Sí, sacar' }).click();
    }
    await expect(card(admin, PERSON)).toContainText('Tiene con qué competir');
    await admin.getByLabel('Cierre de Votación').fill(`${new Date().getFullYear() + 1}-12-31T20:00`);
    await admin.getByRole('button', { name: 'Pasar a Votación' }).click();
    await admin.getByRole('button', { name: 'Sí, pasar' }).click();
    await status(admin, 'Vamos por Votación');

    await member.goto('/');
    await expect(member.getByRole('heading', { level: 1 })).toHaveText('Votación');
  });

  await test.step('nothing said who sent or nominated what', async () => {
    const toMember = await memberHeard();
    const toAdmin = await adminHeard();
    expectSilenceAbout(identityOf(toAdmin, ...ADMIN), toMember);

    const reviewing = /admin_list_clips$/; // the one place where admins see who sent a clip
    expect(toAdmin.some(({ source, body }) => reviewing.test(source) && body.includes('Miembro Local'))).toBe(true);
    expectSilenceAbout(
      identityOf(toMember, ...MEMBER),
      toAdmin.filter(({ source }) => !reviewing.test(source)),
    );
    const statuses = toAdmin.filter(({ source }) => /admin_nomination_status$/.test(source));
    expect(statuses.length).toBeGreaterThan(0);
    for (const { body } of statuses) {
      const rows: object[] = JSON.parse(body.slice(body.indexOf('\n') + 1) || '[]');
      for (const row of rows) {
        expect(Object.keys(row).sort()).toEqual(['category_id', 'enough', 'pending_clips', 'title']);
      }
    }
  });
});

/** Lists of people name everyone, and say nothing about what they did. */
const PEOPLE = /\/(members|claim_membership|admin_save_member|admin_list_members)$/;

/** Every way to tell who someone is: their name, their account and their number in the list. */
function identityOf(heard: Answer[], name: string, account: string): string[] {
  const claim = heard.find(({ source }) => source.endsWith('/claim_membership'))!;
  const id = claim.body.match(/"id"\s*:\s*"([0-9a-f-]{36})"/)![1];
  return [name, account, id];
}

/** No answer, apart from the lists of people, may tell who they are. */
function expectSilenceAbout(identity: string[], heard: Answer[]) {
  const others = heard.filter(({ source }) => !PEOPLE.test(source));
  expect(others.some(({ source }) => source.endsWith('/list_clips'))).toBe(true);
  for (const mark of identity) {
    const telling = others.filter(({ body }) => body.includes(mark));
    expect(telling.map(({ source }) => source)).toEqual([]);
  }
}
