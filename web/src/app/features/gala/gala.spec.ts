import { AppError } from '../../data/app-error';
import { anAward, FakeGala } from '../../data/fakes/fake-gala';
import { aMember } from '../../data/fakes/fake-members';
import { GalaPosition } from '../../data/gala';
import { openPage } from '../../testing/render-screen';

const admin = aMember({ is_admin: true });

async function openGala(gala: FakeGala, url = '/gala') {
  const page = await openPage(url, { gala, member: admin });
  const press = async (key: string, repeat = false) => {
    document.dispatchEvent(new KeyboardEvent('keydown', { key, repeat, bubbles: true }));
    await page.settle();
  };
  return { ...page, key: press };
}
const twoAwards = (at: GalaPosition | null = { award: 0, step: 0 }) =>
  new FakeGala([anAward({ title: 'Uno' }), anAward({ title: 'Dos' })], at);

describe('Gala', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: true })); // every step appears finished
  });
  afterEach(() => vi.unstubAllGlobals());

  it('is only for admins', async () => {
    const page = await openPage('/gala', { gala: twoAwards() });
    expect(page.address()).toBe('/');
  });

  it('waits for someone to start it in the admin page', async () => {
    const { has } = await openGala(twoAwards(null));
    expect(has('La gala no ha empezado')).toBe(true);
  });

  it('shows nothing until it is pressed, so that the screen can be shared first', async () => {
    const { has, press, key } = await openGala(twoAwards({ award: 1, step: 0 }));
    expect(has('Uno')).toBe(false);
    await key('ArrowRight');
    expect(has('Uno')).toBe(false);
    await press('Salir a escena');
    expect(has('Uno')).toBe(true);
  });

  it('goes on and back with the keys, but not by holding one', async () => {
    const gala = twoAwards({ award: 1, step: 0 });
    const { press, key } = await openGala(gala);
    await press('Salir a escena');
    await key('ArrowRight');
    await key('ArrowRight', true);
    expect(gala.at).toEqual({ award: 1, step: 1 });
    await key(' ');
    await key('PageDown');
    expect(gala.at).toEqual({ award: 1, step: 3 });
    await key('ArrowLeft');
    expect(gala.at).toEqual({ award: 1, step: 2 });
  });

  it('says that the winner did not arrive, and asks again', async () => {
    const gala = twoAwards({ award: 1, step: 3 });
    const { press, key, has, page } = await openGala(gala);
    await press('Salir a escena');
    gala.failure = new AppError('network');
    await key('ArrowRight');
    expect(has('No hay conexión')).toBe(true);
    expect(page.querySelector('[data-winners]')).toBeNull();
    gala.failure = null;
    await key('ArrowRight');
    expect(has('No hay conexión')).toBe(false);
    expect(page.querySelector('[data-winners]')!.textContent).toContain('Luna');
  });

  it('rehearses with made-up awards, without touching the real ones', async () => {
    const gala = twoAwards(null);
    const { press, key, has } = await openGala(gala, '/gala/ensayo');
    expect(has('Ensayo')).toBe(true);
    await press('Salir a escena');
    for (let i = 0; i < 60 && !has('Se acabó la leche'); i++) await key('ArrowRight');
    expect(has('Se acabó la leche')).toBe(true);
    expect(gala.revealed).toEqual([]);
    expect(gala.saved).toEqual([]);
  });
});
