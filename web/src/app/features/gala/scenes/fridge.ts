import { gsap } from 'gsap';
import { SplitText } from 'gsap/SplitText';
import { Award } from '../../../data/gala';
import { Finalist } from '../../../data/models';
import { Act } from '../running-order';
import { carton, TALL, TOTAL, WIDE } from './carton';
import { clipStep } from './clip';
import { fit, h, svg } from './dom';
import { DRY, flood, FULL, MILK } from './flood';
import { places, WIDTH } from './layout';
import { nobody } from './nobody';
import { IN_OUT, TimelineScene } from './timeline-scene';

const SHELF = 868;
const FLOOR = 950;
const PERSPECTIVE = '2600px';
const MAGNETS = ['#fffdf7', '#ff9fb6', '#ebe4d6'];

/** The finalists are wanted on the cartons of a fridge. Somebody turns up. */
export const fridge = (scene: TimelineScene, act: Act) => build(scene, act.data!, false);

/** The last award of the night: the same fridge, but this time the carton spills. */
export const finale = (scene: TimelineScene, act: Act) => build(scene, act.data!, true);

function build(scene: TimelineScene, award: Award, spills: boolean): void {
  const { root, timeline, backstage, levels } = scene;
  const spots = places(award.finalists.length, 460);
  const twoRows = spots.at(-1)!.row > 0;
  const scale = twoRows ? 0.56 : 1;
  const shelf = (row: number) => (twoRows && !row ? 470 : SHELF);

  // Inside
  const strip = (top: number, height: number, color: string) =>
    h('div', {
      class: `absolute inset-x-0 ${color}`,
      style: { top: `${top}px`, height: `${height}px` },
    });
  const room = h(
    'div',
    {
      class: 'absolute inset-0 bg-milk',
      style: { perspective: PERSPECTIVE, perspectiveOrigin: '50% 45%' },
    },
    strip(0, twoRows ? 110 : 150, 'bg-hide'),
    strip(860, 220, 'bg-hide'),
    strip(880, 150, 'bg-spot'),
  );
  if (twoRows) room.append(strip(shelf(0) + 6, 22, 'bg-spot'));
  root.append(room);
  const onShelf = (text: string, color: string) => {
    const label = h('div', {
      class: `absolute grid content-center text-center font-display leading-none ${color}`,
      style: { left: '110px', top: '890px', height: '130px' },
      text,
    });
    room.append(label);
    return fit(label, 1700, 130, 84);
  };
  const title = onShelf(award.title, 'text-milk');
  const question = onShelf('¿Quién apareció?', 'text-snout');
  const boxes = award.finalists.map((finalist, i) => {
    const box = carton(room, finalist, i, backstage.clips);
    const { x, row } = spots[i];
    gsap.set(box, {
      x: x - WIDE / 2,
      y: shelf(row) - TALL,
      scale,
      rotationY: 180,
      transformOrigin: '50% 100%',
    });
    return box;
  });
  const dark = h('div', { class: 'absolute inset-0 bg-spot' });
  root.append(dark);
  gsap.set([dark, question], { autoAlpha: 0 });

  // The door
  const heading = h('div', {
    class: 'absolute font-display leading-none',
    style: { left: '130px', top: '270px' },
    text: award.title,
  });
  const leaf = h(
    'div',
    { class: 'absolute inset-0 origin-left bg-spot backface-hidden' },
    heading,
    h('div', {
      class: 'absolute bg-milk',
      style: {
        right: '70px',
        top: '330px',
        width: '34px',
        height: '420px',
        borderRadius: '20px',
      },
    }),
  );
  const door = h('div', { class: 'absolute inset-0', style: { perspective: PERSPECTIVE } }, leaf);
  root.append(door);
  fit(heading, 1560, 500, 226);
  const letters = new SplitText(heading, { type: 'words,chars' }).chars;
  gsap.set(letters, {
    color: (i: number) => MAGNETS[(i * 7) % 3],
    rotation: (i: number) => ((i * 37) % 15) - 7,
    autoAlpha: 0,
    scale: 1.5,
  });

  // The light fails as the fear grows, and the hum of the fridge with it.
  const fear = { v: 0, dark: 0 };
  let off = false;
  scene.heard = () => ({ ...levels, hum: levels.hum * (fear.v && off ? 0.15 : 1) });
  scene.frame((time) => {
    off = Math.sin(time * 23) * Math.sin(time * 7.7) > 0.45;
    boxes.forEach((box, i) =>
      gsap.set(box, { rotationZ: fear.v * 1.4 * Math.sin(time * 38 + i * 2) }),
    );
    dark.style.opacity = String(fear.v ? Math.min(1, fear.dark + (off ? 0.35 * fear.v : 0)) : 0);
  });

  // The award
  scene.step((t) => {
    timeline.to(
      letters,
      { autoAlpha: 1, scale: 1, duration: 0.35, ease: 'power3.in', stagger: 0.045 },
      t,
    );
    letters.forEach((_, i) => scene.sound(t + 0.33 + i * 0.045, 'magnet'));
  });
  scene.step((t) => {
    scene.sound(t, 'door');
    timeline
      .to(leaf, { rotationY: -112, duration: 1.5, ease: 'power2.inOut' }, t)
      .set(door, { autoAlpha: 0 }, t + 1.5);
    scene.music({ hum: 0.5, suspense: 0.4 }, t + 0.3, 1.2);
  });

  // Each finalist
  boxes.forEach((box, i) => {
    if (award.kind === 'moment') clipStep(scene, award.finalists[i]);
    scene.step((t) => {
      const progress = i / Math.max(boxes.length - 1, 1);
      const jump = 70 * scale;
      scene.sound(t, 'whoosh');
      scene.sound(t + 0.84, 'thud');
      scene.sound(t + 0.86, 'sting', i);
      timeline
        .to(box, { y: `-=${jump}`, duration: 0.35, ease: 'power2.out' }, t)
        .to(box, { rotationY: 372, duration: 1, ease: IN_OUT }, t)
        .to(box, { y: `+=${jump}`, duration: 0.4, ease: 'bounce.out' }, t + 0.7)
        .to(box, { rotationY: 360, duration: 0.5 }, t + 1);
      scene.music({ suspense: 0.45 + progress * 0.15, strings: progress * 0.42 }, t + 0.6, 0.8);
    });
  });

  // The drums
  scene.step((t) => {
    timeline
      .to(title, { autoAlpha: 0, duration: 0.25 }, t)
      .to(question, { autoAlpha: 1, duration: 0.4 }, t + 0.2)
      .set(dark, { visibility: 'visible' }, t)
      .to(fear, { v: 1, dark: 0.4, duration: 2.6, ease: 'power1.in' }, t);
    scene.music({ suspense: 0.2, strings: 0.55 }, t, 1);
    scene.music({ roll: 0.8 }, t, 3.2, 'power1.in');
  });

  scene.onReveal((winners) =>
    scene.step((t) => {
      const end = h(
        'div',
        { class: 'absolute inset-0 bg-snout text-spot' },
        strip(FLOOR - 10, 140, 'bg-spot'),
      );
      end.dataset['winners'] = '';
      root.append(end);
      gsap.set(end, { autoAlpha: 0 });

      // Everything stops at once, and a second of silence in the dark.
      scene.sound(t, 'blackout');
      scene.music({ hum: 0, suspense: 0, strings: 0, roll: 0 }, t, 0.06);
      timeline.to(fear, { dark: 1, duration: 0.12, ease: 'none' }, t);
      const on = t + 1.5;
      scene.sound(on, 'light');
      timeline.set(end, { autoAlpha: 1 }, on).set(fear, { v: 0 }, on);
      if (!winners.length) return nobody(scene, end, 'No apareció nadie', on + 0.7);
      turnUp(scene, end, award, winners, on, spills);
    }),
  );
}

