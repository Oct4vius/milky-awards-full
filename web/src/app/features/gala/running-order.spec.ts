import { aFinalist } from '../../data/fakes/fake-votes';
import { anAward } from '../../data/fakes/fake-gala';
import { GalaVideo } from '../../data/gala';
import { runningOrder } from './running-order';

const videos: GalaVideo[] = (['categories', 'nominations', 'voting', 'gala'] as const).map(
  (stage) => ({ stage, youtubeId: stage }),
);
const awards = (count: number) => Array.from({ length: count }, () => anAward());
const scenes = (count: number, withVideos = videos) =>
  runningOrder(awards(count), withVideos).map(({ scene, award }) => `${scene} ${award}`);

describe('runningOrder', () => {
  it('takes turns and keeps the last scene for the last award', () => {
    expect(scenes(5, [])).toEqual([
      'opening 0',
      'glasses 1',
      'fridge 2',
      'glasses 3',
      'fridge 4',
      'finale 5',
      'closing 6',
    ]);
  });

  it('works with a single award', () => {
    expect(scenes(1, [])).toEqual(['opening 0', 'finale 1', 'closing 2']);
  });

  it('opens with the video of the gala and spreads the others', () => {
    const order = scenes(15);
    expect(order.slice(0, 2)).toEqual(['opening 0', 'video 0']);
    expect(order.filter((act) => act.startsWith('video'))).toEqual([
      'video 0',
      'video 4',
      'video 8',
      'video 11',
    ]);
    expect(order.at(-2)).toBe('finale 15');
  });

  it('never leaves a video after the last award', () => {
    for (const count of [1, 2, 3]) expect(scenes(count).at(-2)).toBe(`finale ${count}`);
  });

  it('counts the steps of each scene', () => {
    const three = [aFinalist('A'), aFinalist('B'), aFinalist('C')];
    const [, glasses, fridge, finale] = runningOrder(
      [
        anAward({ finalists: three }),
        anAward({ finalists: three }),
        anAward({ finalists: three, kind: 'moment' }),
      ],
      [],
    );
    expect(glasses.steps).toBe(6); // title, three people, the drums and the winner
    expect(fridge.steps).toBe(7); // and the door
    expect(finale.steps).toBe(10); // each clip is watched before taking its place
  });

  it('counts a video as more steps of the award before it', () => {
    const [opening, video] = runningOrder(awards(2), videos);
    expect([opening.first, video.first]).toEqual([0, opening.steps]);
  });
});
