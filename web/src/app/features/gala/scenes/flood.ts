import { gsap } from 'gsap';
import { Award } from '../../../data/gala';
import { Finalist } from '../../../data/models';
import { Liquid, smoothLine } from '../../../shared/liquid';
import { canvas, fit, h, svg } from './dom';
import { portrait } from './face';
import { places, WIDTH } from './layout';
import { TimelineScene } from './timeline-scene';

export const MILK = '#fffdf7';
export const FAR_MILK = '#d9d0bf';
/** Below and above the screen. */
export const DRY = 1330;
export const FULL = -260;

/** The surface of some milk from `left` to `right`, closed far below. */
export function surface(
  heights: Float64Array,
  left: number,
  right: number,
  y: number,
  strength: number,
): string {
  const gap = (right - left) / (heights.length - 1);
  const points = Array.from(heights, (height, i) => ({
    x: left + i * gap,
    y: y - height * strength,
  }));
  const [first, last] = [points[0], points[points.length - 1]];
  const edge = 60; // hides the sides when it leans
  return `${smoothLine([{ ...first, x: left - edge }, ...points, { ...last, x: right + edge }])}V1500H${left - edge}Z`;
}

/** Where the face of a winner ends up, from its middle. */
export interface Rest {
  x: number;
  y: number;
  size: number;
}

/** Milk that rises from below. Animate `sea.y`, from `DRY` to `FULL`. */
export function milk(scene: TimelineScene, parent: HTMLElement) {
  const sea = { y: DRY };
  const tide = new Liquid();
  const [back, front] = [svg('path', { fill: FAR_MILK }), svg('path', { fill: MILK })];
  const art = canvas();
  art.append(back, front);
  parent.append(art);
  scene.frame((time, seconds) => {
    tide.advance(seconds, 0.05 * Math.sin(1.7 * time) + 0.03 * Math.sin(2.9 * time));
    back.setAttribute('d', surface(tide.heights, 0, WIDTH, sea.y - 34, -4));
    front.setAttribute('d', surface(tide.heights, 0, WIDTH, sea.y, 5));
  });
  return { art, sea, tide };
}

/** Milk that covers the screen, with the winners on it. Used by whichever scene spills it. */
export function flood(scene: TimelineScene, award: Award, winners: Finalist[]) {
  const { backstage, timeline } = scene;
  const layer = h('div', { class: 'absolute inset-0 text-spot' });
  scene.root.append(layer);
  const { art, sea, tide } = milk(scene, layer);

  const spots = places(winners.length, 1700);
  const twoRows = spots.at(-1)!.row > 0;

  const people = winners.map((winner, i) => {
    const { x, row, width } = spots[i];
    const rest: Rest = twoRows
      ? { x, y: 180 + row * 390, size: 200 }
      : { x, y: 330, size: Math.min(400, width * 0.8) };
    const photo = h(
      'div',
      { class: 'absolute left-0 top-0', style: { width: '200px', height: '200px' } },
      portrait(
        winner,
        award.finalists.findIndex(({ id }) => id === winner.id),
        backstage.clips,
        200,
      ),
    );
    const name = h('div', {
      class: 'absolute text-center font-display leading-none text-balance',
      style: { top: `${twoRows ? 296 + row * 390 : 590}px` },
      text: winner.name,
    });
    layer.append(photo, name);
    const room = width - 40;
    fit(name, room, twoRows ? 104 : 290, twoRows ? 100 : Math.min(300, room / 4));
    name.style.left = `${x - room / 2}px`;
    return { photo, name, rest };
  });
  const title = h('div', {
    class: 'absolute text-center font-semibold leading-tight',
    style: { top: '900px', left: '110px' },
    text: award.title,
  });
  layer.append(title);
  fit(title, 1700, 150, 64);
  const texts = [...people.map(({ name }) => name), title];
  gsap.set(texts, { autoAlpha: 0, y: 60 });

  return {
    layer,
    art,
    sea,
    tide,
    people,
    /** Puts a photo in its place on this frame. `free` is how much it floats, from 0 to 1. */
    place(photo: HTMLElement, x: number, y: number, size: number, time: number, free: number) {
      const bob = free * 10 * Math.sin(time * 1.6 + x);
      const lean = free * 4 * Math.sin(time * 1.1 + x);
      photo.style.transform = `translate(${x - 100}px,${y - 100 + bob}px) rotate(${lean}deg) scale(${size / 200})`;
    },
    showTexts(at: number) {
      timeline.to(texts, { y: 0, autoAlpha: 1, duration: 0.8, stagger: 0.12 }, at);
    },
  };
}
