import { aMember, DUENA, FakeMemberAdmin, JEFA } from '../../data/fakes/fake-members';
import { renderScreen } from '../../testing/render-screen';
import { Members } from './members';

const boss = () =>
  aMember({ id: 'jefa', display_name: 'La Jefa', discord_username: 'jefa', is_admin: true });

describe('Members', () => {
  it('says who has never signed in', async () => {
    const members = new FakeMemberAdmin([
      boss(),
      aMember({ id: 'x', display_name: 'Fantasma', discord_username: 'fantasma', user_id: null }),
    ]);
    const { row, has } = await renderScreen(Members, { members });
    expect(has('No ha entrado nunca', row('Fantasma'))).toBe(true);
    expect(has('No ha entrado nunca', row('La Jefa'))).toBe(false);
  });

  it('invites someone', async () => {
    const members = new FakeMemberAdmin([boss()]);
    const { fill, press, row, has } = await renderScreen(Members, { members });
    await fill('Nombre', 'Mengana');
    await fill('Usuario de Discord', 'mengana');
    await press('Invitar');
    expect(has('@mengana', row('Mengana'))).toBe(true);
  });

  it('invites someone who can only be nominated', async () => {
    const members = new FakeMemberAdmin([boss()]);
    const { fill, press, row, has } = await renderScreen(Members, { members });
    await fill('Nombre', 'Primo Juan');
    await press('Invitar');
    expect(members.members[1].discord_username).toBeNull();
    expect(has('Solo se puede nominar', row('Primo Juan'))).toBe(true);
    expect(has('No ha entrado nunca', row('Primo Juan'))).toBe(false);
    expect(has('@', row('Primo Juan'))).toBe(false);
  });

  it('needs a username for an admin', async () => {
    const members = new FakeMemberAdmin([boss()]);
    const { fill, press, has } = await renderScreen(Members, { members });
    await fill('Nombre', 'Primo Juan');
    await fill('Es admin', true);
    await press('Invitar');
    expect(has('Un admin tiene que poder entrar')).toBe(true);
  });

  it('explains a repeated username and keeps what was written', async () => {
    const members = new FakeMemberAdmin([boss()]);
    const { page, fill, press, has } = await renderScreen(Members, { members });
    await fill('Nombre', 'Otra');
    await fill('Usuario de Discord', 'jefa');
    await press('Invitar');
    expect(has('Ese usuario de Discord ya está en la lista.')).toBe(true);
    expect(page.querySelector('input')?.value).toBe('Otra');
  });

  it('corrects the username of someone who has never signed in', async () => {
    const pending = aMember({ discord_id: null, user_id: null });
    const members = new FakeMemberAdmin([boss(), pending]);
    const { row, press, fill, has } = await renderScreen(Members, { members });
    await press('Editar', row('Fulano'));
    await fill('Usuario de Discord', 'fulanito', row('Fulano'));
    await press('Guardar', row('Fulano'));
    expect(has('@fulanito', row('Fulano'))).toBe(true);
    expect(has('Guardar')).toBe(false);
  });

  it('keeps the account of someone who has, and says what to do if they lost it', async () => {
    const members = new FakeMemberAdmin([boss(), aMember()]);
    const { row, press, fill, has } = await renderScreen(Members, { members });
    await press('Editar', row('Fulano'));
    expect(has('Usuario de Discord', row('Fulano'))).toBe(false);
    expect(has('Si perdió esa cuenta', row('Fulano'))).toBe(true);
    await fill('Nombre', 'Fulanito', row('Fulano'));
    await press('Guardar', row('Fulano'));
    expect(members.members[1]).toMatchObject({
      display_name: 'Fulanito',
      discord_username: 'fulano',
    });
  });

  it('removes someone after confirming, and lets them back in', async () => {
    const members = new FakeMemberAdmin([boss(), aMember()]);
    const { row, press, has } = await renderScreen(Members, { members });
    await press('Sacar', row('Fulano'));
    expect(members.members[1].active).toBe(true);
    await press('Sí, sacar', row('Fulano'));
    expect(members.members[1].active).toBe(false);
    expect(has('Fuera de la lista', row('Fulano'))).toBe(true);
    await press('Volver a meter', row('Fulano'));
    expect(members.members[1].active).toBe(true);
  });

  it('refuses to lose the last admin', async () => {
    const { row, press, has } = await renderScreen(Members, {
      members: new FakeMemberAdmin([boss()]),
    });
    await press('Sacar', row('La Jefa'));
    await press('Sí, sacar', row('La Jefa'));
    expect(has('No nos podemos quedar sin admins', row('La Jefa'))).toBe(true);
  });

  describe('the owner', () => {
    const owner = () => aMember({ ...DUENA, discord_username: 'duena' });

    it('cannot be edited or removed by other admins', async () => {
      const members = new FakeMemberAdmin([owner(), aMember()]);
      const { row, has } = await renderScreen(Members, { members, member: JEFA });
      expect(has('Manda en los premios', row('La Dueña'))).toBe(true);
      expect(has('Editar', row('La Dueña'))).toBe(false);
      expect(has('Sacar', row('La Dueña'))).toBe(false);
      expect(has('Sacar', row('Fulano'))).toBe(true);
    });

    it('changes only their own name', async () => {
      const members = new FakeMemberAdmin([owner()]);
      const { row, press, fill, has } = await renderScreen(Members, { members, member: DUENA });
      expect(has('Sacar', row('La Dueña'))).toBe(false);
      await press('Editar', row('La Dueña'));
      expect(has('Usuario de Discord', row('La Dueña'))).toBe(false);
      expect(has('Es admin', row('La Dueña'))).toBe(false);
      await fill('Nombre', 'Doña', row('La Dueña'));
      await press('Guardar', row('La Dueña'));
      expect(members.members[0]).toMatchObject({
        display_name: 'Doña',
        discord_username: 'duena',
        is_admin: true,
      });
    });
  });
});
