import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AppError } from '../../data/app-error';
import { anEdition } from '../../data/fakes/fake-editions';
import { FakeDataOptions, provideFakeData } from '../../data/fakes/provide-fake-data';
import { Home } from './home';

async function render(options?: FakeDataOptions): Promise<HTMLElement> {
  TestBed.configureTestingModule({ providers: [provideRouter([]), provideFakeData(options)] });
  const fixture = TestBed.createComponent(Home);
  await fixture.whenStable();
  return fixture.nativeElement;
}

describe('Home', () => {
  it('shows the current stage, the time left and what to do', async () => {
    const page = await render();
    expect(page.querySelector('h1')?.textContent).toContain('Categorías');
    expect(page.textContent).toContain('2 días');
    expect(page.querySelector('a[href="/categorias"]')).not.toBeNull();
    expect(page.querySelector('[aria-current="step"]')?.textContent).toContain('Categorías');
  });

  it('says when the stage is closed', async () => {
    const page = await render({
      edition: anEdition({ categories_close_at: new Date(Date.now() - 1000).toISOString() }),
    });
    expect(page.textContent).toContain('Cerrado. Se está contando.');
  });

  it('invites to wait when there is no edition', async () => {
    const page = await render({ edition: null });
    expect(page.textContent).toContain('Todavía no hay premios en marcha.');
  });

  it('offers a retry when it cannot load', async () => {
    const page = await render({ edition: new AppError('network') });
    expect(page.querySelector('[role="alert"]')?.textContent).toContain('conexión');
    expect(page.querySelector('button')?.textContent).toContain('Probar otra vez');
  });
});
