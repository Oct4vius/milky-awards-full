import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AppError } from '../../data/app-error';
import { aCategory, FakeCategories } from '../../data/fakes/fake-categories';
import { anEdition } from '../../data/fakes/fake-editions';
import { FakeDataOptions, provideFakeData } from '../../data/fakes/provide-fake-data';
import { Categories } from './categories';

const SUPPORT = 'Ete tiene que ir';
const WITHDRAW = 'Mentira ete no va no';

async function render(categories: FakeCategories, options: FakeDataOptions = {}) {
  TestBed.configureTestingModule({
    providers: [provideRouter([]), provideFakeData({ ...options, categories })],
  });
  const fixture = TestBed.createComponent(Categories);
  await fixture.whenStable();
  const page = fixture.nativeElement as HTMLElement;
  const section = (heading: string) =>
    [...page.querySelectorAll('section')].find((s) =>
      s.querySelector('h2')?.textContent?.includes(heading),
    );
  const row = (title: string) => {
    const found = [...page.querySelectorAll('li')].find((li) => li.textContent?.includes(title));
    if (!found) throw new Error(`"${title}" is not on the page`);
    return found;
  };
  const titles = (within: Element | undefined) =>
    [...(within?.querySelectorAll('li h3') ?? [])].map((h) => h.textContent?.trim());
  return { fixture, page, section, row, titles };
}

describe('Categories', () => {
  it('separates the required ones and sorts the rest by support', async () => {
    const { section, titles } = await render(
      new FakeCategories([
        aCategory({ title: 'Poca', supports: 1 }),
        aCategory({ title: 'Fija', origin: 'required' }),
        aCategory({ title: 'Mucha', supports: 5 }),
      ]),
    );
    expect(titles(section('Van seguro'))).toEqual(['Fija']);
    expect(section('Van seguro')?.querySelector('button')).toBeNull();
    expect(titles(section('Peleando por un puesto'))).toEqual(['Mucha', 'Poca']);
  });

  it('shows support at once, without moving the list', async () => {
    const fake = new FakeCategories([
      aCategory({ title: 'Primera', supports: 1 }),
      aCategory({ id: 'second', title: 'Segunda', supports: 1 }),
    ]);
    const { fixture, page, row, titles } = await render(fake);
    let finish = () => {};
    fake.delay = new Promise((resolve) => (finish = resolve));

    const button = () => row('Segunda').querySelector('button')!;
    expect(button().textContent).toContain(SUPPORT);
    button().click();
    fixture.detectChanges();
    expect(button().textContent).toContain(WITHDRAW);
    expect(row('Segunda').textContent).toContain('2');

    button().click(); // still saving
    expect(fake.requests).toEqual(['support second']);

    finish();
    await fixture.whenStable();
    expect(row('Segunda').textContent).toContain('2');
    expect(titles(page)).toEqual(['Primera', 'Segunda']);
  });

  it('goes back and explains itself when it cannot save', async () => {
    const fake = new FakeCategories([aCategory({ title: 'Única', supports: 3 })]);
    const { fixture, row } = await render(fake);
    fake.failure = new AppError('stage_closed');
    row('Única').querySelector('button')!.click();
    await fixture.whenStable();
    expect(row('Única').textContent).toContain('3');
    expect(row('Única').textContent).toContain(SUPPORT);
    expect(row('Única').querySelector('[role="alert"]')?.textContent).toContain('Ya eso cerró');
  });

  it('shows my own suggestions and nobody else’s', async () => {
    const { page, row } = await render(
      new FakeCategories([
        aCategory({ title: 'La mía', status: 'suggested', suggested_by_me: true }),
        aCategory({ title: 'La que no', status: 'rejected', suggested_by_me: true }),
        aCategory({ title: 'La de otro', status: 'suggested', suggested_by_name: 'Mengana' }),
      ]),
    );
    expect(row('La mía').textContent).toContain('Esperando a que un admin la mire');
    expect(row('La que no').textContent).toContain('Un admin dijo que no');
    expect(page.textContent).not.toContain('La de otro');
  });

  it('only shows the list once the stage is closed', async () => {
    const { page, row } = await render(new FakeCategories([aCategory({ title: 'Única' })]), {
      edition: anEdition({ categories_close_at: new Date(Date.now() - 1000).toISOString() }),
    });
    expect(row('Única').querySelector('button')).toBeNull();
    expect(page.querySelector('form')).toBeNull();
    expect(page.textContent).toContain('Cerrado. Se está contando.');
  });

  it('shows the result in the following stages', async () => {
    const { page, section, titles } = await render(
      new FakeCategories([
        aCategory({ title: 'Quedó', status: 'selected' }),
        aCategory({ title: 'No quedó', status: 'discarded' }),
      ]),
      { edition: anEdition({ stage: 'nominations' }) },
    );
    expect(titles(section('Las que van'))).toEqual(['Quedó']);
    expect(titles(section('Se quedaron fuera'))).toEqual(['No quedó']);
    expect(page.querySelector('button')).toBeNull();
  });

  it('counts a double tap as one, even when the first is already saved', async () => {
    const fake = new FakeCategories([aCategory({ id: 'one', title: 'Única' })]);
    const { fixture, row } = await render(fake);
    row('Única').querySelector('button')!.click();
    await fixture.whenStable();
    row('Única').querySelector('button')!.click();
    await fixture.whenStable();
    expect(fake.requests).toEqual(['support one']);
    expect(row('Única').textContent).toContain(WITHDRAW);
  });
});
