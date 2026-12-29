import { anAward } from '../../../data/fakes/fake-gala';
import { aFinalist } from '../../../data/fakes/fake-votes';
import { Finalist } from '../../../data/models';
import { ClipLibrary } from '../clip-library';
import { Act, runningOrder } from '../running-order';
import { Sound } from '../sound/sound';
import { openScene } from './registry';

const NAMES = ['Ana', 'Beto', 'Mengana de los Palotes y Compañía Limitada', 'Zutano', 'Eva', 'Fin'];

function open(act: Act, winners = new Map<string, Finalist[]>()) {
  const host = document.createElement('div');
  const acts = runningOrder([], []);
  const scene = openScene(act, {
    host,
    acts: act.scene === 'closing' ? [...acts, act] : acts,
    winners,
    sound: new Sound(),
    clips: new ClipLibrary(async () => 'blob:clip'),
    still: true,
  });
  // Titles are split into words to animate them, and the spaces between are lost.
  const read = (text: string) => text.replace(/\s/g, '');
  return { host, scene, shows: (text: string) => read(host.textContent!).includes(read(text)) };
}

/** The three acts of a night, one per scene, all with this award. */
function acts(count: number, kind: 'person' | 'moment' = 'person') {
  const finalists = NAMES.slice(0, count).map((name) => aFinalist(name, { youtube_id: null }));
  const award = anAward({ title: 'Clase de premio', finalists, kind });
  const night = runningOrder([award, { ...award, id: 'two' }, { ...award, id: 'three' }], []);
  return night.filter(({ data }) => data);
}

describe.each([2, 4, 6])('with %i finalists', (count) => {
  it.each(acts(count))('$scene has one step for each press', (act) => {
    const { scene } = open(act);
    expect(scene.steps).toBe(act.steps - 1); // the winner comes later
    scene.addReveal([act.data!.finalists[0]]);
    expect(scene.steps).toBe(act.steps);
  });

  it.each(acts(count))('$scene shows the award and everyone in it', (act) => {
    const { scene, shows } = open(act);
    scene.settle(act.steps - 2);
    expect(shows('Clase de premio')).toBe(true);
    for (const { name } of act.data!.finalists) expect(shows(name)).toBe(true);
  });
});

describe('an award scene', () => {
  it.each(acts(4))('$scene says who won, one or several', (act) => {
    for (const winners of [act.data!.finalists.slice(0, 1), act.data!.finalists]) {
      const { host, scene } = open(act);
      scene.addReveal(winners);
      scene.settle(act.steps - 1);
      const reveal = host.querySelector('[data-winners]')!;
      for (const { name } of winners) expect(reveal.textContent).toContain(name);
    }
  });

  it.each(acts(4))('$scene has something to say when nobody voted', (act) => {
    const { host, scene } = open(act);
    scene.addReveal([]);
    scene.settle(act.steps - 1);
    const text = host.querySelector('[data-winners]')!.textContent;
    expect(text).toContain(act.scene === 'glasses' ? 'Se secó la leche' : 'No apareció nadie');
  });

  it.each(acts(2))('$scene writes names as text, never as code', (act) => {
    act.data!.finalists[0] = aFinalist('<img src=x>');
    const { host, scene, shows } = open(act);
    scene.addReveal(act.data!.finalists);
    expect(shows('<img src=x>')).toBe(true);
    expect(host.querySelector('img[src="x"]')).toBeNull();
  });

  it.each(acts(2, 'moment'))('$scene plays each clip before its place', (act) => {
    const { host, scene } = open(act);
    const door = act.scene === 'glasses' ? 0 : 1;
    const watching = () => host.querySelector('[data-clip]')?.textContent ?? null;
    scene.settle(1 + door);
    expect(watching()).toContain('Ana');
    scene.settle(2 + door);
    expect(watching()).toBeNull();
    scene.settle(3 + door);
    expect(watching()).toContain('Beto');
    scene.destroy();
    expect(watching()).toBeNull();
  });
});

describe('the closing', () => {
  it('names every award with its winners', () => {
    const awards = [
      anAward({ title: 'Uno' }),
      anAward({ title: 'Dos' }),
      anAward({ title: 'Tres' }),
    ];
    const winners = new Map([
      [awards[0].id, awards[0].finalists],
      [awards[1].id, awards[1].finalists.slice(0, 1)],
      [awards[2].id, []],
    ]);
    const night = runningOrder(awards, []);
    const host = document.createElement('div');
    openScene(night.at(-1)!, {
      host,
      acts: night,
      winners,
      sound: new Sound(),
      clips: new ClipLibrary(async () => ''),
      still: true,
    }).settle(0);
    const rows = [...host.querySelectorAll('li')].map((row) => row.textContent);
    expect(rows[0]).toContain('Luna y Mengana');
    expect(rows[1]).toContain('Luna');
    expect(rows[2]).toContain('Nadie');
  });
});
