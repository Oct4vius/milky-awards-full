import { anEdition } from '../../data/fakes/fake-editions';
import { FakeGala } from '../../data/fakes/fake-gala';
import { Winner, WinnersOfYear } from '../../data/gala';
import { openPage } from '../../testing/render-screen';

const aWinner = (name: string, changes: Partial<Winner> = {}): Winner => ({
  name,
  avatar_url: null,
  path: null,
  youtube_id: null,
  ...changes,
});
const years: WinnersOfYear[] = [
  {
    year: 2026,
    awards: [
      { id: 'a', title: 'Llega tarde', kind: 'person', winners: [aWinner('Luna'), aWinner('Ana')] },
      { id: 'b', title: 'Nunca se queja', kind: 'person', winners: [] },
      { id: 'c', title: 'Clip', kind: 'moment', winners: [aWinner('Susto', { path: 'x.mp4' })] },
    ],
  },
  { year: 2025, awards: [{ id: 'd', title: 'Viejo', kind: 'person', winners: [aWinner('Beto')] }] },
];
function aGala(list = years) {
  const gala = new FakeGala();
  gala.years = list;
  return gala;
}

describe('Winners', () => {
  it('shows every year with all of its winners', async () => {
    const { has, row, page } = await openPage('/palmares', { gala: aGala() });
    expect(has('Luna', row('Llega tarde'))).toBe(true);
    expect(has('Ana', row('Llega tarde'))).toBe(true);
    expect(has('Se secó la leche', row('Nunca se queja'))).toBe(true);
    expect(row('Clip').querySelector('app-clip-player')).not.toBeNull();
    expect([...page.querySelectorAll('h2')].map((h) => h.textContent!.trim())).toEqual([
      'Milky Awards 2026',
      'Milky Awards 2025',
    ]);
  });

  it('says that there is nothing yet', async () => {
    const { has } = await openPage('/palmares', { gala: aGala([]) });
    expect(has('Aquí van a salir los ganadores')).toBe(true);
  });
});

describe('Home, with winners', () => {
  it('shows the ones of the last gala when no awards are in progress', async () => {
    const { has } = await openPage('/', { gala: aGala(), edition: null });
    expect(has('Luna')).toBe(true);
    expect(has('Beto')).toBe(false);
  });

  it('leads to them during the next awards, without showing them', async () => {
    const { has, page } = await openPage('/', { gala: aGala(), edition: anEdition() });
    expect(has('Luna')).toBe(false);
    expect(page.querySelector('a[href="/palmares"]')).not.toBeNull();
  });
});
