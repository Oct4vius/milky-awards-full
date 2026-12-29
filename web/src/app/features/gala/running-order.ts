import { Award, GalaVideo } from '../../data/gala';

export type AwardScene = 'glasses' | 'fridge' | 'finale';
export type SceneId = 'opening' | AwardScene | 'video' | 'closing';

/** A piece of the night. Each press of the presenter is one of its steps. */
export interface Act {
  scene: SceneId;
  /** Turn of its award, starting at 1. 0 is the opening. */
  award: number;
  /** Where its steps start: a video goes on counting from the award before it. */
  first: number;
  steps: number;
  data?: Award;
  video?: GalaVideo;
}

/** Scenes take turns, and the last award of the night has one that nobody has seen. */
export function runningOrder(awards: Award[], videos: GalaVideo[]): Act[] {
  const acts: Act[] = [{ scene: 'opening', award: 0, first: 0, steps: 1 }];
  const add = (act: Omit<Act, 'first'>) => {
    const before = acts.at(-1)!;
    acts.push({ ...act, first: before.award === act.award ? before.first + before.steps : 0 });
  };

  const breaks = videos.filter(({ stage }) => stage !== 'gala');
  const playVideosAfter = (award: number) =>
    breaks
      .filter((_, i) => breakAfter(i, breaks.length, awards.length) === award)
      .forEach((video) => add({ scene: 'video', award, steps: 1, video }));

  const first = videos.find(({ stage }) => stage === 'gala');
  if (first) add({ scene: 'video', award: 0, steps: 1, video: first });
  playVideosAfter(0);
  awards.forEach((data, i) => {
    const award = i + 1;
    const scene = award === awards.length ? 'finale' : award % 2 ? 'glasses' : 'fridge';
    add({ scene, award, steps: stepsOf(scene, data), data });
    playVideosAfter(award);
  });
  add({ scene: 'closing', award: awards.length + 1, steps: 1 });
  return acts;
}

/** Spread evenly, but never after the last award: the night ends with its winner. */
function breakAfter(index: number, breaks: number, awards: number): number {
  return Math.max(0, Math.min(Math.round((awards * (index + 1)) / (breaks + 1)), awards - 1));
}

/** Title, the door of the fridge, each finalist (clips are watched first), the drums and the winner. */
function stepsOf(scene: AwardScene, { finalists, kind }: Award): number {
  const door = scene === 'glasses' ? 0 : 1;
  return 1 + door + finalists.length * (kind === 'moment' ? 2 : 1) + 2;
}