/** The cartons of the winners turn around. Several stand side by side and share the stamp. */
function turnUp(
  scene: TimelineScene,
  end: HTMLElement,
  award: Award,
  winners: Finalist[],
  on: number,
  spills: boolean,
): void {
  const { timeline, backstage } = scene;
  const alone = winners.length === 1;
  const width = Math.min(520, 1840 / winners.length);
  const scale = alone ? 1.25 : Math.min(0.95, (width - 30) / WIDE);

  const found = winners.map((winner, i) => {
    const x = WIDTH / 2 + (i - (winners.length - 1) / 2) * width;
    const spot = h('div', {
      class: 'absolute',
      style: {
        left: `${x - WIDE / 2}px`,
        top: `${FLOOR - TALL}px`,
        width: `${WIDE}px`,
        height: `${TALL}px`,
        perspective: PERSPECTIVE,
      },
    });
    end.append(spot);
    const index = award.finalists.findIndex(({ id }) => id === winner.id);
    const box = carton(spot, winner, index, backstage.clips);
    gsap.set(box, { scale, transformOrigin: '50% 100%', rotationY: -700 });
    return { x, spot, box };
  });
  const boxes = found.map(({ box }) => box);

  const wide = alone ? 680 : 940;
  const stamp = h('div', {
    class: 'absolute bg-spot text-center font-display leading-none text-milk',
    style: {
      left: `${(alone ? WIDE : WIDTH) / 2 - wide / 2}px`,
      top: alone ? '-138px' : '170px',
      width: `${wide}px`,
      fontSize: '124px',
      padding: '16px 0 28px',
      borderRadius: '34px 26px 38px 24px',
    },
    text: alone ? '¡Apareció!' : '¡Aparecieron!',
  });
  (alone ? found[0].spot : end).append(stamp);
  gsap.set(stamp, { rotation: alone ? -8 : -3, scale: 1.7, autoAlpha: 0 });

  scene.sound(on + 0.1, 'whoosh');
  scene.sound(on + 1.95, 'stamp');
  scene.sound(on + 2.2, 'fanfare');
  timeline
    .to(boxes, { rotationY: 14, duration: 1.8, ease: 'power3.out' }, on)
    .to(stamp, { autoAlpha: 1, scale: 1, duration: 0.25, ease: 'power3.in' }, on + 1.72)
    .to(boxes, { y: 8, duration: 0.07, yoyo: true, repeat: 3 }, on + 1.97);

  if (spills) {
    const last = found[found.length - 1];
    return spill(scene, end, award, winners, { ...last, scale }, on + (alone ? 4.3 : 5));
  }

  scene.music({ party: 0.5 }, on + 4.3, 0.5);
  scene.sound(on + 4.6, 'moo');
  const texts = alone
    ? besideCarton(end, award.title, winners[0].name)
    : underCartons(end, award.title, winners, found, width);
  gsap.set(texts, { x: alone ? 70 : 0, autoAlpha: 0 });
  const aside = on + 2.9;
  if (alone) {
    scene.sound(aside, 'whoosh');
    timeline.to(found[0].spot, { x: -470, duration: 0.8, ease: IN_OUT }, aside);
  }
  timeline.to(texts, { x: 0, autoAlpha: 1, duration: 0.7, stagger: 0.12 }, aside + 0.5);
}

