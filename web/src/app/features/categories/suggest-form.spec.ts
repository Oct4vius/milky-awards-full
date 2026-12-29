import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AppError } from '../../data/app-error';
import { FakeCategories } from '../../data/fakes/fake-categories';
import { provideFakeData } from '../../data/fakes/provide-fake-data';
import { Categories } from './categories';

async function render() {
  const fake = new FakeCategories();
  TestBed.configureTestingModule({
    providers: [provideRouter([]), provideFakeData({ categories: fake })],
  });
  const fixture = TestBed.createComponent(Categories);
  await fixture.whenStable();
  const page = fixture.nativeElement as HTMLElement;
  const title = page.querySelector('input')!;
  const send = async (text: string) => {
    title.value = text;
    title.dispatchEvent(new Event('input'));
    page.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await fixture.whenStable();
  };
  return { fake, page, title, send };
}

describe('SuggestForm', () => {
  it('sends a suggestion, empties itself and shows it as pending', async () => {
    const { fake, page, title, send } = await render();
    await send('Peor excusa');
    expect(fake.requests).toEqual(['suggest Peor excusa']);
    expect(title.value).toBe('');
    expect(page.querySelector('[role="status"]')?.textContent).toContain('Enviada');
    expect(page.textContent).toContain('Esperando a que un admin la mire');
  });

  it.each(['', '  a  ', 'a'.repeat(81)])('does not send "%s"', async (text) => {
    const { fake, page, send } = await render();
    await send(text);
    expect(fake.requests).toEqual([]);
    expect(page.textContent).toContain('El título va de 3 a 80 letras.');
  });

  it('keeps what was written when it fails', async () => {
    const { fake, page, title, send } = await render();
    fake.failure = new AppError('duplicate_title');
    await send('Repetida');
    expect(title.value).toBe('Repetida');
    expect(page.querySelector('form [role="alert"]')?.textContent).toContain('Esa vaina ya existe');
  });
});
