import {
  aCategoryStatus,
  anEdition,
  FakeEditions,
  FakeNominationCloser,
} from '../../data/fakes/fake-editions';
import { renderScreen } from '../../testing/render-screen';
import { Stage } from './stage';

async function open(categories: Parameters<typeof aCategoryStatus>[0][], closed = true) {
  const at = new Date(Date.now() + (closed ? -1000 : 3_600_000)).toISOString();
  const editions = new FakeEditions(anEdition({ stage: 'nominations', nominations_close_at: at }));
  const closer = new FakeNominationCloser(editions, categories.map(aCategoryStatus));
  return { editions, closer, ...(await renderScreen(Stage, { editions, closer })) };
}

describe('CloseNominations', () => {
  it('says what each category lacks, and offers nothing while it is open', async () => {
    const { row, has } = await open(
      [{ title: 'Lista' }, { title: 'Floja', enough: false, pending_clips: 2 }],
      false,
    );
    expect(has('Tiene con qué competir', row('Lista'))).toBe(true);
    expect(has('Le faltan candidatos', row('Floja'))).toBe(true);
    expect(has('2 clips por revisar', row('Floja'))).toBe(true);
    expect(has('Sacar')).toBe(false);
    expect(has('Pasar a Votación')).toBe(false);
  });

  it('drops a category without candidates after confirming', async () => {
    const { closer, row, press, has } = await open([
      { title: 'Lista' },
      { title: 'Floja', enough: false },
    ]);
    expect(has('Sacar', row('Lista'))).toBe(false);
    expect(has('Sácalas o alarga la etapa')).toBe(true);
    expect(has('Pasar a Votación')).toBe(false);
    await press('Sacar', row('Floja'));
    expect(closer.categories).toHaveLength(2);
    await press('Sí, sacar', row('Floja'));
    expect(closer.categories).toHaveLength(1);
    expect(has('Pasar a Votación')).toBe(true);
  });

  it('sends to the clips that are waiting before anything else', async () => {
    const { page, has } = await open([{ title: 'Una', enough: false, pending_clips: 1 }]);
    expect(has('1 clip por revisar')).toBe(true);
    expect(page.querySelector('a[href="/admin/clips"]')).not.toBeNull();
    expect(has('Sacar')).toBe(false);
    expect(has('Pasar a Votación')).toBe(false);
  });

  it('moves on to the vote with a date, after confirming', async () => {
    const { editions, fill, press, button, has } = await open([{ title: 'Lista' }]);
    expect(button('Pasar a Votación').disabled).toBe(true);
    await fill('Cierre de Votación', '2099-01-01T12:00');
    await press('Pasar a Votación');
    expect(editions.result).toMatchObject({ stage: 'nominations' });
    await press('Sí, pasar');
    expect(editions.result).toMatchObject({
      stage: 'voting',
      voting_close_at: new Date(2099, 0, 1, 12, 0).toISOString(),
    });
    expect(has('Vamos por Votación')).toBe(true);
  });

  it('shows what changed when it could not move on', async () => {
    const { closer, fill, press, has } = await open([{ title: 'Lista' }]);
    await fill('Cierre de Votación', '2099-01-01T12:00');
    closer.categories[0].enough = false;
    await press('Pasar a Votación');
    await press('Sí, pasar');
    expect(has('Hay categorías sin candidatos suficientes')).toBe(true);
    expect(has('Le faltan candidatos')).toBe(true);
  });
});
