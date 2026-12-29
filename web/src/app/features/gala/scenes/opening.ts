import { gsap } from 'gsap';
import { SplitText } from 'gsap/SplitText';
import { h } from './dom';
import { milk } from './flood';
import { TimelineScene } from './timeline-scene';

/** The name of the awards, over a glass that fills up. */
export function opening(scene: TimelineScene): void {
  const { root, timeline } = scene;
  const title = h('div', {
    class: 'absolute inset-x-0 text-center font-display',
    style: { top: '110px', fontSize: '330px', lineHeight: '0.98', whiteSpace: 'pre-line' },
    text: 'Milky\nAwards',
  });
  root.append(title);
  const { sea, tide } = milk(scene, root);
  const subtitle = h('div', {
    class: 'absolute inset-x-0 text-center font-display text-spot',
    style: { top: '900px', fontSize: '110px', lineHeight: '1' },
    text: 'La gala',
  });
  root.append(subtitle);

  scene.frame(() => {
    if (scene.levels.pour > 0.1) tide.drop(Math.random(), 0.8);
  });

  const letters = new SplitText(title, { type: 'words,chars' }).chars;
  gsap.set(letters, { autoAlpha: 0, scale: 1.5, rotation: (i: number) => ((i * 37) % 15) - 7 });
  gsap.set(subtitle, { autoAlpha: 0, y: 50 });

  scene.step((t) => {
    timeline.to(
      letters,
      { autoAlpha: 1, scale: 1, duration: 0.35, ease: 'power3.in', stagger: 0.08 },
      t,
    );
    letters.forEach((_, i) => scene.sound(t + 0.33 + i * 0.08, 'magnet'));
    const pour = t + 1.4;
    scene.music({ pour: 0.7 }, pour, 0.3);
    timeline
      .to(sea, { y: 850, duration: 2, ease: 'power1.inOut' }, pour)
      .to(subtitle, { autoAlpha: 1, y: 0, duration: 0.8 }, pour + 1.7);
    scene.music({ pour: 0 }, pour + 1.6, 0.5);
    scene.sound(pour + 1.6, 'fanfare');
    scene.music({ party: 0.4 }, pour + 3.2, 0.5);
  });
}
