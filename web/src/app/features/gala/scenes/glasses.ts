import { gsap } from 'gsap';
import { SplitText } from 'gsap/SplitText';
import { Liquid } from '../../../shared/liquid';
import { Act } from '../running-order';
import { clipStep } from './clip';
import { canvas, fit, h, svg } from './dom';
import { face } from './face';
import { FAR_MILK, flood, FULL, MILK, surface } from './flood';
import { places, WIDTH } from './layout';
import { Spill } from './spill';
import { nobody } from './nobody';
import { IN_OUT, TimelineScene } from './timeline-scene';

const DEPTH = 306; // from the rim to the bottom of a glass, in its own units
const HEAD = 0.56; // a face of 200, inside the glass

let created = 0;

/** Each finalist floats on the milk of their glass. The winner's spills over. */
export function glasses(scene: TimelineScene, { data }: Act): void {
  const award = data!;
  const { root, timeline, backstage } = scene;
  const spots = places(award.finalists.length, 560);
  const twoRows = spots.at(-1)!.row > 0;
  const scale = twoRows ? 0.76 : 1.55;
  const rise = twoRows ? 24 : 46; // how far the spill lifts the winner's face
  const top = (row: number) => (twoRows ? 300 + row * 372 : 330);

  const title = h('div', {
    class: 'absolute origin-top-left font-display leading-none',
    style: { left: '110px', top: '270px' },
    text: award.title,
  });
  root.append(title);
  fit(title, 1700, 500, 230);
  const question = h('div', {
    class: 'absolute text-right font-display leading-none text-balance text-snout',
    style: { right: '110px', top: '84px', width: '800px', fontSize: '84px' },
    text: '¿A quién se le bota la leche?',
  });
  gsap.set(question, { autoAlpha: 0 });
  const art = canvas();
  root.append(question, art);

  const tension = { v: 0 };
  const cups = award.finalists.map((finalist, i) => {
    const { x, row, width } = spots[i];
    const id = `glass-${created++}`;
    const [far, near] = [svg('path', { fill: FAR_MILK }), svg('path', { fill: MILK })];
    const head = svg('g', {}, face(finalist, i, backstage.clips));
    const glass = svg(
      'g',
      {},
      svg(
        'clipPath',
        { id },
        svg('path', { d: 'M12-400H188V6H186L168 300q-1 10-12 10H44q-11 0-12-10L14 6H12Z' }),
      ),
      svg('g', { 'clip-path': `url(#${id})` }, far, head, near),
      svg('path', {
        d: 'M14 6 32 300q1 10 12 10h112q11 0 12-10L186 6',
        fill: 'none',
        stroke: MILK,
        'stroke-width': 7,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
      }),
    );
    art.append(glass);
    const label = h('div', {
      class: 'absolute text-center font-display leading-none text-balance',
      style: { left: `${x - width / 2 + 20}px`, top: `${top(row) + DEPTH * scale + 30}px` },
      text: finalist.name,
    });
    root.append(label);
    fit(label, width - 40, twoRows ? 74 : 150, twoRows ? 50 : 74);
    gsap.set(label, { y: 40, autoAlpha: 0 });
    return {
      finalist,
      x,
      top: top(row),
      glass,
      far,
      near,
      head,
      label,
      liquid: new Liquid(),
      /** Animated: how full it is, how far below it waits, how much spills and how much it shows. */
      state: { level: 0, below: 900, flow: 0, wet: 0 },
      before: 0,
      /** Where the face is on the stage, for when it leaves the glass. */
      face: { x, y: 0, size: 0 },
    };
  });

  scene.frame((time, seconds) => {
    cups.forEach((cup, i) => {
      const { state, liquid } = cup;
      const race =
        tension.v * (0.2 * Math.sin(time * 4.3 + i * 1.9) + 0.13 * Math.sin(time * 7.1 + i * 4.4));
      const level = Math.max(0, state.level + race);
      const speed = (level - cup.before) / Math.max(seconds, 0.004);
      cup.before = level;
      if (Math.abs(speed) > 0.15) {
        liquid.drop(0.3 + Math.random() * 0.4, Math.min(Math.abs(speed) * 1.1, 3));
      }
      const sway = 0.06 * Math.sin(2.1 * time + i) + 0.04 * Math.sin(3.4 * time);
      liquid.advance(seconds, sway + tension.v * 0.12 * Math.sin(9 * time + i * 2));

      const y = DEPTH - 292 * level;
      const { heights } = liquid;
      const middle = heights.length / 2;
      const shake = tension.v * 2.2 * Math.sin(time * 41 + i * 2);
      cup.glass.setAttribute(
        'transform',
        `translate(${cup.x - 100 * scale + shake} ${cup.top + state.below}) scale(${scale})`,
      );
      cup.near.setAttribute('d', level ? surface(heights, 12, 188, y, 1) : '');
      cup.far.setAttribute('d', level ? surface(heights, 12, 188, y - 6, -0.5) : '');
      const lean = Math.atan((heights[middle + 4] - heights[middle - 4]) / 46) * -57;
      const headY = Math.min(y - heights[middle] - 26, 246) - rise * state.wet;
      cup.head.setAttribute(
        'transform',
        `translate(100 ${headY}) rotate(${lean}) scale(${HEAD}) translate(-100 -100)`,
      );
      cup.face = { x: cup.x, y: cup.top + state.below + scale * headY, size: 200 * HEAD * scale };
    });
  });

  // The award
  scene.step((t) => {
    const { words } = new SplitText(title, { type: 'words' });
    words.forEach((_, i) => scene.sound(t + 0.1 + i * 0.07, 'thud'));
    timeline.fromTo(
      words,
      { yPercent: 60, autoAlpha: 0 },
      { yPercent: 0, autoAlpha: 1, stagger: 0.07 },
      t,
    );
  });

  // Each finalist
  cups.forEach(({ finalist, state, label }, i) => {
    if (award.kind === 'moment') clipStep(scene, finalist);
    scene.step((t) => {
      if (!i) timeline.to(title, { scale: 0.42, y: -196, duration: 1, ease: IN_OUT }, t);
      const at = t + (i ? 0 : 0.45);
      const progress = i / Math.max(cups.length - 1, 1);
      scene.sound(at + 0.25, 'clink');
      scene.sound(at + 0.8, 'plop');
      scene.sound(at + 1.5, 'sting', i);
      scene.music({ pour: 0.7 }, at + 0.45, 0.15);
      scene.music({ pour: 0 }, at + 1.4, 0.3);
      scene.music({ suspense: 0.45 + progress * 0.15, strings: progress * 0.42 }, at + 0.6, 0.8);
      timeline
        .to(state, { below: 0, duration: 0.9 }, at)
        .to(state, { level: 0.55, duration: 1.3, ease: 'power2.inOut' }, at + 0.35)
        .to(label, { y: 0, autoAlpha: 1, duration: 0.7 }, at + 0.7);
    });
  });

  // The drums
  scene.step((t) => {
    timeline
      .to(question, { autoAlpha: 1, duration: 0.4 }, t)
      .to(tension, { v: 1, duration: 2.6, ease: 'power2.in' }, t);
    scene.music({ suspense: 0.2, strings: 0.55 }, t, 1);
    scene.music({ roll: 0.8 }, t, 3.2, 'power1.in');
  });

  scene.onReveal((winners) =>
    scene.step((t) => {
      const won = cups.filter((cup) => winners.some(({ id }) => id === cup.finalist.id));
      const others = cups.filter((cup) => !won.includes(cup)).map(({ state }) => state);
      scene.sound(t, 'blackout');
      scene.music({ suspense: 0, strings: 0, roll: 0 }, t, 0.06);
      timeline
        .to(question, { autoAlpha: 0, duration: 0.4 }, t + 0.2)
        .to(tension, { v: 0, duration: 0.7, ease: 'power2.out' }, t);

      if (!won.length) {
        const layer = h('div', { class: 'absolute inset-0' });
        layer.dataset['winners'] = '';
        root.append(layer);
        timeline
          .to(others, { level: 0, duration: 1.6, ease: 'power2.inOut' }, t + 0.3)
          .to([art, title, ...cups.map(({ label }) => label)], { opacity: 0.16 }, t + 1.7);
        nobody(scene, layer, 'Se secó la leche', t + 2);
        return;
      }

      const wave = flood(scene, award, winners);
      wave.layer.dataset['winners'] = '';
      for (const cup of won) {
        const spill = new Spill();
        const shade = svg('path', { fill: FAR_MILK, transform: 'translate(-5 3)' });
        const milk = svg('path', { fill: MILK });
        const edge = svg('path', {
          d: 'M20 20 36 296q1 8 10 8h108q9 0 10-8L180 20',
          fill: 'none',
          stroke: FAR_MILK,
          'stroke-width': 5,
          'stroke-linecap': 'round',
        });
        cup.glass.prepend(shade);
        cup.glass.append(milk, edge);
        scene.frame((_, seconds) => {
          const { flow, wet } = cup.state;
          edge.style.opacity = shade.style.opacity = String(wet);
          // Once out of the milk, nothing covers the winner's face.
          if (wet > 0.6) cup.glass.append(cup.head);
          else cup.near.before(cup.head);
          if (!wet) spill.reset();
          const floor = Math.min((wave.sea.y + 20 - cup.top) / scale, 540);
          spill.advance(seconds, flow, floor, (x) =>
            wave.tide.drop((cup.x + (x - 100) * scale) / WIDTH, 0.05),
          );
          const line = wet ? spill.outline() : '';
          milk.setAttribute('d', line);
          shade.setAttribute('d', line);
        });
      }
      // From its glass to its place, as `out` goes from 0 to 1.
      const trip = { out: 0 };
      const photos = wave.people.map(({ photo }) => photo);
      gsap.set(photos, { autoAlpha: 0 });
      scene.frame((time) =>
        wave.people.forEach(({ photo, rest }, i) => {
          const from = cups.find(({ finalist }) => finalist.id === winners[i].id)!.face;
          const at = (a: number, b: number) => a + (b - a) * trip.out;
          const size = at(from.size, rest.size);
          wave.place(photo, at(from.x, rest.x), at(from.y, rest.y), size, time, trip.out);
        }),
      );

      const spill = t + 2.45;
      scene.sound(t + 0.4, 'rise');
      scene.sound(t + 1.72, 'light');
      scene.sound(spill, 'fanfare');
      scene.sound(t + 4.3, 'moo');
      scene.music({ pour: 0.9 }, t + 1.6, 0.3);
      scene.music({ pour: 0 }, t + 3.4, 0.6);
      scene.music({ party: 0.5 }, t + 3.9, 0.5);
      if (others.length) {
        timeline.to(others, { level: 0.12, duration: 1.1, ease: 'power2.inOut' }, t + 0.1);
      }
      const states = won.map(({ state }) => state);
      timeline
        // It comes back with the winner, and the face needs the room.
        .to(title, { opacity: 0, duration: 0.5 }, t + 0.8)
        .to(states, { level: 1.02, duration: 1.3, ease: 'power2.inOut' }, t + 0.4)
        .to(states, { flow: 1, duration: 0.35, ease: 'power1.in' }, t + 1.55)
        .to(states, { wet: 1, duration: 0.7, ease: 'power2.out' }, t + 1.65)
        .set(states, { flow: 0 }, spill + 1.7)
        .set(
          won.map(({ head }) => head),
          { autoAlpha: 0 },
          spill,
        )
        .set(photos, { autoAlpha: 1 }, spill)
        .to(wave.sea, { y: FULL, duration: 1.7, ease: 'power1.inOut' }, spill)
        .to(trip, { out: 1, duration: 1.7, ease: IN_OUT }, spill)
        .call(() => wave.tide.push(0.8, -16), undefined, spill + 0.05);
      wave.showTexts(t + 3.4);
    }),
  );
}
