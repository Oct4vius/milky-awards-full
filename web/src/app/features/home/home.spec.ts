import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AppError } from '../../data/app-error';
import { EditionStore } from '../../core/edition-store';
import { anEdition, FakeEditions, HOUR } from '../../data/fakes/fake-editions';
import { aStep, FakeNominations } from '../../data/fakes/fake-nominations';
import { FakeDataOptions, provideFakeData } from '../../data/fakes/provide-fake-data';
import { renderScreen } from '../../testing/render-screen';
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

  describe('looking at other stages', () => {
    const inNominations = {
      edition: anEdition({
        stage: 'nominations',
        nominations_close_at: new Date(Date.now() + 72.5 * HOUR).toISOString(),
      }),
    };
    const title = (page: HTMLElement) => page.querySelector('h1')?.textContent?.trim();
    const now = (page: HTMLElement) => page.querySelector('[aria-current="step"]')?.textContent;
    const pressed = (page: HTMLElement) =>
      page.querySelector('[aria-pressed="true"]')?.textContent?.trim();

    it('says how many are left, and where to go on', async () => {
      const nominations = new FakeNominations([aStep({ chosen_ids: ['x'] }), aStep(), aStep()]);
      const { page, has } = await renderScreen(Home, { ...inNominations, nominations });
      expect(has('Llevas 1 de 3')).toBe(true);
      expect(page.querySelector('a[href="/nominar"]')?.textContent).toContain('Nominar');
    });

    it('says when everything is done', async () => {
      const nominations = new FakeNominations([aStep({ chosen_ids: ['x'] })]);
      const { has } = await renderScreen(Home, { ...inNominations, nominations });
      expect(has('Ya terminaste')).toBe(true);
      expect(has('Llevas')).toBe(false);
    });

    it('shows the progress only in the real stage', async () => {
      const nominations = new FakeNominations([aStep()]);
      const { press, has } = await renderScreen(Home, { ...inNominations, nominations });
      await press('Categorías');
      expect(has('Llevas')).toBe(false);
    });

    it('does not ask for progress in a stage without steps', async () => {
      const nominations = new FakeNominations([aStep()]);
      const { has } = await renderScreen(Home, { nominations });
      expect(has('Llevas')).toBe(false);
    });

    it('works without the progress if it cannot load', async () => {
      const nominations = new FakeNominations();
      nominations.mine = () => Promise.reject(new AppError('network'));
      const { page, has } = await renderScreen(Home, { ...inNominations, nominations });
      expect(title(page)).toBe('Nominados');
      expect(has('Llevas')).toBe(false);
      expect(page.querySelector('[role="alert"]')).toBeNull();
    });

    it('starts at the current one', async () => {
      const { page } = await renderScreen(Home, inNominations);
      expect(title(page)).toBe('Nominados');
      expect(pressed(page)).toContain('Nominados');
      expect(page.textContent).toContain('3 días');
    });

    it('tells what a later one is about, and that it has not started', async () => {
      const { page, press } = await renderScreen(Home, inNominations);
      await press('Gala');
      expect(title(page)).toBe('Gala');
      expect(page.textContent).toContain('Nos vemos en Discord');
      expect(page.textContent).toContain('Todavía no empieza.');
      expect(page.textContent).not.toContain('Cierra en');
      expect(page.querySelector('a')).toBeNull();
    });

    it('offers to see how a past one ended', async () => {
      const { page, press } = await renderScreen(Home, inNominations);
      await press('Categorías');
      expect(page.textContent).toContain('Ya cerró.');
      expect(page.querySelector('a[href="/categorias"]')?.textContent).toContain('Ver categorías');
    });

    it('never moves the mark of the real one', async () => {
      const { page, press } = await renderScreen(Home, inNominations);
      await press('Votación');
      expect(pressed(page)).toContain('Votación');
      expect(now(page)).toContain('Nominados');
      expect(now(page)).toContain('Vamos por aquí');
      await press('Nominados');
      expect(title(page)).toBe('Nominados');
    });

    it('goes to the new one when an admin moves on', async () => {
      const editions = new FakeEditions(inNominations.edition);
      const { page, press } = await renderScreen(Home, { editions });
      await press('Categorías');
      editions.result = anEdition({ stage: 'gala' });
      await TestBed.inject(EditionStore).reload();
      await TestBed.tick();
      expect(title(page)).toBe('Gala');
    });
  });
});
