import { aCategory, FakeCategories } from '../../data/fakes/fake-categories';
import { renderScreen } from '../../testing/render-screen';
import { ReviewCategories } from './review-categories';

const pending = () =>
  aCategory({
    id: 'p',
    title: 'peor escusa',
    status: 'suggested',
    kind: null,
    suggested_by_name: 'Fulano',
  });

describe('ReviewCategories', () => {
  it('shows who suggested each one and approves it with its title fixed', async () => {
    const categories = new FakeCategories([pending()]);
    const { page, row, has, fill, press, button } = await renderScreen(ReviewCategories, {
      categories,
    });
    const item = () => page.querySelector('li')!;
    expect(has('Fulano', item())).toBe(true);
    expect(button('Aprobar', item()).disabled).toBe(true);

    await fill('Título', 'Peor excusa', item());
    await fill('De persona', true, item());
    await press('Aprobar', item());
    expect(categories.items[0]).toMatchObject({
      title: 'Peor excusa',
      kind: 'person',
      status: 'approved',
    });
    expect(has('Aprobar', row('Peor excusa'))).toBe(false);
    expect(has('No hay nada por revisar.')).toBe(true);
  });

  it('rejects, and can change its mind', async () => {
    const categories = new FakeCategories([pending()]);
    const { page, press, fill } = await renderScreen(ReviewCategories, { categories });
    await press('Rechazar');
    expect(categories.items[0].status).toBe('rejected');
    await fill('De momento', true, page.querySelector('li')!);
    await press('Aprobar');
    expect(categories.items[0]).toMatchObject({ status: 'approved', kind: 'moment' });
  });

  it('explains a title that collides', async () => {
    const categories = new FakeCategories([pending(), aCategory({ title: 'Repetida' })]);
    const { page, fill, press, has } = await renderScreen(ReviewCategories, { categories });
    const item = page.querySelector('li')!;
    await fill('Título', 'Repetida', item);
    await fill('De persona', true, item);
    await press('Aprobar', item);
    expect(has('Esa vaina ya existe', item)).toBe(true);
  });

  it('adds a required one', async () => {
    const categories = new FakeCategories();
    const { page, fill, press, button, row, has } = await renderScreen(ReviewCategories, {
      categories,
    });
    const form = page.querySelector('form')!;
    await fill('Título', 'Jugador del año', form);
    expect(button('Añadir obligatoria', form).disabled).toBe(true);
    await fill('De persona', true, form);
    await press('Añadir obligatoria', form);
    expect(has('Obligatoria', row('Jugador del año'))).toBe(true);
  });

  it('deletes only after confirming', async () => {
    const categories = new FakeCategories([aCategory({ title: 'Sobra' })]);
    const { row, press } = await renderScreen(ReviewCategories, { categories });
    await press('Borrar', row('Sobra'));
    expect(categories.items).toHaveLength(1);
    await press('Sí, borrar', row('Sobra'));
    expect(categories.items).toHaveLength(0);
  });
});