function besideCarton(end: HTMLElement, title: string, winner: string): HTMLElement[] {
  const name = h('div', {
    class: 'absolute font-display leading-none',
    style: { left: '900px' },
    text: winner,
  });
  const under = h('div', {
    class: 'absolute font-semibold leading-tight',
    style: { left: '906px' },
    text: title,
  });
  end.append(name, under);
  fit(name, 940, 460, 250);
  fit(under, 900, 240, 64);
  const middle = 420;
  name.style.top = `${middle - name.offsetHeight / 2}px`;
  under.style.top = `${middle + name.offsetHeight / 2 + 28}px`;
  return [name, under];
}

function underCartons(
  end: HTMLElement,
  title: string,
  winners: Finalist[],
  found: { x: number }[],
  width: number,
): HTMLElement[] {
  const heading = h('div', {
    class: 'absolute text-center font-semibold leading-tight',
    style: { left: '110px', top: '40px' },
    text: title,
  });
  end.append(heading);
  fit(heading, 1700, 110, 64);
  const names = winners.map(({ name }, i) => {
    const label = h('div', {
      class: 'absolute grid content-center text-center font-display leading-none text-milk',
      style: {
        left: `${found[i].x - width / 2 + 15}px`,
        top: `${FLOOR}px`,
        height: '120px',
      },
      text: name,
    });
    end.append(label);
    return fit(label, width - 30, 120, 84);
  });
  return [heading, ...names];
}

