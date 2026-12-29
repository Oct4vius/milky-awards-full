import { AppError } from '../../data/app-error';
import { anAward, FakeGala } from '../../data/fakes/fake-gala';
import { Finalist } from '../../data/models';
import { Act, runningOrder } from './running-order';
import { Scene, Show } from './show';

/** Writes down what it is asked to do. Its animations last until the test ends them. */
class FakeScene implements Scene {
  running = false;
  winners: Finalist[] | null = null;
  destroyed = false;

  constructor(
    readonly act: Act,
    private readonly log: string[],
  ) {}

  private name(step: number): string {
    return `${this.act.scene} ${this.act.award}.${step}`;
  }
  play(step: number) {
    this.log.push(`play ${this.name(step)}`);
    this.running = true;
  }
  settle(step: number) {
    this.log.push(`settle ${this.name(step)}`);
    this.running = false;
  }
  finish() {
    this.log.push('finish');
    this.running = false;
  }
  addReveal(winners: Finalist[]) {
    this.winners = winners;
  }
  destroy() {
    this.destroyed = true;
  }
}

function open(gala: FakeGala) {
  const log: string[] = [];
  const scenes: FakeScene[] = [];
  const show = new Show(
    runningOrder(gala.all, gala.groupVideos),
    (act) => {
      const scene = new FakeScene(act, log);
      scenes.push(scene);
      return scene;
    },
    gala,
  );
  return {
    show,
    log,
    scene: () => scenes.at(-1)!,
    /** Goes on `times` steps, letting each one end. */
    async walk(times: number) {
      for (let i = 0; i < times; i++) {
        scenes.at(-1)!.running = false;
        await show.next();
      }
      scenes.at(-1)!.running = false;
    },
  };
}

/** Two people per award: title, two people, drums and winner in `glasses`; one more in `fridge`. */
const TO_DRUMS = 4; // from the opening
const twoAwards = () => new FakeGala([anAward({ title: 'Uno' }), anAward({ title: 'Dos' })]);

