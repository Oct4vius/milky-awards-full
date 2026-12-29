import { AppError } from '../../data/app-error';
import { anEdition, HOUR } from '../../data/fakes/fake-editions';
import { FULANO } from '../../data/fakes/fake-members';
import { aPerson, aStep, FakeNominations } from '../../data/fakes/fake-nominations';
import { openPage } from '../../testing/render-screen';

const nominating = (hours = 48.5) =>
  anEdition({
    stage: 'nominations',
    nominations_close_at: new Date(Date.now() + hours * HOUR).toISOString(),
  });

const chosen = (...names: string[]) => ({
  chosen_ids: names.map((name) => `person-${name}`),
  chosen_names: names,
});

/** Three categories of people: only the first one is done. */
function three() {
  return new FakeNominations([
    aStep({ category_id: 'a', title: 'Peor excusa', ...chosen('Luna') }),
    aStep({ category_id: 'b', title: 'El tardón', description: 'Siempre llega tarde.' }),
    aStep({ category_id: 'c', title: 'Jugador del año' }),
  ]);
}

const open = (nominations: FakeNominations, url = '/nominar', edition = nominating()) =>
  openPage(url, { nominations, edition });

describe('Nominate', () => {
  it('starts at the first category left', async () => {
    const { page, has, address } = await open(three());
    expect(page.querySelector('h1')?.textContent).toContain('El tardón');
    expect(has('Siempre llega tarde.')).toBe(true);
    expect(has('Llevas 1 de 3')).toBe(true);
    expect(address()).toBe('/nominar?categoria=b');
  });

  it('goes back and forth', async () => {
    const { page, has, follow } = await open(three());
    const title = () => page.querySelector('h1')?.textContent?.trim();
    await follow('Anterior');
    expect(title()).toBe('Peor excusa');
    expect(has('Anterior')).toBe(false);
    await follow('Siguiente');
    await follow('Siguiente');
    expect(title()).toBe('Jugador del año');
    expect(has('Siguiente')).toBe(false);
  });

  it('goes to any category from the list', async () => {
    const { page, follow } = await open(three());
    await follow('Jugador del año');
    expect(page.querySelector('h1')?.textContent).toContain('Jugador del año');
  });

  it('after the last one, goes to one that was skipped', async () => {
    const { page, follow } = await open(three(), '/nominar?categoria=c');
    await follow('Te falta El tardón');
    expect(page.querySelector('h1')?.textContent).toContain('El tardón');
  });

  it('saves on tap and stays where it was', async () => {
    const nominations = three();
    const { fill, has, address } = await open(nominations);
    await fill('Mengana', true);
    expect(nominations.steps[1].chosen_ids).toEqual(['person-Mengana']);
    expect(has('Nominaste a Mengana.')).toBe(true);
    expect(has('Te caben 3 más.')).toBe(true);
    expect(has('Llevas 2 de 3')).toBe(true);
    expect(address()).toBe('/nominar?categoria=b');
  });

  it('says when everything is done', async () => {
    const nominations = three();
    nominations.steps = [nominations.steps[0]];
    const { has } = await open(nominations);
    expect(has('Ya nominaste en todas')).toBe(true);
    expect(has('Listo, a la portada')).toBe(true);
  });

  it('chooses several, and takes one back', async () => {
    const nominations = three();
    const { page, fill, has } = await open(nominations, '/nominar?categoria=a');
    expect(has('Nominaste a Luna.')).toBe(true);
    await fill('Mengana', true);
    expect(has('Nominaste a Luna y Mengana.')).toBe(true);
    expect(has('Te caben 2 más.')).toBe(true);
    await fill('Luna', false);
    expect(nominations.steps[0].chosen_names).toEqual(['Mengana']);
    expect(has('Nominaste a Mengana.')).toBe(true);
    expect(page.querySelectorAll('input:checked')).toHaveLength(1);
  });

  it('stops at four, and lets change one', async () => {
    const four = ['Ana', 'Beto', 'Caro', 'Dani'];
    const nominations = new FakeNominations([aStep(chosen(...four))]);
    nominations.people = [...four, 'Luna'].map(aPerson);
    const { page, fill, has } = await open(nominations);
    const luna = () => page.querySelector<HTMLInputElement>('input[value="person-Luna"]')!;
    expect(has('Son 4, el tope')).toBe(true);
    expect(luna().disabled).toBe(true);
    await fill('Busca', 'Primo');
    expect(has('Para añadir a alguien, quita antes a otro')).toBe(true);
    expect(has('Añadir a Primo')).toBe(false);
    await fill('Busca', '');
    await fill('Beto', false);
    expect(luna().disabled).toBe(false);
    await fill('Luna', true);
    expect(nominations.steps[0].chosen_names).toEqual(['Ana', 'Caro', 'Dani', 'Luna']);
  });

  it('puts back the previous choice when it fails, and says why', async () => {
    const nominations = three();
    nominations.failure = new AppError('network');
    const { page, fill, has } = await open(nominations, '/nominar?categoria=a');
    await fill('Mengana', true);
    expect(has('No hay conexión')).toBe(true);
    expect(has('Nominaste a Luna.')).toBe(true);
    const checked = page.querySelector('input:checked')?.closest('label');
    expect(checked?.textContent).toContain('Luna');
  });

  it('saves two quick taps in order', async () => {
    const nominations = three();
    let arrive = () => {};
    nominations.delay = new Promise((resolve) => (arrive = resolve));
    const { fill, has } = await open(nominations);
    await fill('Mengana', true);
    await fill('Luna', true);
    arrive();
    await vi.waitFor(() => expect(nominations.steps[1].chosen_names).toEqual(['Mengana', 'Luna']));
    expect(has('Nominaste a Mengana y Luna.')).toBe(true);
  });

  it('does not offer oneself', async () => {
    const { page } = await open(three());
    const names = [...page.querySelectorAll('fieldset label')].map((label) => label.textContent);
    expect(names).toHaveLength(2);
    expect(names.join()).not.toContain(FULANO.display_name);
  });

  it('finds people without minding accents or capitals', async () => {
    const nominations = three();
    nominations.people.push(aPerson('Tía Ángela'));
    const { page, fill } = await open(nominations);
    await fill('Busca', 'ANGEL');
    const names = [...page.querySelectorAll('fieldset label')].map((label) => label.textContent);
    expect(names).toHaveLength(1);
    expect(names[0]).toContain('Tía Ángela');
  });

  it('adds someone missing after confirming', async () => {
    const nominations = three();
    const { fill, press, has } = await open(nominations);
    await fill('Busca', 'Primo Juan');
    await press('Añadir a Primo Juan');
    expect(has('Le saldrá a todo el mundo')).toBe(true);
    expect(nominations.requests).toEqual([]);
    await press('Sí, añadir');
    expect(nominations.steps[1].chosen_names).toEqual(['Primo Juan']);
    expect(has('Nominaste a Primo Juan.')).toBe(true);
    await fill('Busca', 'primo');
    expect(has('Primo Juan')).toBe(true);
  });

  it('offers who is already there instead of adding them again', async () => {
    const { fill, has } = await open(three());
    await fill('Busca', 'luna');
    expect(has('Añadir a')).toBe(false);
    await fill('Busca', 'lun');
    expect(has('Añadir a lun')).toBe(true);
  });

  it('does not add oneself', async () => {
    const { fill, has } = await open(three());
    await fill('Busca', 'fulano');
    expect(has('Añadir a')).toBe(false);
    expect(has('Ese eres tú')).toBe(true);
  });

  it('says why someone could not be added and keeps what was written', async () => {
    const nominations = three();
    nominations.failure = new AppError('person_removed');
    const { page, fill, press, has } = await open(nominations);
    await fill('Busca', 'Vecina');
    await press('Añadir a Vecina');
    await press('Sí, añadir');
    expect(has('la sacó un admin')).toBe(true);
    expect(page.querySelector<HTMLInputElement>('input[type=search]')?.value).toBe('Vecina');
  });

  it('says that an admin removed that person, until choosing again', async () => {
    const nominations = new FakeNominations([aStep({ category_id: 'a', gone_names: ['Vecina'] })]);
    const { fill, has } = await open(nominations);
    expect(has('Un admin sacó a Vecina de la lista')).toBe(true);
    await fill('Luna', true);
    expect(has('Un admin sacó')).toBe(false);
  });

  it('once closed, shows the choices and nothing to press', async () => {
    const { page, has } = await open(three(), '/nominar', nominating(-1));
    expect(has('Cerrado. Se está contando.')).toBe(true);
    expect(has('Luna')).toBe(true);
    expect(has('Sin nominar')).toBe(true);
    expect(page.querySelectorAll('main input, main button')).toHaveLength(0);
  });

  it('closes while the page is open', async () => {
    const nominations = three();
    const edition = nominating();
    const { fill, has } = await open(nominations, '/nominar', edition);
    nominations.failure = new AppError('stage_closed');
    edition.nominations_close_at = new Date(Date.now() - 1).toISOString();
    await fill('Luna', true);
    expect(has('Ya eso cerró')).toBe(true);
    expect(has('Sin nominar')).toBe(true);
  });

  it('says that it has not started', async () => {
    const { has } = await open(new FakeNominations(), '/nominar', anEdition());
    expect(has('Todavía no empieza')).toBe(true);
  });
});