/** A carton tips over and its milk covers the screen. */
function spill(
  scene: TimelineScene,
  end: HTMLElement,
  award: Award,
  winners: Finalist[],
  pourer: { x: number; spot: HTMLElement; box: HTMLElement; scale: number },
  at: number,
): void {
  const { timeline } = scene;
  const wave = flood(scene, award, winners);
  const stream = svg('path', { fill: MILK });
  wave.art.prepend(stream);
  end.append(wave.layer);

  const pour = { x: 0, y: 0, lean: 0, flow: 0 };
  const reach = TOTAL * pourer.scale - TALL / 2; // from the middle it turns around to its spout
  scene.frame((time) => {
    pourer.spot.style.transform = `translate(${pour.x}px,${pour.y}px) rotate(${pour.lean}deg)`;
    const angle = (pour.lean * Math.PI) / 180;
    const x = pourer.x + pour.x + reach * Math.sin(angle);
    const y = FLOOR - TALL / 2 + pour.y - reach * Math.cos(angle);
    const { sea, tide } = wave;
    const bottom = y + pour.flow * (Math.max(sea.y, 0) + 60 - y);
    const wobble = 4 * Math.sin(time * 21);
    stream.setAttribute(
      'd',
      pour.flow && bottom > y
        ? `M${x + 40} ${y - 50}C${x - 50} ${y - 50} ${x - 95} ${y} ${x - 100 + wobble} ${y + 150}` +
            `L${x - 96 - wobble} ${bottom}Q${x - 50} ${bottom + 50} ${x - 6 + wobble} ${bottom}` +
            `L${x - 14 - wobble} ${y + 150}C${x - 10} ${y + 60} ${x + 10} ${y + 50} ${x + 40} ${y + 50}Z`
        : '',
    );
    if (pour.flow === 1 && sea.y > 0 && sea.y < DRY) tide.drop(Math.max(0, (x - 50) / WIDTH), 0.5);
    // The photos come up with the milk and stay when it goes on.
    for (const { photo, rest } of wave.people) {
      wave.place(photo, rest.x, Math.max(rest.y, sea.y + 70), rest.size, time, 1);
    }
  });

  scene.sound(at, 'whoosh');
  scene.sound(at + 3.9, 'moo');
  scene.music({ pour: 0.8 }, at + 0.8, 0.3);
  scene.music({ pour: 0 }, at + 3, 0.7);
  scene.music({ party: 0.5 }, at + 3.3, 0.5);
  timeline
    .to(pour, { x: 1210 - pourer.x, y: -400, lean: -108, duration: 1, ease: IN_OUT }, at)
    .to(pourer.box, { rotationY: 0, duration: 0.8 }, at)
    .to(pour, { flow: 1, duration: 0.45, ease: 'power2.in' }, at + 0.75)
    .to(wave.sea, { y: FULL, duration: 2.6, ease: 'power1.inOut' }, at + 1.1);
  wave.showTexts(at + 3.1);
}
