import { AppError } from '../../data/app-error';
import { anEdition, FakeEditions } from '../../data/fakes/fake-editions';
import { anAward, FakeGala } from '../../data/fakes/fake-gala';
import { JEFA } from '../../data/fakes/fake-members';
import { aFinalist } from '../../data/fakes/fake-votes';
import { openPage, renderScreen } from '../../testing/render-screen';
import { Stage } from './stage';

async function open(gala: FakeGala) {
  const editions = new FakeEditions(anEdition({ stage: 'gala' }));
  const screen = await renderScreen(Stage, { editions, gala });
  const order = () => [...screen.page.querySelectorAll('ol li')].map((li) => li.textContent);
  return { ...screen, order };
}
const three = () => ['Uno', 'Dos', 'Tres'].map((title) => anAward({ title }));

describe('GalaDesk', () => {
  afterEach(() => vi.unstubAllGlobals());

  describe('before the gala', () => {
    it('orders the awards, and says which one is the last', async () => {
      const gala = new FakeGala(three(), null);
      const { press, order, button } = await open(gala);
      expect(button('Subir Uno').disabled).toBe(true);
      expect(button('Bajar Tres').disabled).toBe(true);
      await press('Subir Tres');
      expect(gala.all.map(({ title }) => title)).toEqual(['Uno', 'Tres', 'Dos']);
      expect(order()[2]).toContain('Dos');
      expect(order()[2]).toContain('De último');
    });

    it('puts everything back if the order was not saved', async () => {
      const gala = new FakeGala(three(), null);
      const { press, order, has } = await open(gala);
      gala.failure = new AppError('network');
      await press('Bajar Uno');
      expect(order()[0]).toContain('Uno');
      expect(has('No hay conexión')).toBe(true);
    });

    it('starts only after confirming, and goes on stage', async () => {
      const gala = new FakeGala(three(), null);
      const editions = new FakeEditions(anEdition({ stage: 'gala' }));
      const { press, address } = await openPage('/admin/etapa', { editions, gala, member: JEFA });
      await press('Empezar la gala');
      expect(gala.at).toBeNull();
      await press('Sí, empezar');
      expect(gala.at).toEqual({ award: 0, step: 0 });
      expect(address()).toBe('/gala');
    });

    it('names the clips and videos that do not open', async () => {
      vi.stubGlobal(
        'fetch',
        async (url: string) =>
          new Response('', {
            status: url.includes('aaaaaaaaaaa') || url.includes('lost') ? 404 : 200,
          }),
      );
      const finalists = [
        aFinalist('Bueno', { youtube_id: 'dQw4w9WgXcQ' }),
        aFinalist('Borrado', { youtube_id: 'aaaaaaaaaaa' }),
        aFinalist('Perdido', { path: 'lost' }),
        aFinalist('Archivo', { path: 'fine' }),
      ];
      const gala = new FakeGala([anAward({ kind: 'moment', finalists })], null, [
        { stage: 'gala', youtubeId: 'aaaaaaaaaaa' },
      ]);
      const { press, has } = await open(gala);
      await press('Comprobar todo');
      expect(has('Borrado')).toBe(true);
      expect(has('Perdido')).toBe(true);
      expect(has('El video de Gala')).toBe(true);
      expect(has('Bueno')).toBe(false);
      expect(has('Archivo')).toBe(false);
    });

    it('says when all is well', async () => {
      vi.stubGlobal('fetch', async () => new Response(''));
      const { press, has } = await open(new FakeGala(three(), null));
      await press('Comprobar todo');
      expect(has('Todo abre')).toBe(true);
    });
  });

  describe('during the gala', () => {
    it('leads back to the stage and says when each award was revealed, but not who won', async () => {
      const gala = new FakeGala(three());
      await gala.reveal(gala.all[0].id);
      const { order, has, page } = await open(gala);
      expect(page.querySelector('a[href="/gala"]')!.textContent).toContain('Seguir con la gala');
      expect(order()[0]).toContain('Revelado');
      expect(order()[1]).toContain('Sin revelar');
      expect(page.querySelector('[aria-label^="Subir"]')).toBeNull(); // the order is fixed
      expect(has('Luna')).toBe(false);
      expect(has('Terminar la gala')).toBe(false);
    });

    it('ends when every award is out, after confirming', async () => {
      const gala = new FakeGala(three());
      for (const { id } of gala.all) await gala.reveal(id);
      const { press } = await open(gala);
      await press('Terminar la gala');
      expect(gala.finished).toBe(false);
      await press('Sí, terminar');
      expect(gala.finished).toBe(true);
    });
  });

  it.each([null, anEdition()])('lets admins rehearse in any stage', async (edition) => {
    const { page } = await renderScreen(Stage, { editions: new FakeEditions(edition) });
    expect(page.querySelector('a[href="/gala/ensayo"]')).not.toBeNull();
  });
});
