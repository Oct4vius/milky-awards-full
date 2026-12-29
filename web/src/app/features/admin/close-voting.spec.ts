import { AppError } from '../../data/app-error';
import { anEdition, FakeEditions, FakeVotingCloser, HOUR } from '../../data/fakes/fake-editions';
import { renderScreen } from '../../testing/render-screen';
import { Stage } from './stage';

async function open(closed: boolean) {
  const at = new Date(Date.now() + (closed ? -1000 : HOUR)).toISOString();
  const editions = new FakeEditions(anEdition({ stage: 'voting', voting_close_at: at }));
  const votingCloser = new FakeVotingCloser(editions, { finished: 3, voters: 12 });
  return { editions, votingCloser, ...(await renderScreen(Stage, { editions, votingCloser })) };
}

describe('CloseVoting', () => {
  it('says how many finished, and offers nothing while it is open', async () => {
    const { has } = await open(false);
    expect(has('Terminaron 3 de 12')).toBe(true);
    expect(has('Pasar a Gala')).toBe(false);
  });

  it('closes now, and then moves on to the gala after confirming', async () => {
    const { editions, press, has } = await open(false);
    await press('Cerrar ahora');
    await press('Sí, cerrar');
    await press('Pasar a Gala');
    expect(editions.result).toMatchObject({ stage: 'voting' });
    await press('Sí, pasar');
    expect(editions.result).toMatchObject({ stage: 'gala' });
    expect(has('Vamos por Gala')).toBe(true);
  });

  it('warns that the gala has no page yet', async () => {
    const { has } = await open(true);
    expect(has('la gala todavía no está hecha en la web')).toBe(true);
  });

  it('says why it could not move on', async () => {
    const { votingCloser, press, has } = await open(true);
    votingCloser.failure = new AppError('stage_still_open');
    await press('Pasar a Gala');
    await press('Sí, pasar');
    expect(has('Todavía hay tiempo corriendo')).toBe(true);
  });
});
