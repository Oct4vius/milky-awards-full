import { AppError } from '../../data/app-error';
import { anEdition, HOUR } from '../../data/fakes/fake-editions';
import { aBallot, aFinalist, FakeVotes } from '../../data/fakes/fake-votes';
import { openPage } from '../../testing/render-screen';

const voting = (hours = 48.5) =>
  anEdition({
    stage: 'voting',
    voting_close_at: new Date(Date.now() + hours * HOUR).toISOString(),
  });

const people = (prefix: string) => ['Luna', 'Mengana'].map((n) => aFinalist(`${prefix} ${n}`));

/** Two categories: only the first one has a vote. */
function two() {
  return new FakeVotes([
    aBallot({
      category_id: 'a',
      title: 'Peor excusa',
      finalists: people('A'),
      finalist_id: 'finalist-A Luna',
    }),
    aBallot({ category_id: 'b', title: 'El tardón', finalists: people('B') }),
  ]);
}

const open = (votes: FakeVotes, url = '/votar', edition = voting()) =>
  openPage(url, { votes, edition });

const checked = (page: HTMLElement) =>
  [...page.querySelectorAll('input:checked')].map((it) => it.closest('label')?.textContent);

describe('Vote', () => {
  it('starts at the first category without a vote', async () => {
    const { page, has, address } = await open(two());
    expect(page.querySelector('h1')?.textContent).toContain('El tardón');
    expect(has('Llevas 1 de 2')).toBe(true);
    expect(has('Tienes un solo voto')).toBe(true);
    expect(address()).toBe('/votar?categoria=b');
  });

  it('saves on tap, and only one stands', async () => {
    const votes = two();
    const { page, fill, has } = await open(votes);
    await fill('B Luna', true);
    expect(has('Votaste por B Luna.')).toBe(true);
    expect(has('Ya votaste en todas.')).toBe(true);
    await fill('B Mengana', true);
    expect(votes.ballots[1].finalist_id).toBe('finalist-B Mengana');
    expect(has('Votaste por B Mengana.')).toBe(true);
    expect(checked(page)).toHaveLength(1);
    expect(checked(page)[0]).toContain('B Mengana');
  });

  it('keeps the last of two quick taps', async () => {
    const votes = two();
    let arrive = () => {};
    votes.delay = new Promise((resolve) => (arrive = resolve));
    const { fill, has } = await open(votes);
    await fill('B Mengana', true);
    await fill('B Luna', true);
    arrive();
    await vi.waitFor(() => expect(votes.requests).toHaveLength(2));
    await vi.waitFor(() => expect(votes.ballots[1].finalist_id).toBe('finalist-B Luna'));
    expect(has('Votaste por B Luna.')).toBe(true);
  });

  it('puts back the previous vote when it fails, and says why', async () => {
    const votes = two();
    votes.failure = new AppError('network');
    const { page, fill, has } = await open(votes, '/votar?categoria=a');
    await fill('A Mengana', true);
    expect(has('No hay conexión')).toBe(true);
    expect(has('Votaste por A Luna.')).toBe(true);
    expect(checked(page)[0]).toContain('A Luna');
  });

  it('shows oneself among the finalists, but not as an option', async () => {
    const votes = new FakeVotes([
      aBallot({ finalists: [aFinalist('Fulano', { mine: true }), aFinalist('Luna')] }),
    ]);
    const { page, has } = await open(votes);
    const inputs = [...page.querySelectorAll<HTMLInputElement>('fieldset input')];
    expect(inputs.map((input) => input.disabled)).toEqual([true, false]);
    expect(has('Tú también compites')).toBe(true);
  });

  it('votes for a clip, also for one of their own', async () => {
    const youtube_id = 'dQw4w9WgXcQ';
    const votes = new FakeVotes([
      aBallot({
        kind: 'moment',
        finalists: [
          aFinalist('El susto', { youtube_id, mine: true }),
          aFinalist('La caída', { youtube_id }),
        ],
      }),
    ]);
    const { page, fill, row, has } = await open(votes);
    expect(page.querySelectorAll('app-clip-player')).toHaveLength(2);
    expect(has('Lo mandaste tú', row('El susto'))).toBe(true);
    await fill('El susto', true);
    expect(votes.ballots[0].finalist_id).toBe('finalist-El susto');
    expect(has('Votaste por «El susto».')).toBe(true);
  });

  it('once closed, shows the votes and nothing to press', async () => {
    const { page, has } = await open(two(), '/votar', voting(-1));
    expect(has('Cerrado. Se está contando.')).toBe(true);
    expect(has('A Luna')).toBe(true);
    expect(has('Sin votar')).toBe(true);
    expect(page.querySelectorAll('input')).toHaveLength(0);
  });

  it('closes while the page is open', async () => {
    const votes = two();
    const edition = voting();
    const { fill, has } = await open(votes, '/votar', edition);
    votes.failure = new AppError('stage_closed');
    edition.voting_close_at = new Date(Date.now() - 1).toISOString();
    await fill('B Luna', true);
    expect(has('Ya eso cerró')).toBe(true);
    expect(has('Sin votar')).toBe(true);
  });

  it('says that it has not started', async () => {
    const { has } = await open(new FakeVotes(), '/votar', anEdition());
    expect(has('Todavía no empieza')).toBe(true);
  });
});