describe('Show', () => {
  it('goes through the whole night', async () => {
    const gala = twoAwards();
    const { show, log, walk } = open(gala);
    show.resume({ award: 0, step: 0 });
    await walk(5 + 6 + 1);
    expect(log[0]).toBe('play opening 0.0');
    expect(log).toContain('play glasses 1.4');
    expect(log.at(-1)).toBe('play closing 3.0');
    expect(gala.revealed).toEqual(['Uno', 'Dos']);
    expect(show.ended()).toBe(true);
    await walk(1);
    expect(log.at(-1)).toBe('play closing 3.0');
  });

  it('ends an animation with a press, without going on', async () => {
    const { show, log } = open(twoAwards());
    show.resume({ award: 0, step: 0 });
    await show.next();
    expect(log).toEqual(['play opening 0.0', 'finish']);
    await show.next();
    expect(log.at(-1)).toBe('play glasses 1.0');
  });

  it('saves its place at every step', async () => {
    const gala = twoAwards();
    const { show, walk } = open(gala);
    show.resume({ award: 0, step: 0 });
    await walk(2);
    await vi.waitFor(() => expect(gala.at).toEqual({ award: 1, step: 1 }));
  });

  it('goes on if a place is not saved', async () => {
    const gala = twoAwards();
    const { show, log, walk } = open(gala);
    show.resume({ award: 0, step: 0 });
    gala.failure = new AppError('network');
    await walk(2);
    gala.failure = null;
    await walk(1);
    expect(log.at(-1)).toBe('play glasses 1.2');
    await vi.waitFor(() => expect(gala.at).toEqual({ award: 1, step: 2 }));
    expect(show.error()).toBeNull();
  });

  describe('revealing', () => {
    it('asks for the winner only when leaving the drums', async () => {
      const gala = twoAwards();
      const { show, scene, walk } = open(gala);
      show.resume({ award: 0, step: 0 });
      await walk(TO_DRUMS);
      expect(gala.revealed).toEqual([]);
      await walk(1);
      expect(gala.revealed).toEqual(['Uno']);
      expect(scene().winners!.map(({ name }) => name)).toEqual(['Luna']);
    });

    it('asks once, however many times it is pressed', async () => {
      const gala = twoAwards();
      const { show, log, walk } = open(gala);
      show.resume({ award: 0, step: 0 });
      await walk(TO_DRUMS);
      let arrive!: () => void;
      gala.delay = new Promise((resolve) => (arrive = resolve));
      const first = show.next();
      expect(show.waiting()).toBe(true);
      await show.next();
      show.back();
      expect(log.at(-1)).toBe('play glasses 1.3');
      arrive();
      await first;
      expect(show.waiting()).toBe(false);
      expect(gala.revealed).toEqual(['Uno']);
      expect(log.at(-1)).toBe('play glasses 1.4');
    });

    it('stays in the drums without a connection, and tries again', async () => {
      const gala = twoAwards();
      const { show, log, walk } = open(gala);
      show.resume({ award: 0, step: 0 });
      await walk(TO_DRUMS);
      gala.failure = new AppError('network');
      await walk(1);
      expect(show.error()).toContain('No hay conexión');
      expect(log.at(-1)).toBe('play glasses 1.3');
      gala.failure = null;
      await walk(1);
      expect(show.error()).toBeNull();
      expect(log.at(-1)).toBe('play glasses 1.4');
    });

    it('does nothing if the page closed while waiting', async () => {
      const gala = twoAwards();
      const { show, log, walk } = open(gala);
      show.resume({ award: 0, step: 0 });
      await walk(TO_DRUMS);
      const pending = show.next();
      show.destroy();
      await pending;
      expect(log.at(-1)).toBe('play glasses 1.3');
    });
  });

  describe('going back', () => {
    it('shows the step before, already finished', async () => {
      const { show, log, walk } = open(twoAwards());
      show.resume({ award: 0, step: 0 });
      await walk(3);
      show.back();
      expect(log.at(-1)).toBe('settle glasses 1.1');
    });

    it('returns to the winner of the award before, the same one', async () => {
      const gala = twoAwards();
      const { show, log, scene, walk } = open(gala);
      show.resume({ award: 0, step: 0 });
      await walk(TO_DRUMS + 2);
      show.back();
      expect(log.at(-1)).toBe('settle glasses 1.4');
      expect(scene().winners!.map(({ name }) => name)).toEqual(['Luna']);
      show.back();
      await walk(1);
      expect(log.at(-1)).toBe('play glasses 1.4');
      expect(gala.revealed).toEqual(['Uno']);
    });

    it('stops at the opening', () => {
      const { show, log } = open(twoAwards());
      show.resume({ award: 0, step: 0 });
      show.back();
      expect(log).toEqual(['play opening 0.0']);
    });
  });

  describe('after a reload', () => {
    it('goes on at the same step', () => {
      const { show, log } = open(twoAwards());
      show.resume({ award: 1, step: 2 });
      expect(log).toEqual(['settle glasses 1.2']);
    });

    it('shows a winner that was already out', async () => {
      const gala = twoAwards();
      await gala.reveal(gala.all[0].id);
      const { show, log, scene } = open(gala);
      show.resume({ award: 1, step: 4 });
      expect(log).toEqual(['settle glasses 1.4']);
      expect(scene().winners!.map(({ name }) => name)).toEqual(['Luna']);
    });

    it('waits in the drums if the winner is not known', () => {
      const { show, log } = open(twoAwards());
      show.resume({ award: 1, step: 4 });
      expect(log).toEqual(['settle glasses 1.3']);
    });

    it('finds a video by its step', () => {
      const gala = new FakeGala([anAward()], null, [{ stage: 'gala', youtubeId: 'x' }]);
      const { show, log } = open(gala);
      show.resume({ award: 0, step: 1 });
      expect(log).toEqual(['settle video 0.0']);
    });

    it('takes the last step of the award if the saved one does not exist', () => {
      const { show, log } = open(twoAwards());
      show.resume({ award: 3, step: 99 });
      expect(log).toEqual(['settle closing 3.0']);
    });
  });

  it('knows the award that comes next, to load it ahead', async () => {
    const gala = twoAwards();
    const { show, walk } = open(gala);
    show.resume({ award: 0, step: 0 });
    expect(show.upNext()?.title).toBe('Uno');
    await walk(1);
    expect(show.upNext()?.title).toBe('Dos');
  });
});
