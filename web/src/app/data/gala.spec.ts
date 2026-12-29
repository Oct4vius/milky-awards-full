import { AppError } from './app-error';
import { anAward, FakeGala } from './fakes/fake-gala';
import { GalaPresenter, GalaProgram } from './gala';
import { RehearsalGala } from './rehearsal/rehearsal-gala';

/** What anyone presenting can count on, whatever is behind. */
const implementations: [string, () => GalaProgram & GalaPresenter][] = [
  ['the fake', () => new FakeGala([anAward(), anAward(), anAward()])],
  ['the rehearsal', () => new RehearsalGala()],
];

describe.each(implementations)('the gala of %s', (_, create) => {
  it('says nothing about a winner until it is revealed', async () => {
    const gala = create();
    for (const award of await gala.awards()) {
      expect(award.winners).toBeNull();
      expect(award.revealedAt).toBeNull();
    }
  });

  it('reveals each award in its turn', async () => {
    const gala = create();
    const awards = await gala.awards();
    await expect(gala.reveal(awards.at(-1)!.id)).rejects.toEqual(new AppError('not_this_award'));
    for (const award of awards) {
      const winners = await gala.reveal(award.id);
      const ids = award.finalists.map(({ id }) => id);
      expect(winners.every(({ id }) => ids.includes(id))).toBe(true);
    }
    expect((await gala.awards()).every(({ winners }) => winners)).toBe(true);
  });

  it('gives the same winners when asked again', async () => {
    const gala = create();
    const [first] = await gala.awards();
    expect(await gala.reveal(first.id)).toEqual(await gala.reveal(first.id));
  });

  it('remembers its place', async () => {
    const gala = create();
    await gala.save({ award: 1, step: 2 });
    expect(await gala.position()).toEqual({ award: 1, step: 2 });
  });
});

describe('the rehearsal', () => {
  it('has everything that can happen in a gala', async () => {
    const gala = new RehearsalGala();
    const winners = [];
    for (const { id } of await gala.awards()) winners.push((await gala.reveal(id)).length);
    expect(winners).toEqual([1, 1, 2, 0, 1]); // one winner, a clip, a tie, nobody, and the last one
    expect((await gala.awards())[1].kind).toBe('moment');
  });
});
