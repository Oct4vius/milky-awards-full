import { gsap } from 'gsap';
import { fit, h } from './dom';
import { FULL, milk } from './flood';
import { WIDTH } from './layout';
import { TimelineScene } from './timeline-scene';

const TOP = 230;
const ROOM = 820;
const list = new Intl.ListFormat('es', { type: 'conjunction' });

/** Every award with its winners, all at once. */
export function closing(scene: TimelineScene): void {
  const { root, timeline, backstage } = scene;
  const awards = backstage.acts.flatMap(({ data }) => data ?? []);
  const columns = Math.ceil(awards.length / 5);
  const rows = Math.ceil(awards.length / columns);
  const width = (WIDTH - 160) / columns;
  const height = Math.min(ROOM / rows, 200);

  const { sea, tide } = milk(scene, root);
  const heading = h('h1', {
    class: 'absolute inset-x-0 text-center font-display leading-none text-spot',
    style: { top: '64px', fontSize: '124px' },
    text: 'Se acabó la leche',
  });
  const board = h('ul', { class: 'text-spot' });
  root.append(heading, board);

  const items = awards.map(({ id, title }, i) => {
    const names = (backstage.winners.get(id) ?? []).map(({ name }) => name);
    const award = h('div', { class: 'truncate font-semibold text-faint', text: title });
    const who = h('div', {
      class: 'font-display leading-none',
      text: names.length ? list.format(names) : 'Nadie',
    });
    const item = h(
      'li',
      {
        class: 'absolute',
        // Column by column, in the order of the night.
        style: {
          left: `${80 + Math.floor(i / rows) * width}px`,
          top: `${TOP + (i % rows) * height}px`,
          width: `${width - 40}px`,
        },
      },
      award,
      who,
    );
    board.append(item);
    fit(award, width - 40, 60, 32);
    fit(who, width - 40, Math.min(height - 62, 96), 64);
    return item;
  });
  gsap.set([heading, ...items], { autoAlpha: 0, y: 40 });

  scene.step((t) => {
    scene.music({ pour: 0.7 }, t, 0.3);
    scene.music({ pour: 0 }, t + 1.3, 0.5);
    timeline
      .to(sea, { y: FULL, duration: 1.6, ease: 'power1.inOut' }, t)
      .call(() => tide.push(0.2, 16), undefined, t + 0.1)
      .to(heading, { autoAlpha: 1, y: 0, duration: 0.8 }, t + 1.4)
      .to(items, { autoAlpha: 1, y: 0, duration: 0.6, stagger: 0.07 }, t + 1.8);
    scene.sound(t + 1.4, 'fanfare');
    scene.music({ party: 0.5 }, t + 2.8, 0.5);
    scene.sound(t + 3.4, 'moo');
  });
}
