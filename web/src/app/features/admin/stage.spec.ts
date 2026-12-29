import { aCutLine, anEdition, FakeEditions } from '../../data/fakes/fake-editions';
import { DUENA, JEFA } from '../../data/fakes/fake-members';
import { renderScreen } from '../../testing/render-screen';
import { Stage } from './stage';

const past = () => new Date(Date.now() - 1000).toISOString();

describe('Stage', () => {
  it('opens a new edition, reading the date in local time', async () => {
    const editions = new FakeEditions(null);
    const { fill, press, button, has } = await renderScreen(Stage, { editions });
    await fill('Año', '2027');
    expect(button('Abrir los premios').disabled).toBe(true);
    await fill('Cierre de Categorías', '2099-03-05T20:00');
    await press('Abrir los premios');
    expect(editions.result).toBeNull();
    await press('Sí, abrir');
    expect(editions.result).toMatchObject({
      year: 2027,
      categories_close_at: new Date(2099, 2, 5, 20, 0).toISOString(),
    });
    expect(has('Milky Awards 2027')).toBe(true);
  });

  it('moves the deadline', async () => {
    const editions = new FakeEditions();
    const { fill, press } = await renderScreen(Stage, { editions });
    await fill('Nuevo cierre', '2099-01-01T12:00');
    await press('Cambiar el cierre');
    expect(editions.result).toMatchObject({
      categories_close_at: new Date(2099, 0, 1, 12, 0).toISOString(),
    });
  });

  it('refuses a date in the past', async () => {
    const { fill, press, has } = await renderScreen(Stage, {});
    await fill('Nuevo cierre', '2020-01-01T12:00');
    await press('Cambiar el cierre');
    expect(has('Esa fecha ya pasó')).toBe(true);
  });

  it('closes now only after confirming', async () => {
    const editions = new FakeEditions();
    const { press, has } = await renderScreen(Stage, { editions });
    await press('Cerrar ahora');
    expect(has('Cerrada')).toBe(false);
    await press('Sí, cerrar');
    expect(has('Cerrada')).toBe(true);
  });

  it('previews the cut without offering to move on while it is open', async () => {
    const editions = new FakeEditions();
    editions.cut = [aCutLine({ title: 'Entra' }), aCutLine({ title: 'Sale', outcome: 'out' })];
    const { row, has } = await renderScreen(Stage, { editions });
    expect(row('Entra').closest('section')?.textContent).toContain('Entran');
    expect(row('Sale').closest('section')?.textContent).toContain('Se quedan fuera');
    expect(has('Pasar a Nominados')).toBe(false);
  });

  it('moves on only with the exact tiebreak and a date, after confirming', async () => {
    const editions = new FakeEditions(anEdition({ categories_close_at: past() }));
    editions.cut = [
      aCutLine({ title: 'Segura', open_places: 1 }),
      aCutLine({ category_id: 'a', title: 'Empatada A', outcome: 'tied', open_places: 1 }),
      aCutLine({ category_id: 'b', title: 'Empatada B', outcome: 'tied', open_places: 1 }),
    ];
    const { fill, press, button, has } = await renderScreen(Stage, { editions });
    const next = () => button('Pasar a Nominados');
    expect(has('Elige 1')).toBe(true);
    await fill('Cierre de Nominados', '2099-01-01T12:00');
    expect(next().disabled).toBe(true);
    await fill('Empatada A', true);
    expect(next().disabled).toBe(false);
    await fill('Empatada B', true);
    expect(next().disabled).toBe(true);
    await fill('Empatada A', false);
    await press('Pasar a Nominados');
    expect(editions.closedWith).toBeNull();
    await press('Sí, pasar');
    expect(editions.closedWith).toEqual({
      tiebreak: ['b'],
      nominationsCloseAt: new Date(2099, 0, 1, 12, 0),
    });
    expect(has('Vamos por Nominados')).toBe(true);
  });

  it('forgets a tiebreak that no longer applies', async () => {
    const editions = new FakeEditions(anEdition({ categories_close_at: past() }));
    const tie = (...ids: string[]) =>
      ids.map((id) =>
        aCutLine({ category_id: id, title: `Empate ${id}`, outcome: 'tied', open_places: 1 }),
      );
    editions.cut = tie('a', 'b');
    const { fill, press, button } = await renderScreen(Stage, { editions });
    await fill('Empate a', true);

    editions.cut = tie('c', 'd');
    await fill('Nuevo cierre', '2099-01-01T12:00');
    await press('Cambiar el cierre');
    await press('Cerrar ahora');
    await press('Sí, cerrar');
    await fill('Cierre de Nominados', '2099-01-01T12:00');
    expect(button('Pasar a Nominados').disabled).toBe(true);
    await fill('Empate c', true);
    expect(button('Pasar a Nominados').disabled).toBe(false);
  });

  it('shows the new result when it changed before moving on', async () => {
    const editions = new FakeEditions(anEdition({ categories_close_at: past() }));
    editions.cut = [aCutLine({ title: 'Sola' })];
    const { fill, press, has } = await renderScreen(Stage, { editions });
    editions.cut = [aCutLine({ title: 'Nueva', outcome: 'tied', open_places: 1 })];
    await fill('Cierre de Nominados', '2099-01-01T12:00');
    await press('Pasar a Nominados');
    await press('Sí, pasar');
    expect(has('Hay un empate')).toBe(true);
    expect(has('Nueva')).toBe(true);
  });

  it('deletes the awards after saying what is lost', async () => {
    const editions = new FakeEditions();
    editions.contents = { categories: 12, supports: 1 };
    const { press, has, button } = await renderScreen(Stage, { editions, member: DUENA });
    await press('Borrar estos premios');
    expect(has('Se pierden 12 categorías y 1 apoyo')).toBe(true);
    expect(editions.result).not.toBeNull();
    await press('Sí, borrar');
    expect(editions.result).toBeNull();
    expect(button('Abrir los premios')).toBeTruthy();
  });

  it('says so when there is nothing to lose', async () => {
    const { press, has } = await renderScreen(Stage, { member: DUENA });
    await press('Borrar estos premios');
    expect(has('Todavía no tienen categorías')).toBe(true);
  });

  it('does not delete awards that already moved on', async () => {
    const editions = new FakeEditions();
    const { press, has } = await renderScreen(Stage, { editions, member: DUENA });
    await press('Borrar estos premios');
    editions.result = anEdition({ stage: 'nominations' });
    await press('Sí, borrar');
    expect(has('Esa etapa no es la de ahora')).toBe(true);
    expect(editions.result).not.toBeNull();
  });

  it('offers no deletion after the first stage', async () => {
    const editions = new FakeEditions(anEdition({ stage: 'nominations' }));
    const { has } = await renderScreen(Stage, { editions, member: DUENA });
    expect(has('Vamos por Nominados')).toBe(true);
    expect(has('Borrar estos premios')).toBe(false);
  });

  it('offers no deletion to other admins', async () => {
    const { has } = await renderScreen(Stage, { member: JEFA });
    expect(has('Vamos por Categorías')).toBe(true);
    expect(has('Borrar estos premios')).toBe(false);
  });
});
