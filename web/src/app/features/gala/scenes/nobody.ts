import { gsap } from 'gsap';
import { h } from './dom';
import { TimelineScene } from './timeline-scene';

/** What an award without votes says instead of a winner. */
export function nobody(scene: TimelineScene, parent: HTMLElement, text: string, at: number): void {
  const layer = h(
    'div',
    { class: 'absolute inset-0 grid content-center justify-items-center gap-6 text-center' },
    h('div', {
      class: 'font-display leading-none',
      style: { fontSize: '210px', maxWidth: '1600px' },
      text,
    }),
    h('div', { class: 'font-semibold', style: { fontSize: '64px' }, text: 'Aquí no votó nadie.' }),
  );
  parent.append(layer);
  gsap.set(layer, { autoAlpha: 0, y: 60 });
  scene.timeline.to(layer, { autoAlpha: 1, y: 0, duration: 0.8 }, at);
  scene.sound(at + 0.6, 'moo');
}
