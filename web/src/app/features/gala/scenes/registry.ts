import { gsap } from 'gsap';
import { SplitText } from 'gsap/SplitText';
import { Act, SceneId } from '../running-order';
import { clipStep } from './clip';
import { closing } from './closing';
import { finale, fridge } from './fridge';
import { glasses } from './glasses';
import { opening } from './opening';
import { Backstage, TimelineScene } from './timeline-scene';

gsap.registerPlugin(SplitText);

/** Every scene of the gala. A new one is added here and in the running order. */
const SCENES: Record<SceneId, (scene: TimelineScene, act: Act) => void> = {
  opening,
  glasses,
  fridge,
  finale,
  video: (scene, { video }) => clipStep(scene, { path: null, youtube_id: video!.youtubeId }),
  closing,
};

export function openScene(act: Act, backstage: Backstage): TimelineScene {
  const scene = new TimelineScene(backstage);
  SCENES[act.scene](scene, act);
  return scene;
}
